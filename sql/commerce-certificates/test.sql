-- Synthetic test in an outer transaction which MUST roll back.
-- Called after install.sql. Temporary memberships are never retained.
do $$
begin
  if not exists(select 1 from hs_guard.marker where designated_ref='pvjxpuasinftvhscxtrl') then
    raise exception 'staging_only';
  end if;
end $$;
grant hs_operator to postgres with inherit true granted by postgres;
grant hs_director to postgres with inherit true granted by postgres;
grant hs_certificate_reader to postgres with inherit true granted by postgres;

do $$
declare
  d uuid := gen_random_uuid();
  p uuid := gen_random_uuid();
  a uuid;
  b uuid;
  sale_key uuid := gen_random_uuid();
  cert jsonb;
  second_cert jsonb;
  snapshot jsonb;
  global_limited boolean := false;
begin
  insert into public.collections(id,slug,name,active) values(d,'drop-999','DROP SINTÉTICO',true);
  insert into public.products(id,collection_id,slug,name,category,price,currency,edition_size,active)
    values(p,d,'cert-test-'||p,'Remera sintética','remeras',1,'UYU',2,true);
  perform hs_ops.apply(gen_random_uuid(),'register',d);
  perform hs_ops.apply(gen_random_uuid(),'quota',d,p,'S',1);
  perform hs_ops.apply(gen_random_uuid(),'quota',d,p,'M',1);
  perform hs_ops.apply(gen_random_uuid(),'open',d);

  a := (hs_ops.apply(gen_random_uuid(),'hold',d,p,'S')->>'allocation')::uuid;
  if hs_ops.certificate_for_sale(a) is not null then raise exception 'certificate_before_sale'; end if;
  begin
    perform hs_ops.apply(gen_random_uuid(),'hold',d,p,'S');
    raise exception 'oversell_allowed';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'unavailable' then raise; end if;
  end;
  perform hs_ops.apply(gen_random_uuid(),'cancel',d,p_allocation=>a);
  if hs_ops.certificate_for_sale(a) is not null then raise exception 'certificate_after_cancel'; end if;
  a := (hs_ops.apply(gen_random_uuid(),'hold',d,p,'S')->>'allocation')::uuid;
  perform hs_ops.apply(sale_key,'sell',d,p_allocation=>a);
  cert := hs_ops.certificate_for_sale(a);
  if cert is null or cert->>'code' !~ '^HS-999-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$' or cert->>'piece_number' <> '1' or cert->>'edition_size' <> '2' or cert->>'size' <> 'S' then
    raise exception 'incorrect_certificate';
  end if;
  perform hs_ops.apply(sale_key,'sell',d,p_allocation=>a);
  if hs_ops.certificate_for_sale(a) is distinct from cert then raise exception 'duplicate_certificate'; end if;
  b := (hs_ops.apply(gen_random_uuid(),'hold',d,p,'M')->>'allocation')::uuid;
  perform hs_ops.apply(gen_random_uuid(),'sell',d,p_allocation=>b);
  second_cert := hs_ops.certificate_for_sale(b);
  if second_cert->>'code' !~ '^HS-999-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$' or second_cert->>'piece_number' <> '2' or second_cert->>'code' = cert->>'code' then raise exception 'second_certificate'; end if;
  snapshot := hs_ops.verify_certificate(cert->>'code', repeat('a',64))->'certificate';
  if snapshot is null or snapshot->>'status' <> 'active' or snapshot->>'piece_number' <> '1'
    or snapshot ?| array['code','allocation_id','buyer_email','buyer_display_name'] then raise exception 'invalid_public_contract'; end if;
  if hs_ops.verify_certificate('HS-999-2222-2222-2222', repeat('a',64))->>'kind' <> 'invalid' then raise exception 'unknown_code'; end if;
  if not hs_ops.revoke_certificate(a) then raise exception 'revocation_failed'; end if;
  if hs_ops.verify_certificate(cert->>'code', repeat('a',64))->>'kind' <> 'invalid' then raise exception 'revoked_certificate_visible'; end if;
  if hs_ops.revoke_certificate(a) then raise exception 'revocation_not_idempotent'; end if;
  if hs_ops.certificate_for_sale(a)->>'status' <> 'revoked' then raise exception 'revocation_not_recorded'; end if;
  begin
    perform hs_ops.apply(gen_random_uuid(),'hold',d,p,'S');
    raise exception 'revocation_restocked';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'unavailable' then raise; end if;
  end;
  -- Use a distinct origin for each call: the code quota must still be shared.
  for attempt in 1..10 loop
    if hs_ops.verify_certificate(second_cert->>'code', lpad(to_hex(attempt),64,'0'))->>'kind' <> 'verified' then
      raise exception 'valid_lookup_rate';
    end if;
  end loop;
  if hs_ops.verify_certificate(second_cert->>'code', repeat('b',64))->>'kind' <> 'limited' then
    raise exception 'per_code_limit_failed';
  end if;
  -- A single origin must not exceed 20 attempts across different codes.
  for attempt in 1..20 loop
    if hs_ops.verify_certificate('HS-999-ZZZZ-YYYY-' || translate(lpad(to_hex(attempt),4,'0'),'01abcdef','GHABCDEF'), repeat('c',64))->>'kind' <> 'invalid' then
      raise exception 'origin_budget_early';
    end if;
  end loop;
  if hs_ops.verify_certificate(second_cert->>'code', repeat('c',64))->>'kind' <> 'limited' then
    raise exception 'per_origin_limit_failed';
  end if;
  -- Distinct origins/codes still share the aggregate budget.
  for attempt in 1..301 loop
    if hs_ops.verify_certificate('HS-999-ZZZZ-XXXX-' || translate(lpad(to_hex(attempt),4,'0'),'01abcdef','GHABCDEF'),
      lpad(to_hex(1000+attempt),64,'0'))->>'kind' = 'limited' then
      global_limited := true;
      exit;
    end if;
  end loop;
  if not global_limited then raise exception 'global_limit_failed'; end if;
  perform hs_ops.apply(gen_random_uuid(),'close',d);
  if has_table_privilege('anon','hs_data.issued_certificate','SELECT')
     or has_table_privilege('authenticated','hs_data.issued_certificate','SELECT')
     or has_function_privilege('anon','hs_ops.verify_certificate(text,text)','EXECUTE')
     or has_function_privilege('authenticated','hs_ops.certificate_for_sale(uuid)','EXECUTE') then
    raise exception 'public_grant';
  end if;
end $$;

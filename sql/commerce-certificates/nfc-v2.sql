-- Run once in an outer transaction as postgres against the installed model.
-- Reject any issued certificates rather than re-keying existing physical cards.
do $$
begin
  if current_user <> 'postgres' or session_user <> 'postgres'
     or to_regclass('hs_data.issued_certificate') is null
     or to_regprocedure('hs_ops.issue_paid_certificate()') is null then
    raise exception 'installed_certificate_model_required';
  end if;
end $$;
grant hs_tables to postgres with set true granted by postgres;
grant hs_write to postgres with set true granted by postgres;
set local role hs_tables;
lock table hs_data.allocation in share row exclusive mode;
lock table hs_data.issued_certificate in access exclusive mode;
reset role;
set local role hs_write;
do $$
begin
  if exists (select 1 from hs_data.issued_certificate) then
    raise exception 'existing_certificates_require_reconciliation';
  end if;
end $$;
reset role;
grant select (slug) on public.collections to hs_write;
set local role hs_tables;
alter table hs_data.issued_certificate drop constraint issued_certificate_code_check;
alter table hs_data.issued_certificate add constraint issued_certificate_code_check
  check (code ~ '^HS-[0-9]{3}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$');
reset role;
set local role hs_write;
create or replace function hs_ops.issue_paid_certificate() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  original_edition bigint;
  next_piece integer;
  item_name text;
  drop_name text;
  drop_slug text;
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  random_bytes bytea;
  suffix text;
  candidate text;
  byte_index integer;
begin
  -- Only the existing commercial operation can transition a held allocation to sold.
  if tg_op <> 'UPDATE' or old.state <> 'held' or new.state <> 'sold'
     or old.id <> new.id then
    raise exception 'invalid_certificate_transition';
  end if;

  -- The existing hs_ops.apply acquires the shop mutex before updating allocations.
  select sum(q.original), p.name, c.name, c.slug
    into original_edition, item_name, drop_name, drop_slug
    from hs_data.size_quota q
    join public.products p on p.id = q.product_id and p.collection_id = q.drop_id
    join public.collections c on c.id = q.drop_id
   where q.product_id = new.product_id and q.drop_id = new.drop_id
   group by p.name, c.name, c.slug;

  select coalesce(max(piece_number), 0) + 1 into next_piece
    from hs_data.issued_certificate where product_id = new.product_id;
  if original_edition is null or next_piece > original_edition then
    raise exception 'certificate_edition_exhausted';
  end if;

  if drop_slug is null or drop_slug !~ '^drop-[0-9]{3}$' then
    raise exception 'invalid_certificate_drop_slug';
  end if;
  -- Internal CSPRNG only; skip version/variant bytes. Public code has 60 random bits.
  for attempt in 1..5 loop
    random_bytes := pg_catalog.uuid_send(pg_catalog.gen_random_uuid());
    suffix := '';
    foreach byte_index in array array[0,1,2,3,4,5,7,9,10,11,12,13] loop
      suffix := suffix || substr(alphabet, (get_byte(random_bytes, byte_index) % 32) + 1, 1);
    end loop;
    candidate := 'HS-' || substr(drop_slug,6,3) || '-' || substr(suffix,1,4) || '-' ||
      substr(suffix,5,4) || '-' || substr(suffix,9,4);
    insert into hs_data.issued_certificate
      (allocation_id, product_id, drop_id, code, product_name, collection_name,
       piece_number, edition_size, size)
    values (new.id, new.product_id, new.drop_id, candidate,
      item_name, drop_name, next_piece, original_edition::integer, new.size)
    on conflict (code) do nothing;
    if found then return new; end if;
  end loop;
  raise exception 'certificate_code_collision';
end $$;
create or replace function hs_ops.verify_certificate(p_code text, p_origin_hash text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  minute_start timestamptz := date_trunc('minute', clock_timestamp());
  scope_name text;
  scope_key text;
  scope_limit integer;
  claimed integer;
  certificate jsonb;
begin
  if not pg_has_role(session_user, 'hs_certificate_reader', 'USAGE') then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  if p_code is null or p_code !~ '^HS-[0-9]{3}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$'
     or p_origin_hash is null or p_origin_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('kind', 'invalid');
  end if;
  -- Serialize budget claims in the same scope order for every request.
  -- Each minute permits at most 300 attempts overall, 20 per origin, 10 per code.
  for scope_name, scope_key, scope_limit in
    select * from (values
      ('global', '*', 300),
      ('origin', p_origin_hash, 20),
      ('code', encode(sha256(convert_to(p_code,'UTF8')), 'hex'), 10)
    ) as scopes(scope_name, scope_key, scope_limit)
  loop
    claimed := null;
    insert into hs_data.certificate_verify_budget as b(window_start, scope, key, used)
      values (minute_start, scope_name, scope_key, 1)
    on conflict (window_start, scope, key) do update set used = b.used + 1
      where b.used < scope_limit
    returning used into claimed;
    if claimed is null then return jsonb_build_object('kind', 'limited'); end if;
  end loop;
  delete from hs_data.certificate_verify_budget where window_start < minute_start - interval '2 minutes';
  select jsonb_build_object(
    'status', 'active', 'product_name', c.product_name, 'collection_name', c.collection_name,
    'piece_number', c.piece_number, 'edition_size', c.edition_size, 'size', c.size)
    into certificate from hs_data.issued_certificate c where c.code = p_code and c.revoked_at is null;
  if certificate is null then return jsonb_build_object('kind', 'invalid'); end if;
  return jsonb_build_object('kind', 'verified', 'certificate', certificate);
end $$;
reset role;
revoke hs_write from postgres granted by postgres;
revoke hs_tables from postgres granted by postgres;

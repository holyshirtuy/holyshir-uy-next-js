-- Run in a transaction as postgres after installing the existing hs_data/hs_ops model.
-- No existing certificate rows are migrated. Existing paid allocations require reconciliation.
do $$
begin
  if current_user <> 'postgres' or session_user <> 'postgres'
     or to_regclass('hs_data.allocation') is null
     or to_regprocedure('hs_ops.apply(uuid,text,uuid,uuid,text,integer,uuid,text,jsonb)') is null then
    raise exception 'commercial_model_required';
  end if;
end $$;

-- PostgreSQL 17: temporary SET membership, preserving the original admin-only grants.
grant hs_tables to postgres with set true granted by postgres;
grant hs_write to postgres with set true granted by postgres;
-- The commercial writer already reads IDs and stock; name snapshots need only these columns.
grant select (name) on public.products to hs_write;
grant select (name, slug) on public.collections to hs_write;

set local role hs_tables;
lock table hs_data.allocation in share row exclusive mode;
reset role;
set local role hs_write;
do $$
begin
  if exists (select 1 from hs_data.allocation where state = 'sold') then
    raise exception 'existing_sales_require_reconciliation';
  end if;
end $$;
reset role;
set local role hs_tables;

create table hs_data.issued_certificate (
  allocation_id uuid primary key references hs_data.allocation(id),
  product_id uuid not null references public.products(id),
  drop_id uuid not null references public.collections(id),
  code text not null unique check (code ~ '^HS-[0-9]{3}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$'),
  product_name text not null,
  collection_name text not null,
  piece_number integer not null check (piece_number > 0),
  edition_size integer not null check (edition_size >= piece_number),
  size text not null,
  issued_at timestamptz not null default clock_timestamp(),
  revoked_at timestamptz,
  unique (product_id, piece_number)
);
alter table hs_data.issued_certificate enable row level security;
alter table hs_data.issued_certificate force row level security;
revoke all on hs_data.issued_certificate from public, anon, authenticated, service_role;
grant select, insert on hs_data.issued_certificate to hs_write;
grant update (revoked_at) on hs_data.issued_certificate to hs_write;
create policy certificate_writer_read on hs_data.issued_certificate for select to hs_write using (true);
create policy certificate_writer_insert on hs_data.issued_certificate for insert to hs_write with check (true);
create policy certificate_writer_revoke on hs_data.issued_certificate for update to hs_write using (revoked_at is null) with check (revoked_at is not null);

create table hs_data.certificate_verify_budget (
  window_start timestamptz not null,
  scope text not null check (scope in ('global', 'origin', 'code')),
  key text not null,
  used integer not null check (used > 0),
  primary key (window_start, scope, key)
);
alter table hs_data.certificate_verify_budget enable row level security;
alter table hs_data.certificate_verify_budget force row level security;
revoke all on hs_data.certificate_verify_budget from public, anon, authenticated, service_role;
grant select, insert, update, delete on hs_data.certificate_verify_budget to hs_write;
create policy certificate_budget_writer on hs_data.certificate_verify_budget to hs_write using (true) with check (true);

reset role;
set local role hs_write;

create function hs_ops.issue_paid_certificate() returns trigger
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
revoke all on function hs_ops.issue_paid_certificate() from public, anon, authenticated, service_role;
grant usage on schema hs_ops to hs_tables;
grant execute on function hs_ops.issue_paid_certificate() to hs_tables;

create function hs_ops.certificate_for_sale(p_allocation uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if not pg_has_role(session_user, 'hs_operator', 'USAGE') then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  return (select jsonb_build_object(
    'code', c.code, 'product_name', c.product_name, 'collection_name', c.collection_name,
    'piece_number', c.piece_number, 'edition_size', c.edition_size, 'size', c.size,
    'status', case when c.revoked_at is null then 'active' else 'revoked' end)
    from hs_data.issued_certificate c where c.allocation_id = p_allocation);
end $$;
revoke all on function hs_ops.certificate_for_sale(uuid) from public, anon, authenticated, service_role;
grant execute on function hs_ops.certificate_for_sale(uuid) to hs_operator;

create function hs_ops.revoke_certificate(p_allocation uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not pg_has_role(session_user, 'hs_director', 'USAGE') then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  update hs_data.issued_certificate set revoked_at = clock_timestamp()
    where allocation_id = p_allocation and revoked_at is null;
  return found;
end $$;
revoke all on function hs_ops.revoke_certificate(uuid) from public, anon, authenticated, service_role;
grant execute on function hs_ops.revoke_certificate(uuid) to hs_director;

-- The verification client is intentionally restricted to its own invoker role.
reset role;
create role hs_certificate_reader nologin noinherit;
set local role hs_write;
grant usage on schema hs_ops to hs_certificate_reader;

-- The caller supplies an HMAC of an origin determined by the trusted hosting edge.
-- Only a server-side login inheriting hs_certificate_reader may invoke this function.
create function hs_ops.verify_certificate(p_code text, p_origin_hash text) returns jsonb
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
revoke all on function hs_ops.verify_certificate(text,text) from public, anon, authenticated, service_role;
grant execute on function hs_ops.verify_certificate(text,text) to hs_certificate_reader;

reset role;
set local role hs_tables;
create trigger issue_certificate_on_sale
after update of state on hs_data.allocation
for each row when (old.state = 'held' and new.state = 'sold')
execute function hs_ops.issue_paid_certificate();
reset role;

revoke hs_write from postgres granted by postgres;
revoke hs_tables from postgres granted by postgres;
 then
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
revoke all on function hs_ops.issue_paid_certificate() from public, anon, authenticated, service_role;
grant usage on schema hs_ops to hs_tables;
grant execute on function hs_ops.issue_paid_certificate() to hs_tables;

create function hs_ops.certificate_for_sale(p_allocation uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if not pg_has_role(session_user, 'hs_operator', 'USAGE') then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  return (select jsonb_build_object(
    'code', c.code, 'product_name', c.product_name, 'collection_name', c.collection_name,
    'piece_number', c.piece_number, 'edition_size', c.edition_size, 'size', c.size,
    'status', case when c.revoked_at is null then 'active' else 'revoked' end)
    from hs_data.issued_certificate c where c.allocation_id = p_allocation);
end $$;
revoke all on function hs_ops.certificate_for_sale(uuid) from public, anon, authenticated, service_role;
grant execute on function hs_ops.certificate_for_sale(uuid) to hs_operator;

create function hs_ops.revoke_certificate(p_allocation uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not pg_has_role(session_user, 'hs_director', 'USAGE') then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  update hs_data.issued_certificate set revoked_at = clock_timestamp()
    where allocation_id = p_allocation and revoked_at is null;
  return found;
end $$;
revoke all on function hs_ops.revoke_certificate(uuid) from public, anon, authenticated, service_role;
grant execute on function hs_ops.revoke_certificate(uuid) to hs_director;

-- The verification client is intentionally restricted to its own invoker role.
reset role;
create role hs_certificate_reader nologin noinherit;
set local role hs_write;
grant usage on schema hs_ops to hs_certificate_reader;

-- The caller supplies an HMAC of an origin determined by the trusted hosting edge.
-- Only a server-side login inheriting hs_certificate_reader may invoke this function.
create function hs_ops.verify_certificate(p_code text, p_origin_hash text) returns jsonb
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
revoke all on function hs_ops.verify_certificate(text,text) from public, anon, authenticated, service_role;
grant execute on function hs_ops.verify_certificate(text,text) to hs_certificate_reader;

reset role;
set local role hs_tables;
create trigger issue_certificate_on_sale
after update of state on hs_data.allocation
for each row when (old.state = 'held' and new.state = 'sold')
execute function hs_ops.issue_paid_certificate();
reset role;

revoke hs_write from postgres granted by postgres;
revoke hs_tables from postgres granted by postgres;

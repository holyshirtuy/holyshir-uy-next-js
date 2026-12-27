-- Disposable PG17 fixture: no production connection or customer data.
create role postgres login createrole password 'synthetic-postgres-only';
create role hs_operator nologin;
create role hs_admin_reader nologin;
create role anon nologin;
create role authenticated nologin;
grant hs_operator to postgres with admin true,inherit false,set false;
grant create on database postgres to postgres;
grant create on schema public to postgres;
set role postgres;
create schema hs_admin;
create schema hs_data;
create schema hs_rewards;
create schema hs_early_access_v3;
create schema hs_ops;
create table hs_rewards.launch_control(singleton boolean primary key,phase text);
insert into hs_rewards.launch_control values(true,'public');
create table hs_early_access_v3.subscribers(id uuid,email text,confirmed_at timestamptz,withdrawn_at timestamptz);
create table hs_rewards.preopening_invite(subscriber_id uuid,token_digest text,revoked_at timestamptz);
create table hs_rewards.reservation_link(allocation_id uuid primary key,beneficiary_id uuid);
create table hs_rewards.sale_link(allocation_id uuid primary key,paid_minor integer);
create table hs_data.allocation(id uuid primary key,drop_id uuid,product_id uuid,state text);
create table hs_data.issued_certificate(allocation_id uuid primary key,code text,revoked_at timestamptz);
create table hs_data.test_receipts(key uuid primary key,result jsonb);
create function hs_rewards.require_reservation_access(uuid,boolean) returns void language plpgsql as $$ begin if not $2 then raise exception 'verification required'; end if; end $$;
create function hs_rewards.bind_reservation(uuid,uuid,boolean,uuid) returns uuid language plpgsql as $$ declare b uuid; begin
 insert into hs_rewards.reservation_link values($1,coalesce($4,gen_random_uuid())) on conflict do nothing;
 select beneficiary_id into b from hs_rewards.reservation_link where allocation_id=$1; return b; end $$;
create function hs_rewards.register_reserved_sale(uuid) returns uuid language plpgsql as $$ declare b uuid; begin
 select beneficiary_id into b from hs_rewards.reservation_link where allocation_id=$1;
 insert into hs_rewards.sale_link values($1,139000) on conflict do nothing; return b; end $$;
create function hs_ops.apply(p_key uuid,p_action text,p_drop uuid,p_product uuid default null,p_size text default null,p_allocation uuid default null) returns jsonb
 language plpgsql security definer set search_path to pg_catalog as $$ declare a uuid; r jsonb; begin
 if not pg_has_role(session_user,'hs_operator','USAGE') then raise exception 'operator required' using errcode='42501'; end if;
 select result into r from hs_data.test_receipts where key=p_key; if found then return r; end if;
 if p_action='hold' then a:=gen_random_uuid(); insert into hs_data.allocation values(a,p_drop,p_product,'held'); r:=jsonb_build_object('allocation',a,'expires_at',now()+interval '24h');
 elsif p_action='sell' then update hs_data.allocation set state='sold' where id=p_allocation and state='held'; if not found then raise exception 'not held'; end if; insert into hs_data.issued_certificate values(p_allocation,'SYNTHETIC',null); r:='{"ok":true}';
 else update hs_data.allocation set state='cancelled' where id=p_allocation and state='held'; if not found then raise exception 'not held'; end if; r:='{"ok":true}'; end if;
 insert into hs_data.test_receipts values(p_key,r); return r; end $$;
revoke all on schema hs_ops from public;
revoke all on function hs_ops.apply(uuid,text,uuid,uuid,text,uuid) from public;
grant usage on schema hs_ops to hs_operator;
grant execute on function hs_ops.apply(uuid,text,uuid,uuid,text,uuid) to hs_operator;
reset role;

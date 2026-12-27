-- Candidate only: do not install or enable until isolated PostgreSQL 17 QA passes.
-- No opening, stock changes, messages or credentials are performed by this migration.
begin;
create role hs_admin_writer nologin noinherit nocreatedb nocreaterole nosuperuser noreplication nobypassrls;
grant usage on schema hs_admin to hs_admin_writer;
create table hs_admin.operation_control(singleton boolean primary key check(singleton),enabled boolean not null default false);
insert into hs_admin.operation_control values(true,false);
revoke all on hs_admin.operation_control from public,anon,authenticated,hs_admin_reader,hs_admin_writer;

create function hs_admin.operate(p_action text,p_key uuid,p_size text,p_allocation uuid,p_email text,p_reference text,p_verified boolean,p_beneficiary uuid)
returns jsonb language plpgsql security definer set search_path to pg_catalog as $$
declare
 d constant uuid := 'bc32680e-29a9-4ef6-a438-8fa7f7ecb8d4';
 p constant uuid := 'bd6463e3-007f-4ece-87d1-425d7f21ac82';
 enabled_now boolean; phase_now text; sid uuid; b uuid; aid uuid; k uuid; result jsonb; cert text; paid integer;
begin
 if session_user <> 'hs_admin_writer' or current_user <> 'postgres' then raise exception 'not authorized' using errcode='42501'; end if;
 if p_action is null or p_action not in ('reserve','sell','cancel') or p_verified is distinct from true then raise exception 'invalid operation' using errcode='22023'; end if;
 select enabled into enabled_now from hs_admin.operation_control where singleton for update;
 if enabled_now is distinct from true then raise exception 'operations disabled' using errcode='42501'; end if;
 select phase into phase_now from hs_rewards.launch_control where singleton for update;
 if phase_now is null or phase_now='prepared' then raise exception 'launch not activated'; end if;
 if p_action='reserve' then
  if p_key is null or p_size is null or p_size not in ('S','M','L','XL') or p_allocation is not null or length(coalesce(p_email,''))>254 or length(coalesce(p_reference,''))>20 then raise exception 'invalid reservation' using errcode='22023'; end if;
  if p_email is not null then
    select id into strict sid from hs_early_access_v3.subscribers where lower(email)=lower(btrim(p_email)) and confirmed_at is not null and withdrawn_at is null;
  end if;
  if phase_now='preopening' then
    if sid is null or p_reference is null or p_reference !~ '^[A-F0-9]{20}$' or not exists(select 1 from hs_rewards.preopening_invite where subscriber_id=sid and revoked_at is null and upper(left(token_digest,20))=p_reference) then raise exception 'verified invitation required'; end if;
  elsif p_reference is not null then raise exception 'unexpected reference'; end if;
  perform hs_rewards.require_reservation_access(sid,p_verified);
  k:=p_key;
 else
  if p_allocation is null or p_size is not null or p_email is not null or p_reference is not null or p_beneficiary is not null then raise exception 'invalid resolution' using errcode='22023'; end if;
  if not exists(select 1 from hs_data.allocation where id=p_allocation and drop_id=d and product_id=p) then raise exception 'allocation not found'; end if;
  if p_action='sell' and not exists(select 1 from hs_rewards.reservation_link where allocation_id=p_allocation) then raise exception 'beneficiary missing'; end if;
  k:=md5('HS-DROP001-OP-v1:'||case when p_action='sell' then 'vender' else 'cancelar' end||':'||p_allocation::text)::uuid;
 end if;
 -- Match the approved production baseline; never leave privileges behind.
 if (select count(*) from pg_auth_members where roleid='hs_operator'::regrole and member='postgres'::regrole)<>1
 or not exists(select 1 from pg_auth_members where roleid='hs_operator'::regrole and member='postgres'::regrole and grantor='supabase_admin'::regrole and admin_option and not inherit_option and not set_option)
 or exists(select 1 from pg_auth_members where member='hs_admin_writer'::regrole)
 or pg_has_role('postgres','hs_operator','USAGE') or pg_has_role(session_user,'hs_operator','USAGE') then raise exception 'unexpected role baseline'; end if;
 -- Grants only within this transaction, with no dynamic or client-controlled SQL.
 execute 'GRANT hs_operator TO postgres WITH INHERIT TRUE';
 execute 'GRANT hs_operator TO hs_admin_writer WITH INHERIT TRUE, SET FALSE, ADMIN FALSE';
 if not pg_has_role('postgres','hs_operator','USAGE') or not pg_has_role(session_user,'hs_operator','USAGE') then raise exception 'temporary role unavailable'; end if;
 if p_action='reserve' then
  result:=hs_ops.apply(k,'hold',d,p,p_size);
  aid:=(result->>'allocation')::uuid;
 else
  aid:=p_allocation;
  result:=hs_ops.apply(k,p_action,d,p_allocation=>aid);
 end if;
 execute 'REVOKE hs_operator FROM hs_admin_writer GRANTED BY postgres';
 execute 'REVOKE hs_operator FROM postgres GRANTED BY postgres';
 if (select count(*) from pg_auth_members where roleid='hs_operator'::regrole and member='postgres'::regrole)<>1
 or not exists(select 1 from pg_auth_members where roleid='hs_operator'::regrole and member='postgres'::regrole and grantor='supabase_admin'::regrole and admin_option and not inherit_option and not set_option)
 or exists(select 1 from pg_auth_members where member='hs_admin_writer'::regrole)
 or pg_has_role('postgres','hs_operator','USAGE') or pg_has_role(session_user,'hs_operator','USAGE') then raise exception 'role baseline not restored'; end if;
 if p_action='reserve' then b:=hs_rewards.bind_reservation(aid,sid,p_verified,p_beneficiary);
 elsif p_action='sell' then
  b:=hs_rewards.register_reserved_sale(aid);
  select code into strict cert from hs_data.issued_certificate where allocation_id=aid and revoked_at is null;
  select paid_minor into strict paid from hs_rewards.sale_link where allocation_id=aid;
  if paid<>139000 then raise exception 'price mismatch'; end if;
 end if;
 return jsonb_build_object('ok',true,'allocation',aid,'beneficiary',b,'certificate',cert,'credit_minor',paid/10,'expires_at',result->'expires_at');
end $$;
revoke all on function hs_admin.operate(text,uuid,text,uuid,text,text,boolean,uuid) from public,anon,authenticated,hs_admin_reader;
grant execute on function hs_admin.operate(text,uuid,text,uuid,text,text,boolean,uuid) to hs_admin_writer;
commit;

-- Already applied in production. Do not reapply.
begin;
create role hs_admin_reader nologin noinherit nobypassrls nosuperuser nocreatedb nocreaterole connection limit 3;
create schema hs_admin;
revoke all on schema hs_admin from public,anon,authenticated,service_role;
grant usage on schema hs_admin to hs_admin_reader;
CREATE OR REPLACE FUNCTION hs_admin.snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare did uuid; result jsonb;
begin
 if session_user not in ('postgres','hs_admin_reader') then raise exception 'not authorized' using errcode='42501'; end if;
 select c.id into strict did from public.collections c where c.slug='drop-001';
 select jsonb_build_object(
 'as_of',statement_timestamp(),
 'drop', (select jsonb_build_object('name',c.name,'state',d.state,'hidden',d.hidden,'opened_at',d.opened_at,'closed_at',d.closed_at) from public.collections c join hs_data.drop_control d on d.drop_id=c.id where c.id=did),
 'launch',(select jsonb_build_object('phase',l.phase,'preopens_at',l.preopens_at,'public_at',l.public_at) from hs_rewards.launch_control l where singleton),
 'stock',coalesce((select jsonb_agg(to_jsonb(x) order by x.product,x.size) from (
  select p.name product,p.id product_id,p.price,p.currency,q.size,q.original,
  count(a.id) filter(where a.state='sold')::int sold,
  count(a.id) filter(where a.state='held' and a.expires_at>statement_timestamp())::int reserved,
  count(a.id) filter(where a.state='held' and a.expires_at<=statement_timestamp())::int expired,
  greatest(0,q.original-count(a.id) filter(where a.state='sold' or (a.state='held' and a.expires_at>statement_timestamp())))::int free
  from hs_data.size_quota q join public.products p on p.id=q.product_id
  left join hs_data.allocation a on a.product_id=q.product_id and a.drop_id=q.drop_id and a.size=q.size
  where q.drop_id=did group by p.name,p.id,p.price,p.currency,q.size,q.original
 )x),'[]'::jsonb),
 'allocations',coalesce((select jsonb_agg(to_jsonb(x) order by x.held_at desc) from (
  select a.id,a.size,p.name product,case when a.state='held' and a.expires_at<=statement_timestamp() then 'expired_pending' else a.state end state,a.held_at,a.expires_at,a.resolved_at,
  (select case when c.revoked_at is null then 'active' else 'revoked' end from hs_data.issued_certificate c where c.allocation_id=a.id) certificate_status,
  (select s.paid_minor from hs_rewards.sale_link s where s.allocation_id=a.id) paid_minor
  from hs_data.allocation a join public.products p on p.id=a.product_id where a.drop_id=did order by a.held_at desc limit 100
 )x),'[]'::jsonb),
 'early_access',(select jsonb_build_object('confirmed',count(*) filter(where confirmed_at is not null and withdrawn_at is null),'pending',count(*) filter(where confirmed_at is null and withdrawn_at is null),'registration_enabled',(select enabled from hs_early_access_v3.budget where singleton)) from hs_early_access_v3.subscribers),
 'certificates',(select jsonb_build_object('active',count(*) filter(where revoked_at is null),'revoked',count(*) filter(where revoked_at is not null)) from hs_data.issued_certificate where drop_id=did),
 'rewards',(select jsonb_build_object('issuance_enabled',s.issuance_enabled,'finalized_at',s.finalized_at,'credit_minor',(select coalesce(sum(paid_minor),0)/10 from hs_rewards.sale_link),'coupon_counts',coalesce((select jsonb_agg(to_jsonb(x) order by x.kind,x.status) from (select kind,status,count(*)::int count from hs_rewards.coupon group by kind,status)x),'[]'::jsonb)) from hs_rewards.settings s where singleton),
 'delivery',(select jsonb_build_object('invite_enabled',d.invite_enabled,'discount_enabled',d.discount_enabled,'counts',coalesce((select jsonb_agg(to_jsonb(x) order by x.kind,x.state) from (select kind,state,count(*)::int count from hs_rewards.mail_delivery group by kind,state)x),'[]'::jsonb)) from hs_rewards.delivery_control d where singleton)
 ) into result;
 return result;
end $function$
;
revoke all on function hs_admin.snapshot() from public,anon,authenticated,service_role;
grant execute on function hs_admin.snapshot() to hs_admin_reader;
commit;

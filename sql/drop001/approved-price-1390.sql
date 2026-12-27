begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
do $$ begin
 if (select phase from hs_rewards.launch_control where singleton)<>'prepared' or exists(select 1 from hs_rewards.sale_link) or exists(select 1 from hs_rewards.coupon) or exists(select 1 from hs_data.allocation a join public.collections c on c.id=a.drop_id where c.slug='drop-001' and a.state='sold') or not exists(select 1 from public.products p join public.collections c on c.id=p.collection_id where c.slug='drop-001' and p.price=1390 and p.currency='UYU') then raise exception 'price correction preflight failed';end if;
end $$;
alter table hs_rewards.sale_link drop constraint sale_link_paid_minor_check;
alter table hs_rewards.sale_link add constraint sale_link_paid_minor_check check(paid_minor=139000);
alter table hs_rewards.coupon drop constraint coupon_check;
alter table hs_rewards.coupon add constraint coupon_check check((kind='second_chance' and percent=15 and percent is not null and credit_minor is null) or (kind='founding_member' and percent is null and credit_minor is not null and credit_minor>0 and credit_minor%13900=0));
CREATE OR REPLACE FUNCTION hs_rewards.register_sale(p_allocation uuid, p_subscriber_email text DEFAULT NULL::text, p_beneficiary uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog'
AS $function$
declare b uuid; sid uuid; existing_b uuid; fin timestamptz;
begin
 select finalized_at into fin from hs_rewards.settings where singleton for update;
 if fin is not null then raise exception 'benefits already finalized'; end if;
 if not exists(select 1 from hs_data.allocation a join public.collections c on a.drop_id=c.id join public.products p on p.id=a.product_id where a.id=p_allocation and a.state='sold' and c.slug='drop-001' and p.price=1390 and p.currency='UYU') then raise exception 'not a confirmed DROP 001 sale at the approved price'; end if;
 if p_subscriber_email is not null then
  select id into sid from hs_early_access_v3.subscribers where email=lower(btrim(p_subscriber_email)) and confirmed_at is not null and withdrawn_at is null for key share;
  if sid is null then raise exception 'no active confirmed subscriber matches'; end if;
  select id into b from hs_rewards.beneficiary where subscriber_id=sid;
  if b is null and p_beneficiary is not null then
   update hs_rewards.beneficiary set subscriber_id=sid where id=p_beneficiary and subscriber_id is null returning id into b;
   if b is null then raise exception 'beneficiary mismatch'; end if;
  elsif b is null then
   insert into hs_rewards.beneficiary(subscriber_id) values(sid) returning id into b;
  elsif p_beneficiary is not null and p_beneficiary<>b then raise exception 'beneficiary mismatch';
  end if;
 elsif p_beneficiary is not null then
  select id into b from hs_rewards.beneficiary where id=p_beneficiary and subscriber_id is null;
  if b is null then raise exception 'unmatched beneficiary; verify confirmed email'; end if;
 end if;
 select beneficiary_id into existing_b from hs_rewards.sale_link where allocation_id=p_allocation;
 if existing_b is not null then
  if b is null or b=existing_b then return existing_b; end if;
  raise exception 'sale already belongs to another beneficiary';
 end if;
 if b is null then insert into hs_rewards.beneficiary default values returning id into b; end if;
 insert into hs_rewards.sale_link(allocation_id,beneficiary_id,paid_minor) values(p_allocation,b,139000);
 return b;
end $function$
;
do $$ begin
 if has_function_privilege('anon','hs_rewards.register_sale(uuid,text,uuid)','execute') or has_function_privilege('authenticated','hs_rewards.register_sale(uuid,text,uuid)','execute') then raise exception 'ACL changed'; end if;
end $$;
commit;
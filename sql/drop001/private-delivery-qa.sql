-- Production rollback-only QA. All rows and functions are temporary; no provider calls.
begin;
set local statement_timeout='25s';
create temp table r_delivery_control(like hs_rewards.delivery_control including all) on commit drop;
create temp table r_mail_delivery(like hs_rewards.mail_delivery including all) on commit drop;
create temp table r_launch_control(like hs_rewards.launch_control including all) on commit drop;
create temp table r_preopening_invite(like hs_rewards.preopening_invite including all) on commit drop;
create temp table r_beneficiary(like hs_rewards.beneficiary including all) on commit drop;
create temp table r_coupon(like hs_rewards.coupon including all) on commit drop;
create temp table r_settings(like hs_rewards.settings including all) on commit drop;
create temp table t_subscribers(id uuid primary key,email text,locale text,confirmed_at timestamptz,withdrawn_at timestamptz) on commit drop;
create temp table t_collections(id uuid primary key,slug text) on commit drop;
create temp table t_drop_control(drop_id uuid primary key,state text) on commit drop;
alter table pg_temp.r_mail_delivery add foreign key(subscriber_id) references pg_temp.t_subscribers(id) on delete cascade;
alter table pg_temp.r_preopening_invite add foreign key(subscriber_id) references pg_temp.t_subscribers(id) on delete cascade;
alter table pg_temp.r_beneficiary add foreign key(subscriber_id) references pg_temp.t_subscribers(id) on delete set null;
do $clone$ declare f record; d text;
begin
 for f in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace where
 (n.nspname='hs_rewards' and p.proname in ('claim_mail','mail_is_active','mark_mail','create_preopening_invite','check_preopening_invite','issue'))
 or (n.nspname='hs_early_access_v3' and p.proname='consume_delivery_unsubscribe') loop
 d:=pg_get_functiondef(f.oid);
 d:=replace(d,'hs_rewards.','pg_temp.r_');
 d:=replace(d,'hs_early_access_v3.subscribers','pg_temp.t_subscribers');
 d:=replace(d,'hs_early_access_v3.consume_delivery_unsubscribe','pg_temp.r_consume_delivery_unsubscribe');
 d:=replace(d,'hs_data.drop_control','pg_temp.t_drop_control');
 d:=replace(d,'public.collections','pg_temp.t_collections');
 -- Only synthetic alias function allows the postgres test session; installed function remains unchanged.
 d:=replace(d,'session_user<>''hs_early_access_v3_prod''','session_user<>''postgres''');
 if d ~ '(hs_rewards|hs_early_access_v3|hs_data|public)\.' then raise exception 'unmapped schema'; end if;
 execute d;
 end loop;
end $clone$;
do $qa$
declare s1 uuid:=gen_random_uuid(); s2 uuid:=gen_random_uuid(); s3 uuid:=gen_random_uuid();
 b1 uuid:=gen_random_uuid(); b2 uuid:=gen_random_uuid(); did uuid:=gen_random_uuid(); rec record; digest text;
begin
 insert into pg_temp.r_delivery_control default values;
 insert into pg_temp.r_launch_control default values;
 insert into pg_temp.r_settings default values;
 insert into pg_temp.t_subscribers values(s1,'invite@example.invalid','es',now()-interval '2 hours',null),(s2,'buyer@example.invalid','en',now()-interval '1 hour',null),(s3,'pending@example.invalid','es',null,null);
 if exists(select 1 from pg_temp.r_claim_mail('invite')) or exists(select 1 from pg_temp.r_claim_mail('discount')) then raise exception 'disabled bypass'; end if;
 update pg_temp.r_delivery_control set invite_enabled=true,discount_enabled=true;
 if exists(select 1 from pg_temp.r_claim_mail('invite')) or exists(select 1 from pg_temp.r_claim_mail('discount')) then raise exception 'unscheduled or unfinalized bypass'; end if;
 update pg_temp.r_launch_control set phase='preopening',preopens_at=now()-interval '90 minutes',public_at=now()+interval '22 hours 30 minutes';
 select * into rec from pg_temp.r_claim_mail('invite');
 if rec.recipient is distinct from 'invite@example.invalid' or rec.code !~ '^[0-9a-f]{64}$' or not pg_temp.r_mail_is_active(rec.job_id) then raise exception 'invite claim failed'; end if;
 if pg_temp.r_check_preopening_invite(encode(extensions.digest(rec.code,'sha256'),'hex')) is distinct from s1 then raise exception 'invite digest'; end if;
 perform pg_temp.r_mark_mail(rec.job_id,'accepted');
 if pg_temp.r_mail_is_active(rec.job_id) or exists(select 1 from pg_temp.r_claim_mail('invite')) then raise exception 'duplicate invite or late subscriber accepted'; end if;
 -- Alias digest is generated using exactly the existing web token format.
 digest:=encode(extensions.digest(convert_to('holy-shirt/subscriber/v1/unsubscribe','UTF8')||decode('00','hex')||convert_to(rec.unsubscribe_token,'UTF8'),'sha256'),'hex');
 perform pg_temp.r_consume_delivery_unsubscribe(digest);
 if exists(select 1 from pg_temp.t_subscribers where id=s1) or exists(select 1 from pg_temp.r_mail_delivery where subscriber_id=s1) or exists(select 1 from pg_temp.r_preopening_invite where subscriber_id=s1) then raise exception 'alias withdrawal or cascade failed'; end if;
 -- Separate eligible nonbuyer fixture, buyer fixture; only 15% may be emailed.
 insert into pg_temp.t_subscribers values(s1,'discount@example.invalid','en',now()-interval '2 hours',null);
 insert into pg_temp.r_beneficiary(id,subscriber_id) values(b1,s1),(b2,s2);
 insert into pg_temp.r_coupon(beneficiary_id,kind,percent) values(b1,'second_chance',15);
 insert into pg_temp.r_coupon(beneficiary_id,kind,credit_minor) values(b2,'founding_member',12900);
 update pg_temp.r_settings set issuance_enabled=true,finalized_at=now();
 insert into pg_temp.t_collections values(did,'drop-001');
 insert into pg_temp.t_drop_control values(did,'open');
 if exists(select 1 from pg_temp.r_claim_mail('discount')) then raise exception 'discount before closure'; end if;
 update pg_temp.t_drop_control set state='closed';
 select * into rec from pg_temp.r_claim_mail('discount');
 if rec.recipient is distinct from 'discount@example.invalid' or rec.code !~ '^HS-[0-9A-F]{32}$' or not pg_temp.r_mail_is_active(rec.job_id) then raise exception 'discount claim failed'; end if;
 if not exists(select 1 from pg_temp.r_coupon c where c.beneficiary_id=b1 and c.code_hash=encode(extensions.digest(rec.code,'sha256'),'hex') and c.status='issued') then raise exception 'coupon digest'; end if;
 perform pg_temp.r_mark_mail(rec.job_id,'uncertain');
 if pg_temp.r_mail_is_active(rec.job_id) or exists(select 1 from pg_temp.r_claim_mail('discount')) or not exists(select 1 from pg_temp.r_coupon where beneficiary_id=b2 and status='pending') then raise exception 'duplicate or buyer mail'; end if;
end $qa$;
rollback;
select 'PASS: closed flags, 24-hour invite, cutoff, hash, no replay, unsubscribe cascade, post-close 15%, no 10% email' result;

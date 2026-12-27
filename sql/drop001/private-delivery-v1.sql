-- DROP 001 delivery controls. Disabled by default; operator must explicitly enable.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
create role hs_drop001_mailer nologin noinherit nobypassrls nosuperuser nocreatedb nocreaterole connection limit 2;
create table hs_rewards.delivery_control(
 singleton boolean primary key default true check(singleton),
 invite_enabled boolean not null default false,
 discount_enabled boolean not null default false
);
insert into hs_rewards.delivery_control default values;
create table hs_rewards.mail_delivery(
 id uuid primary key default gen_random_uuid(),
 subscriber_id uuid not null references hs_early_access_v3.subscribers(id) on delete cascade,
 kind text not null check(kind in ('invite','discount')),
 unsubscribe_digest text not null unique check(unsubscribe_digest ~ '^[0-9a-f]{64}$'),
 state text not null default 'claimed' check(state in ('claimed','accepted','uncertain')),
 claimed_at timestamptz not null default clock_timestamp(),
 resolved_at timestamptz,
 unique(subscriber_id,kind)
);
alter table hs_rewards.delivery_control enable row level security;
alter table hs_rewards.mail_delivery enable row level security;
revoke all on hs_rewards.delivery_control,hs_rewards.mail_delivery from public,anon,authenticated,service_role,hs_drop001_mailer;
grant usage on schema hs_rewards to hs_drop001_mailer;

create function hs_rewards.claim_mail(p_kind text)
returns table(job_id uuid, recipient text, locale text, code text, unsubscribe_token text, public_at timestamptz)
language plpgsql security definer set search_path=pg_catalog as $$
declare ctl hs_rewards.delivery_control%rowtype; w hs_rewards.launch_control%rowtype;
 sid uuid; benef uuid; raw text; unsub text; mail_id uuid; addr text; lang text;
begin
 if session_user not in ('postgres','hs_drop001_mailer') then raise exception 'unauthorized mailer'; end if;
 select * into ctl from hs_rewards.delivery_control where singleton for update;
 if p_kind='invite' then
  if not ctl.invite_enabled then return; end if;
  select * into w from hs_rewards.launch_control where singleton for update;
  if w.phase<>'preopening' or clock_timestamp()<w.preopens_at or clock_timestamp()>=w.public_at
   or w.public_at-w.preopens_at<>interval '24 hours' then return; end if;
  select s.id,s.email,s.locale into sid,addr,lang
  from hs_early_access_v3.subscribers s where s.confirmed_at is not null and s.withdrawn_at is null
   and s.confirmed_at<=w.preopens_at
   and not exists(select 1 from hs_rewards.preopening_invite i where i.subscriber_id=s.id)
   and not exists(select 1 from hs_rewards.mail_delivery m where m.subscriber_id=s.id and m.kind=p_kind)
  order by s.confirmed_at,s.id limit 1 for update of s;
  if sid is null then return; end if;
  raw:=hs_rewards.create_preopening_invite(sid);
 elsif p_kind='discount' then
  if not ctl.discount_enabled or not exists(select 1 from hs_rewards.settings where singleton and issuance_enabled and finalized_at is not null)
   or not exists(select 1 from hs_data.drop_control d join public.collections c on c.id=d.drop_id where c.slug='drop-001' and d.state='closed') then return; end if;
  select s.id,s.email,s.locale,b.id into sid,addr,lang,benef
  from hs_early_access_v3.subscribers s join hs_rewards.beneficiary b on b.subscriber_id=s.id
  join hs_rewards.coupon c on c.beneficiary_id=b.id
  where s.confirmed_at is not null and s.withdrawn_at is null and c.kind='second_chance' and c.status='pending'
  and not exists(select 1 from hs_rewards.mail_delivery m where m.subscriber_id=s.id and m.kind=p_kind)
  order by s.confirmed_at,s.id limit 1 for update of s;
  if sid is null then return; end if;
  raw:=hs_rewards.issue(benef);
 else raise exception 'invalid delivery kind'; end if;
 unsub:=translate(rtrim(encode(extensions.gen_random_bytes(32),'base64'),'='),'+/','-_');
 insert into hs_rewards.mail_delivery(subscriber_id,kind,unsubscribe_digest) values(sid,p_kind,
  encode(extensions.digest(convert_to('holy-shirt/subscriber/v1/unsubscribe','UTF8')||decode('00','hex')||convert_to(unsub,'UTF8'),'sha256'),'hex')) returning id into mail_id;
 return query select mail_id,addr,lang,raw,unsub,w.public_at;
end $$;

create function hs_rewards.mail_is_active(p_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select session_user in ('postgres','hs_drop001_mailer') and exists(
 select 1 from hs_rewards.mail_delivery m join hs_early_access_v3.subscribers s on s.id=m.subscriber_id
 cross join hs_rewards.delivery_control c cross join hs_rewards.launch_control w cross join hs_rewards.settings a
 where m.id=p_id and m.state='claimed' and s.confirmed_at is not null and s.withdrawn_at is null
 and ((m.kind='invite' and c.invite_enabled and w.phase='preopening' and clock_timestamp()>=w.preopens_at and clock_timestamp()<w.public_at
 and exists(select 1 from hs_rewards.preopening_invite i where i.subscriber_id=s.id and i.revoked_at is null))
 or (m.kind='discount' and c.discount_enabled and a.issuance_enabled and a.finalized_at is not null
 and exists(select 1 from hs_rewards.beneficiary b join hs_rewards.coupon q on q.beneficiary_id=b.id where b.subscriber_id=s.id and q.kind='second_chance' and q.status='issued'))))
$$;
create function hs_rewards.mark_mail(p_id uuid,p_state text) returns void
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if session_user not in ('postgres','hs_drop001_mailer') or p_state not in ('accepted','uncertain') then raise exception 'invalid mail outcome'; end if;
 update hs_rewards.mail_delivery set state=p_state,resolved_at=clock_timestamp() where id=p_id and state='claimed';
end $$;
revoke all on function hs_rewards.claim_mail(text),hs_rewards.mail_is_active(uuid),hs_rewards.mark_mail(uuid,text) from public,anon,authenticated,service_role;
grant execute on function hs_rewards.claim_mail(text),hs_rewards.mail_is_active(uuid),hs_rewards.mark_mail(uuid,text) to hs_drop001_mailer;

-- Additional unsubscribe links do not replace or invalidate original ones.
create function hs_early_access_v3.consume_delivery_unsubscribe(p_digest text) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare sid uuid;
begin
 if session_user<>'hs_early_access_v3_prod' or p_digest is null or p_digest !~ '^[0-9a-f]{64}$' then return; end if;
 select m.subscriber_id into sid from hs_rewards.mail_delivery m where m.unsubscribe_digest=p_digest;
 if sid is null then return; end if;
 update hs_early_access_v3.subscribers set withdrawn_at=greatest(statement_timestamp(),confirmed_at) where id=sid and withdrawn_at is null;
 delete from hs_early_access_v3.subscribers where id=sid and withdrawn_at is not null;
end $$;
revoke all on function hs_early_access_v3.consume_delivery_unsubscribe(text) from public,anon,authenticated,service_role;
grant execute on function hs_early_access_v3.consume_delivery_unsubscribe(text) to hs_early_access_v3_prod;

do $$ begin
 if exists(select 1 from hs_rewards.claim_mail('invite')) or exists(select 1 from hs_rewards.claim_mail('discount')) then raise exception 'disabled delivery gate failed'; end if;
 if hs_rewards.mail_is_active(gen_random_uuid()) then raise exception 'unknown delivery accepted'; end if;
 if has_table_privilege('hs_drop001_mailer','hs_early_access_v3.subscribers','SELECT') or has_table_privilege('hs_drop001_mailer','hs_rewards.mail_delivery','SELECT') then raise exception 'mailer has direct data access'; end if;
 if has_function_privilege('anon','hs_rewards.claim_mail(text)','EXECUTE') or has_function_privilege('authenticated','hs_early_access_v3.consume_delivery_unsubscribe(text)','EXECUTE') then raise exception 'public function exposed'; end if;
end $$;
commit;

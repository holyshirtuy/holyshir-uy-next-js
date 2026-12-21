-- Candidate for independent early-access installation. Execute only in
-- explicitly selected project, after preflight. CLOSED by default. No key here.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '15s';
do $guard$
begin
 if pg_catalog.to_regnamespace('hs_early_access') is not null
    or exists(select 1 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'hs_early_access_register_%') then
   raise exception 'BLOCKED_EARLY_ACCESS_ALREADY_EXISTS';
 end if;
end
$guard$;

create schema hs_early_access;
revoke all on schema hs_early_access from public, anon, authenticated, service_role;
grant usage on schema hs_early_access to anon;

create table hs_early_access.settings (
 singleton boolean primary key default true check (singleton),
 enabled boolean not null default false,
 key_sha256 text not null check (key_sha256 ~ '^[0-9a-f]{64}$')
);
insert into hs_early_access.settings (enabled,key_sha256) values (false,repeat('0',64));
alter table hs_early_access.settings enable row level security;
revoke all on hs_early_access.settings from public, anon, authenticated, service_role;
-- This column is queryable only with a matching credential and the schema
-- must stay outside exposed schemas. The key digest is never granted.
grant select (enabled) on hs_early_access.settings to anon;
create policy credential_for_anon on hs_early_access.settings for select to anon
 using (
  enabled and
  coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'x-hs-signup-key','') ~ '^[0-9a-f]{64}$'
  and key_sha256 = encode(sha256(convert_to(coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'x-hs-signup-key',''),'UTF8')),'hex')
 );

create function hs_early_access.credential_ok() returns boolean
 language sql stable security invoker set search_path = pg_catalog
 as $$ select exists(select 1 from hs_early_access.settings where enabled) $$;
revoke all on function hs_early_access.credential_ok() from public, anon, authenticated, service_role;
grant execute on function hs_early_access.credential_ok() to anon;

create table hs_early_access.signups (
 email text primary key,
 -- Hard lifetime limit on attempts reaching insertion, including duplicates.
 -- Sequence exhaustion fails closed until an explicit administrative review.
 id bigint generated always as identity (maxvalue 5000 no cycle) unique,
 registered_at timestamptz not null default now(),
 consent_version text not null check (consent_version = 'holy-shirt-news-email-v2'),
 locale text not null check (locale in ('es','en')),
 confirmed_at timestamptz,
 constraint normalized_email check (
  email = lower(btrim(email)) and octet_length(email) between 5 and 254
  and length(split_part(email,'@',1)) between 1 and 64
  and split_part(email,'@',1) !~ '(^\.|\.$|\.\.)'
  and email ~ '^[a-z0-9._%+!-]+@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
 )
);
alter table hs_early_access.signups enable row level security;
revoke all on hs_early_access.signups from public, anon, authenticated, service_role;
revoke all on sequence hs_early_access.signups_id_seq from public, anon, authenticated, service_role;
grant insert(email,consent_version,locale) on hs_early_access.signups to anon;
create policy insert_with_server_credential on hs_early_access.signups for insert to anon
 with check (hs_early_access.credential_ok());

create function public.hs_early_access_register_v2(p_email text,p_consent boolean,p_locale text,p_consent_version text)
 returns boolean language plpgsql volatile security invoker
 set search_path = pg_catalog as $function$
declare violated_constraint text;
begin
 if current_user <> 'anon' or not hs_early_access.credential_ok() then
  raise exception using errcode='42501', message='registration unavailable';
 end if;
 if p_consent is distinct from true or p_consent_version is distinct from 'holy-shirt-news-email-v2' or p_locale is null or p_locale not in ('es','en')
    or p_email is null or octet_length(p_email)>254 then
  raise exception using errcode='22023',message='invalid registration';
 end if;
 begin
  insert into hs_early_access.signups(email,consent_version,locale)
  values (lower(btrim(p_email)),p_consent_version,p_locale);
 exception when unique_violation then
  -- Return the same response only for the email primary key conflict.
  get stacked diagnostics violated_constraint = constraint_name;
  if violated_constraint <> 'signups_pkey' then raise; end if;
 end;
 return true;
end
$function$;
revoke all on function public.hs_early_access_register_v2(text,boolean,text,text) from public, anon, authenticated, service_role;
grant execute on function public.hs_early_access_register_v2(text,boolean,text,text) to anon;
-- No new global defaults, roles or settings. Reload only this schema cache.
notify pgrst, 'reload schema';
commit;

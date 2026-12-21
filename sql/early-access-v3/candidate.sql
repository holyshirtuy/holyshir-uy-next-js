-- REVIEW ONLY. Never execute against production/staging without authorization.
-- No exposed RPC, no LOGIN, no credential or grants to runtime roles.
begin;
create schema hs_early_access_v3;
revoke all on schema hs_early_access_v3 from public, anon, authenticated, service_role;
create table hs_early_access_v3.subscribers (
 id uuid primary key,
 email text not null unique check (email=lower(btrim(email)) and length(email) between 5 and 254),
 locale text not null check(locale in ('es','en')),
 consent_version text not null check(consent_version='holy-shirt-news-email-v3'),
 registered_at timestamptz not null default statement_timestamp(),
 confirmed_at timestamptz,
 withdrawn_at timestamptz,
 confirm_digest text not null unique check(confirm_digest ~ '^[0-9a-f]{64}$'),
 unsubscribe_digest text not null unique check(unsubscribe_digest ~ '^[0-9a-f]{64}$'),
 confirm_expires_at timestamptz not null,
 delivery text not null default 'claimed' check(delivery in ('claimed','accepted','uncertain')),
 check(confirm_expires_at > registered_at and confirm_expires_at <= registered_at + interval '24 hours'),
 check(confirmed_at is null or confirmed_at between registered_at and confirm_expires_at),
 check(withdrawn_at is null or withdrawn_at >= coalesce(confirmed_at,registered_at))
);
-- Singleton locked on each claim; lifetime cap, deliberately no automatic reset.
create table hs_early_access_v3.budget (
 singleton boolean primary key check(singleton),
 enabled boolean not null default false,
 attempted integer not null default 0 check(attempted between 0 and 10)
);
insert into hs_early_access_v3.budget values(true,false,0);
alter table hs_early_access_v3.subscribers enable row level security;
alter table hs_early_access_v3.budget enable row level security;
revoke all on all tables in schema hs_early_access_v3 from public, anon, authenticated, service_role;
commit;

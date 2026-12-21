-- Apply after candidate.sql in the production database. The login and intake start closed.
begin;

create role hs_early_access_v3_prod nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
create role hs_early_access_v3_owner nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
grant hs_early_access_v3_owner to current_user with set true;

alter table hs_early_access_v3.budget
 drop constraint budget_attempted_check,
 add check (attempted >= 0),
 add column attempt_day date,
 add column daily_limit integer not null default 0 check (daily_limit >= 0);

grant usage, create on schema hs_early_access_v3 to hs_early_access_v3_owner;
grant usage on schema hs_early_access_v3 to hs_early_access_v3_prod;
grant select (singleton, enabled, attempted, attempt_day, daily_limit), update (attempted, attempt_day)
 on hs_early_access_v3.budget to hs_early_access_v3_owner;
grant select (id, email, locale, consent_version, registered_at, confirmed_at, withdrawn_at, confirm_digest, unsubscribe_digest, confirm_expires_at, delivery),
 insert (id, email, locale, consent_version, confirm_digest, unsubscribe_digest, confirm_expires_at),
 update (id, locale, consent_version, registered_at, confirmed_at, withdrawn_at, confirm_digest, unsubscribe_digest, confirm_expires_at, delivery)
 on hs_early_access_v3.subscribers to hs_early_access_v3_owner;

create policy production_budget_read on hs_early_access_v3.budget for select to hs_early_access_v3_owner using (true);
create policy production_budget_count on hs_early_access_v3.budget for update to hs_early_access_v3_owner using (true) with check (true);
create policy production_subscriber_read on hs_early_access_v3.subscribers for select to hs_early_access_v3_owner using (true);
create policy production_subscriber_insert on hs_early_access_v3.subscribers for insert to hs_early_access_v3_owner with check (true);
create policy production_subscriber_update on hs_early_access_v3.subscribers for update to hs_early_access_v3_owner using (true) with check (true);

create function hs_early_access_v3.claim_production(
 subscriber_id uuid, address text, language_code text, confirmation text, withdrawal text
) returns boolean
language plpgsql security definer set search_path = pg_catalog
as $$
declare
 at_time timestamptz := statement_timestamp();
 utc_day date;
 budget_day date;
 used integer;
 budget_limit integer;
begin
 if session_user <> 'hs_early_access_v3_prod' then return false; end if;
 select attempt_day, attempted, daily_limit into budget_day, used, budget_limit
  from hs_early_access_v3.budget where singleton and enabled for update;
 if not found then return false; end if;
 utc_day := (clock_timestamp() at time zone 'UTC')::date;
 if (case when budget_day = utc_day then used else 0 end) >= budget_limit then return false; end if;

 insert into hs_early_access_v3.subscribers as subscriber
  (id, email, locale, consent_version, confirm_digest, unsubscribe_digest, confirm_expires_at)
 values (subscriber_id, address, language_code, 'holy-shirt-news-email-v3', confirmation, withdrawal, at_time + interval '24 hours')
 on conflict (email) do update set id = excluded.id, locale = excluded.locale, consent_version = excluded.consent_version,
  registered_at = at_time, confirm_digest = excluded.confirm_digest, unsubscribe_digest = excluded.unsubscribe_digest,
  confirm_expires_at = excluded.confirm_expires_at, delivery = 'claimed'
 where subscriber.confirmed_at is null and subscriber.withdrawn_at is null and subscriber.confirm_expires_at <= at_time;
 if not found then return false; end if;

 update hs_early_access_v3.budget
  set attempted = case when attempt_day = utc_day then attempted + 1 else 1 end, attempt_day = utc_day
  where singleton;
 return true;
end;
$$;

create function hs_early_access_v3.mark_production_delivery(subscriber_id uuid, outcome text)
returns void
language sql security definer set search_path = pg_catalog
as $$
 update hs_early_access_v3.subscribers set delivery = outcome
 where session_user = 'hs_early_access_v3_prod' and id = subscriber_id
  and delivery = 'claimed' and outcome in ('accepted', 'uncertain')
$$;

create function hs_early_access_v3.consume_production_link(purpose text, digest text)
returns void
language plpgsql security definer set search_path = pg_catalog
as $$
begin
 if session_user <> 'hs_early_access_v3_prod' then return; end if;
 if purpose = 'confirm' then
  update hs_early_access_v3.subscribers set confirmed_at = statement_timestamp()
  where confirm_digest = digest and confirmed_at is null and withdrawn_at is null and statement_timestamp() < confirm_expires_at;
 elsif purpose = 'unsubscribe' then
  update hs_early_access_v3.subscribers set withdrawn_at = greatest(statement_timestamp(), confirmed_at)
  where unsubscribe_digest = digest and withdrawn_at is null;
 end if;
end;
$$;

revoke all on function hs_early_access_v3.claim_production(uuid, text, text, text, text),
 hs_early_access_v3.mark_production_delivery(uuid, text), hs_early_access_v3.consume_production_link(text, text)
 from public, anon, authenticated, service_role;
grant execute on function hs_early_access_v3.claim_production(uuid, text, text, text, text),
 hs_early_access_v3.mark_production_delivery(uuid, text), hs_early_access_v3.consume_production_link(text, text)
 to hs_early_access_v3_prod;
alter function hs_early_access_v3.claim_production(uuid, text, text, text, text) owner to hs_early_access_v3_owner;
alter function hs_early_access_v3.mark_production_delivery(uuid, text) owner to hs_early_access_v3_owner;
alter function hs_early_access_v3.consume_production_link(text, text) owner to hs_early_access_v3_owner;
revoke create on schema hs_early_access_v3 from hs_early_access_v3_owner;
revoke hs_early_access_v3_owner from current_user;

commit;

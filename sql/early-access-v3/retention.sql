-- Run through the administrative SQL connection after candidate.sql and production.sql.
-- This job uses the database scheduler. It does not grant privileges to the application.
begin;

create extension if not exists pg_cron with schema pg_catalog;

-- Run every 15 minutes, allowing an hour of scheduling margin before the 30-day limit.
-- A renewed request uses its new registered_at. Withdrawals are retained for the separate
-- opt-out evidence policy.
select cron.schedule('hs_early_access_v3_pending_retention', '*/15 * * * *', $cleanup$
 delete from hs_early_access_v3.subscribers
 where confirmed_at is null
   and withdrawn_at is null
   and registered_at <= statement_timestamp() - interval '719 hours';
$cleanup$);

commit;

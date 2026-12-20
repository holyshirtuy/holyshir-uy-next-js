-- Staging only. Provision hs_early_access_v3_preview separately with a secret.
-- This role is reserved for consuming links and cannot read email addresses.
begin;
grant usage on schema hs_early_access_v3 to hs_early_access_v3_preview;
grant select (confirm_digest, unsubscribe_digest, confirmed_at, withdrawn_at, confirm_expires_at),
      update (confirmed_at, withdrawn_at)
on hs_early_access_v3.subscribers to hs_early_access_v3_preview;
create policy preview_consume_select on hs_early_access_v3.subscribers
 for select to hs_early_access_v3_preview using (true);
create policy preview_consume_update on hs_early_access_v3.subscribers
 for update to hs_early_access_v3_preview using (true) with check (true);
commit;

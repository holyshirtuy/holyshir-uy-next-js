-- Apply administratively after production.sql to erase subscriptions on opt-out.
begin;

grant delete on hs_early_access_v3.subscribers to hs_early_access_v3_owner;
create policy production_subscriber_delete_withdrawn on hs_early_access_v3.subscribers
 for delete to hs_early_access_v3_owner using (withdrawn_at is not null);

grant hs_early_access_v3_owner to current_user with set true;
grant create on schema hs_early_access_v3 to hs_early_access_v3_owner;
set local role hs_early_access_v3_owner;

create or replace function hs_early_access_v3.consume_production_link(purpose text, digest text)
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

  -- The marker and deletion commit together. The runtime role has no direct DELETE access.
  delete from hs_early_access_v3.subscribers
  where unsubscribe_digest = digest and withdrawn_at is not null;
 end if;
end;
$$;

reset role;
revoke create on schema hs_early_access_v3 from hs_early_access_v3_owner;
revoke hs_early_access_v3_owner from current_user;

commit;

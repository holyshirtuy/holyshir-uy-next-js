-- Apply after candidate.sql and preview-consume.sql in synthetic staging.
-- Requires the existing dedicated Preview role and leaves the budget closed.
begin;

create function hs_early_access_v3.claim_preview(
 subscriber_id uuid, address text, language_code text, confirmation text, withdrawal text
) returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
 -- Serialize claims on the singleton. Duplicates leave the budget unchanged.
 perform 1 from hs_early_access_v3.budget
  where singleton and enabled and attempted < 10
  for update;
 if not found then return false; end if;

 insert into hs_early_access_v3.subscribers
  (id, email, locale, consent_version, confirm_digest, unsubscribe_digest, confirm_expires_at)
 values (subscriber_id, address, language_code, 'holy-shirt-news-email-v3', confirmation, withdrawal,
         statement_timestamp() + interval '24 hours')
 on conflict (email) do nothing;
 if not found then return false; end if;

 update hs_early_access_v3.budget set attempted = attempted + 1 where singleton;
 return true;
end;
$$;

create function hs_early_access_v3.mark_preview_delivery(subscriber_id uuid, outcome text)
returns void
language sql
security definer
set search_path = pg_catalog
as $$
 update hs_early_access_v3.subscribers set delivery = outcome
 where id = subscriber_id and delivery = 'claimed' and outcome in ('accepted','uncertain')
$$;

revoke all on function hs_early_access_v3.claim_preview(uuid, text, text, text, text)
 from public, anon, authenticated, service_role;
revoke all on function hs_early_access_v3.mark_preview_delivery(uuid, text)
 from public, anon, authenticated, service_role;
grant execute on function hs_early_access_v3.claim_preview(uuid, text, text, text, text)
 to hs_early_access_v3_preview;
grant execute on function hs_early_access_v3.mark_preview_delivery(uuid, text)
 to hs_early_access_v3_preview;

commit;

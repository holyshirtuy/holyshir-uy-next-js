-- Synthetic PostgreSQL only after candidate.sql; rollback all test data.
begin;
do $test$
declare n integer;
begin
 if (select enabled from hs_early_access_v3.budget) then raise exception 'expected closed'; end if;
 if has_schema_privilege('anon','hs_early_access_v3','USAGE') or has_table_privilege('authenticated','hs_early_access_v3.subscribers','SELECT') or has_table_privilege('service_role','hs_early_access_v3.subscribers','SELECT') then
 raise exception 'unexpected direct privilege'; end if;
 insert into hs_early_access_v3.subscribers(id,email,locale,consent_version,confirm_digest,unsubscribe_digest,confirm_expires_at)
 values('00000000-0000-4000-8000-000000000001','fixture@example.invalid','es','holy-shirt-news-email-v3',repeat('a',64),repeat('b',64),statement_timestamp()+interval '24 hours');
 update hs_early_access_v3.subscribers set confirmed_at=statement_timestamp() where confirm_digest=repeat('a',64) and confirmed_at is null and withdrawn_at is null and statement_timestamp()<confirm_expires_at;
 get diagnostics n=row_count; if n<>1 then raise exception 'confirm failed'; end if;
 update hs_early_access_v3.subscribers set confirmed_at=statement_timestamp() where confirm_digest=repeat('a',64) and confirmed_at is null and withdrawn_at is null and statement_timestamp()<confirm_expires_at;
 get diagnostics n=row_count; if n<>0 then raise exception 'replay accepted'; end if;
 update hs_early_access_v3.subscribers set withdrawn_at=statement_timestamp() where unsubscribe_digest=repeat('b',64) and withdrawn_at is null;
 get diagnostics n=row_count; if n<>1 then raise exception 'withdraw failed'; end if;
 update hs_early_access_v3.subscribers set withdrawn_at=statement_timestamp() where unsubscribe_digest=repeat('b',64) and withdrawn_at is null;
 get diagnostics n=row_count; if n<>0 then raise exception 'withdraw replay mutated'; end if;
end
$test$;
rollback;

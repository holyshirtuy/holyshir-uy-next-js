-- Catalog verification without reading email data.
select
 (select not enabled from hs_early_access.settings where singleton) as disabled,
 (select relrowsecurity from pg_class where oid='hs_early_access.signups'::regclass) as signups_rls,
 (select relrowsecurity from pg_class where oid='hs_early_access.settings'::regclass) as settings_rls,
 not has_any_column_privilege('anon','hs_early_access.signups','SELECT') as anon_no_read,
 not has_any_column_privilege('authenticated','hs_early_access.signups','SELECT') as auth_no_read,
 not has_any_column_privilege('service_role','hs_early_access.signups','SELECT') as service_no_read,
 has_column_privilege('anon','hs_early_access.signups','email','INSERT') as anon_email_insert_conditional,
 not has_column_privilege('anon','hs_early_access.signups','confirmed_at','INSERT') as anon_no_confirmation,
 not has_any_column_privilege('anon','hs_early_access.signups','UPDATE') as anon_no_update,
 not has_table_privilege('anon','hs_early_access.signups','DELETE') as anon_no_delete,
 not has_column_privilege('anon','hs_early_access.settings','key_sha256','SELECT') as anon_no_digest_read,
 has_function_privilege('anon','public.hs_early_access_register_v2(text,boolean,text,text)','EXECUTE') as anon_rpc,
 not has_function_privilege('authenticated','public.hs_early_access_register_v2(text,boolean,text,text)','EXECUTE') as auth_no_rpc,
 not has_function_privilege('service_role','public.hs_early_access_register_v2(text,boolean,text,text)','EXECUTE') as service_no_rpc,
 (select not prosecdef from pg_proc where oid='public.hs_early_access_register_v2(text,boolean,text,text)'::regprocedure) as invoker;

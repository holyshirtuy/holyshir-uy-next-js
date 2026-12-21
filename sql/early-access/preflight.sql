-- Read-only targeted inspection; must verify supplied project ID separately.
select current_database() as db, current_user as executor,
 current_setting('server_version_num') as version_num,
 to_regnamespace('hs_early_access') is null as schema_absent,
 not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'hs_early_access_register_%') as rpc_absent,
 (select count(*) from pg_roles where rolname in ('anon','authenticated','service_role'))=3 as roles_exist,
 current_setting('pgrst.db_schemas',true) as session_exposed_schemas;

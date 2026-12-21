\set ON_ERROR_STOP on
-- Dedicated synthetic database only; no remote execution. No real contacts.
do $$
begin
 if current_database() <> 'hs_early_access_test' then raise exception 'not synthetic database'; end if;
 if exists(select 1 from hs_early_access.signups) then raise exception 'not empty'; end if;
end $$;

-- Closed by default, no rows.
set role anon;
do $$ begin
 begin
  perform public.hs_early_access_register_v2('first@example.invalid',true,'es','holy-shirt-news-email-v2');
  raise exception 'closed endpoint unexpectedly callable';
 exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Fixture key: never use outside this disposable isolated instance.
update hs_early_access.settings set enabled=true,key_sha256=encode(sha256(convert_to(repeat('a',64),'UTF8')),'hex');
set role anon;
do $$ begin
 perform set_config('request.headers','{"x-hs-signup-key":"wrong"}',false);
 begin
  perform public.hs_early_access_register_v2('first@example.invalid',true,'es','holy-shirt-news-email-v2');
  raise exception 'wrong key accepted';
 exception when insufficient_privilege then null; end;
 begin
  insert into hs_early_access.signups(email,consent_version,locale) values('first@example.invalid','holy-shirt-news-email-v2','es');
  raise exception 'direct insert bypass';
 exception when insufficient_privilege then null; end;
 perform set_config('request.headers',json_build_object('x-hs-signup-key',repeat('a',64))::text,false);
 begin
  perform public.hs_early_access_register_v2('first@example.invalid',false,'es','holy-shirt-news-email-v2');
  raise exception 'missing consent accepted';
 exception when invalid_parameter_value then null; end;
 begin
  perform public.hs_early_access_register_v2('first@example.invalid',true,'es','drop-001-email-v1');
  raise exception 'old consent accepted';
 exception when invalid_parameter_value then null; end;
 begin
  perform public.hs_early_access_register_v2('bad-address',true,'es','holy-shirt-news-email-v2');
  raise exception 'invalid address accepted';
 exception when check_violation then null; end;
 if not public.hs_early_access_register_v2('First@Example.Invalid',true,'es','holy-shirt-news-email-v2') then raise exception 'valid insert failed'; end if;
 if not public.hs_early_access_register_v2('first@example.invalid',true,'en','holy-shirt-news-email-v2') then raise exception 'duplicate not neutral'; end if;
 begin
  perform email from hs_early_access.signups;
  raise exception 'anon SELECT allowed';
 exception when insufficient_privilege then null; end;
 begin
  update hs_early_access.signups set locale='en';
  raise exception 'anon UPDATE allowed';
 exception when insufficient_privilege then null; end;
 begin
  delete from hs_early_access.signups;
  raise exception 'anon DELETE allowed';
 exception when insufficient_privilege then null; end;
 begin
  perform key_sha256 from hs_early_access.settings;
  raise exception 'anon digest readable';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from hs_early_access.signups) <> 1 or not exists(select 1 from hs_early_access.signups where email='first@example.invalid' and locale='es' and consent_version='holy-shirt-news-email-v2' and confirmed_at is null) then raise exception 'duplicate or consent failure'; end if;
end $$;
set role authenticated;
do $$ begin
 begin
  perform public.hs_early_access_register_v2('second@example.invalid',true,'es','holy-shirt-news-email-v2');
  raise exception 'authenticated execute allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set role service_role;
do $$ begin
 begin
  perform email from hs_early_access.signups;
  raise exception 'service_role SELECT allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;

alter sequence hs_early_access.signups_id_seq restart with 5000;
set role anon;
do $$ begin
 if not public.hs_early_access_register_v2('last@example.invalid',true,'es','holy-shirt-news-email-v2') then raise exception 'last slot failed'; end if;
 begin
  perform public.hs_early_access_register_v2('overflow@example.invalid',true,'es','holy-shirt-news-email-v2');
  raise exception 'capacity bypass';
 exception when sqlstate '2200H' then null; end;
end $$;
reset role;
update hs_early_access.settings set enabled=false;
set role anon;
do $$ begin
 begin
  perform public.hs_early_access_register_v2('closed@example.invalid',true,'es','holy-shirt-news-email-v2');
  raise exception 'closed endpoint accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'EARLY_ACCESS_SQL_TEST_PASS' as result;

-- Connect as actual hs_admin_writer, never SET ROLE from an administrator.
do $$ begin
 if session_user<>'hs_admin_writer' or pg_has_role(session_user,'hs_operator','USAGE') then raise exception 'bad login baseline'; end if;
 begin perform hs_admin.operate('reserve','11111111-1111-1111-1111-111111111111','M',null,null,null,true,null); raise exception 'disabled accepted'; exception when insufficient_privilege then null; end;
end $$;

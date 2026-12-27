do $$ declare x jsonb; y jsonb; a uuid; b uuid; begin
 x:=hs_admin.operate('reserve','11111111-1111-1111-1111-111111111111','M',null,null,null,true,null);
 a:=(x->>'allocation')::uuid; b:=(x->>'beneficiary')::uuid;
 if a is null or b is null or pg_has_role(session_user,'hs_operator','USAGE') then raise exception 'reserve or grant cleanup failed'; end if;
 y:=hs_admin.operate('reserve','11111111-1111-1111-1111-111111111111','M',null,null,null,true,null);
 if y->>'allocation'<>a::text or y->>'beneficiary'<>b::text then raise exception 'idempotency failed'; end if;
 y:=hs_admin.operate('sell','22222222-2222-2222-2222-222222222222',null,a,null,null,true,null);
 if y->>'credit_minor'<>'13900' or y->>'certificate'<>'SYNTHETIC' or pg_has_role(session_user,'hs_operator','USAGE') then raise exception 'sale or cleanup failed'; end if;
 begin perform hs_ops.apply(gen_random_uuid(),'hold','bc32680e-29a9-4ef6-a438-8fa7f7ecb8d4','bd6463e3-007f-4ece-87d1-425d7f21ac82','M'); raise exception 'direct access accepted'; exception when insufficient_privilege then null; end;
 x:=hs_admin.operate('reserve','33333333-3333-3333-3333-333333333333','L',null,null,null,true,null);
 a:=(x->>'allocation')::uuid;
 perform hs_admin.operate('cancel','44444444-4444-4444-4444-444444444444',null,a,null,null,true,null);
 if pg_has_role(session_user,'hs_operator','USAGE') then raise exception 'cancel cleanup failed'; end if;
end $$;

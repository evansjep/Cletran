\set ON_ERROR_STOP on
begin;
create function pg_temp.check_(ok boolean,description text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'FAIL: %',description;end if;raise notice 'PASS: %',description;end$$;
create function pg_temp.reject_(statement text,expected text) returns void language plpgsql as $$begin begin execute statement;exception when others then if sqlstate=expected or sqlerrm like '%'||expected||'%' then raise notice 'PASS rejected (%): %',expected,statement;return;end if;raise;end;raise exception 'FAIL accepted: %',statement;end$$;
grant execute on function pg_temp.check_(boolean,text),pg_temp.reject_(text,text) to anon,authenticated,service_role;
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2","session_id":"00000000-0000-4000-8000-000000000099"}';
select pg_temp.reject_('select clt.product_transition(''20000000-0000-4000-8000-000000000005'',''under_review'',''test'')','42501');
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2","session_id":"00000000-0000-4000-8000-000000000013"}';
select pg_temp.reject_('select clt.product_transition(''20000000-0000-4000-8000-000000000005'',''published'',''test'')','invalid_product_transition');
select clt.product_transition('20000000-0000-4000-8000-000000000005','under_review','synthetic review');
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2","session_id":"00000000-0000-4000-8000-000000000014"}';
select pg_temp.reject_('select clt.product_transition(''20000000-0000-4000-8000-000000000005'',''approved'',''test'')','quality_evidence_required');
reset role;
-- Only the disposable SQL owner can construct artificial inspection evidence.
update clt.products set quality_verified=true where id='20000000-0000-4000-8000-000000000005';
set local role authenticated;
select clt.product_transition('20000000-0000-4000-8000-000000000005','approved','synthetic quality reviewed');
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2","session_id":"00000000-0000-4000-8000-000000000013"}';
select pg_temp.reject_('select clt.product_transition(''20000000-0000-4000-8000-000000000005'',''published'',''test'')','publication_requirements_missing');
reset role;
insert into clt.product_media(variant_id,object_path,alt_text,approved) values('30000000-0000-4000-8000-000000000002','synthetic/demo.png','synthetic placeholder',true);
insert into clt.product_documents(variant_id,evidence_type,private_path,verified_at) values('30000000-0000-4000-8000-000000000002','fixture','synthetic/test.pdf',now());
set local role authenticated;
select clt.product_transition('20000000-0000-4000-8000-000000000005','published','synthetic publication');
reset role;
set local role anon;
select pg_temp.check_((select count(*)=2 from api.catalogue),'reviewed synthetic product published by authorized distinct actor');
reset role;
-- Construct one already-expired pending order without mutating an existing immutable snapshot;
-- all fixtures roll back. No artificial wait or wall-clock override.
insert into clt.carts(id,user_id,market,status) values('70000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','NG','ordered');
insert into clt.orders(id,user_id,cart_id,request_key,warehouse_id,market,currency,method,items_minor,tax_minor,delivery_minor,total_minor,expires_at,created_at)
values('70000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001','fixture-expiry','40000000-0000-4000-8000-000000000001','NG','NGN','pickup',500000,34884,0,500000,now()-interval '1 minute',now()-interval '16 minutes');
insert into clt.order_items(id,order_id,variant_id,price_id,sku_snapshot,name_snapshot,warranty_policy_id,unit_minor,qty,tax_minor)
select '70000000-0000-4000-8000-000000000003','70000000-0000-4000-8000-000000000002',variant_id,id,'TEST-CHARGER','Synthetic charger','20000000-0000-4000-8000-000000000003',500000,1,34884 from clt.prices where variant_id='30000000-0000-4000-8000-000000000001';
select clt.move_stock('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','fixture-expiry-hold','reserve',0,1,0,0,'70000000-0000-4000-8000-000000000003','synthetic expired hold');
insert into clt.reservations values('70000000-0000-4000-8000-000000000003',1,1,'held');
insert into clt.payment_attempts(order_id,reference,amount_minor,currency) values('70000000-0000-4000-8000-000000000002','70000000-0000-4000-8000-000000000004',500000,'NGN');
set local role service_role;
select pg_temp.check_((clt.run_reservation_maintenance()->>'expired')::int=1,'one due unpaid reservation expires');
select pg_temp.check_((clt.run_reservation_maintenance()->>'expired')::int=0,'expiry idempotent');
select pg_temp.check_(clt.apply_payment_event('expiry-late','70000000-0000-4000-8000-000000000004','success',500000,'NGN')='exception','late post-expiry capture requires remediation');
select pg_temp.reject_('select clt.apply_payment_event(''expiry-late'',''70000000-0000-4000-8000-000000000004'',''success'',1,''NGN'')','event_key_conflict');
reset role;
select pg_temp.check_((select reserved=0 and on_hand=5 from clt.stock_balances),'expiry and late capture cannot restore hold');
select pg_temp.check_((select count(*)=0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='clt' and p.prosecdef and not exists(select 1 from unnest(p.proconfig) opt where opt like 'search_path=%')),'all privileged functions set a controlled search path');
select pg_temp.check_((select count(*)=0 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='clt' and p.proname<>'public_compatibility' and has_function_privilege('anon',p.oid,'EXECUTE')),'no unintended anonymous function execution');
select pg_temp.check_((select count(*)=0 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='api' and c.relkind='v' and not coalesce('security_invoker=true'=any(c.reloptions),false)),'all exposed views security invoker');
select pg_temp.reject_('update clt.audit_events set reason=''tamper''','55000');
select pg_temp.check_((select bool_and(ledger_matches) from clt.stock_reconciliation),'expiry ledger reconciles');
rollback;

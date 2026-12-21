\set ON_ERROR_STOP on
begin;
create function pg_temp.check_(ok boolean,description text) returns void language plpgsql as $$begin
 if ok is distinct from true then raise exception 'FAIL: %',description;end if;raise notice 'PASS: %',description;end$$;
create function pg_temp.reject_(statement text,expected text) returns void language plpgsql as $$begin
 begin execute statement;exception when others then
 if sqlstate=expected or sqlerrm like '%'||expected||'%' then raise notice 'PASS rejected (%): %',expected,statement;return;end if;raise;end;
 raise exception 'FAIL accepted: %',statement;end$$;
grant execute on function pg_temp.check_(boolean,text),pg_temp.reject_(text,text) to anon,authenticated,service_role;
set local role anon;
select pg_temp.check_((select count(*)=1 from api.catalogue),'only published enabled retail catalogue');
select pg_temp.reject_('select * from clt.orders','42501');
select pg_temp.reject_('update clt.stock_balances set on_hand=9999','42501');
select pg_temp.reject_('select clt.ensure_profile()','42501');
reset role;
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1","session_id":"00000000-0000-4000-8000-000000000011"}';
select pg_temp.check_((select count(*)=1 from api.organizations),'organization isolation A');
select pg_temp.check_(clt.public_compatibility('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000003','charging')='verified_compatible','verified compatibility');
select pg_temp.check_(clt.public_compatibility('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000004','charging')='incompatible','connector mismatch');
select pg_temp.check_(clt.public_compatibility('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000005','charging')='limitations','power limitation');
select pg_temp.check_(clt.public_compatibility('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000006','charging')='unverified','unknown device evidence');
select pg_temp.reject_('select clt.record_compatibility(''30000000-0000-4000-8000-000000000001'',''60000000-0000-4000-8000-000000000003'',''charging'',''incompatible'',''fake'')','42501');
select pg_temp.reject_('select clt.set_staff_role(''00000000-0000-4000-8000-000000000001'',''security_admin'',true,''fake'')','42501');
select clt.create_cart('NG') as cart \gset
select clt.set_cart_item(:'cart','30000000-0000-4000-8000-000000000001',2);
select clt.checkout(:'cart','40000000-0000-4000-8000-000000000001','pickup','checkout-a') as ord \gset
select pg_temp.check_(clt.checkout(:'cart','40000000-0000-4000-8000-000000000001','pickup','checkout-a')=:'ord','checkout exact retry');
select pg_temp.check_((select total_minor=1000000 and tax_minor=69767 and status='pending_payment' from api.orders where id=:'ord'),'authoritative integer price and inclusive tax');
select pg_temp.reject_(format('update clt.orders set payment_status=''captured'' where id=%L',:'ord'),'42501');
select pg_temp.reject_('select clt.apply_payment_event(''spoof'',gen_random_uuid(),''success'',1,''NGN'')','42501');
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1","session_id":"00000000-0000-4000-8000-000000000012"}';
select pg_temp.check_((select count(*)=0 from api.orders),'cross-customer order isolation');
select pg_temp.check_((select count(*)=0 from clt.order_items),'cross-customer line isolation');
select pg_temp.check_((select count(*)=1 from api.organizations),'organization isolation B');
select pg_temp.reject_(format('select clt.set_cart_item(%L,''30000000-0000-4000-8000-000000000001'',1)',:'cart'),'42501');
reset role;
select reference as ref from clt.payment_attempts where order_id=:'ord' \gset
select id as item from clt.order_items where order_id=:'ord' \gset
select pg_temp.check_((select reserved=2 and on_hand=5 from clt.stock_balances),'checkout reserves without stock deduction');
set local role service_role;
select pg_temp.check_(clt.apply_payment_event('wrong',:'ref','success',1,'NGN')='exception','amount mismatch exception');
select pg_temp.check_(clt.apply_payment_event('paid',:'ref','success',1000000,'NGN')='applied','verified simulated capture');
select pg_temp.check_(clt.apply_payment_event('paid',:'ref','success',1000000,'NGN')='applied','exact event replay');
select pg_temp.check_(clt.apply_payment_event('delayed-failure',:'ref','failure',1000000,'NGN')='ignored','out of order failure ignored');
reset role;
select pg_temp.check_((select count(*)=1 from clt.postings),'capture posting exactly once');
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1","session_id":"00000000-0000-4000-8000-000000000013"}';
select pg_temp.reject_(format('select clt.ship_item(%L,1,''ship-a'')',:'item'),'42501');
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2","session_id":"00000000-0000-4000-8000-000000000013"}';
select (api.submit_expansion_operation('fulfillment.dispatch','11111111-0000-4000-8000-000000000003',jsonb_build_object('subject',:'item','qty',1,'reason','Synthetic dispatch')))->>'id' as ship \gset
select pg_temp.check_((api.submit_expansion_operation('fulfillment.dispatch','11111111-0000-4000-8000-000000000003',jsonb_build_object('subject',:'item','qty',1,'reason','Synthetic dispatch')))->>'id'=:'ship','same shipment retry');
select pg_temp.reject_(format('select clt.ship_item(%L,1,''ship-a'')',:'item'),'42501');
-- The legacy arbitrary refund command is internal only. Keep domain-level
-- limits exercised as the disposable SQL owner with synthetic actor claims.
select pg_temp.reject_(format('select clt.request_refund(%L,100000,''refund-a'',''Synthetic review'')',:'ord'),'42501');
reset role;
select clt.request_refund(:'ord',100000,'refund-a','Synthetic review') as refund \gset
select pg_temp.reject_(format('select clt.request_refund(%L,1000000,''refund-b'',''excess'')',:'ord'),'refund_limit');
select pg_temp.reject_(format('select clt.approve_refund(%L)',:'refund'),'42501');
set local role authenticated;
select clt.po_transition('50000000-0000-4000-8000-000000000002','submitted','test');
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2","session_id":"00000000-0000-4000-8000-000000000014"}';
select pg_temp.reject_(format('select clt.approve_refund(%L)',:'refund'),'42501');
reset role;
select clt.approve_refund(:'refund');
set local role authenticated;
select clt.po_transition('50000000-0000-4000-8000-000000000002','approved','test');
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2","session_id":"00000000-0000-4000-8000-000000000013"}';
select clt.po_transition('50000000-0000-4000-8000-000000000002','ordered','test');
select clt.receive_goods('50000000-0000-4000-8000-000000000003',2,'po-receipt') as receipt \gset
select pg_temp.check_(clt.receive_goods('50000000-0000-4000-8000-000000000003',2,'po-receipt')=:'receipt','receipt retry');
reset role;
select pg_temp.check_((select on_hand=6 and reserved=1 and quarantined=2 from clt.stock_balances),'partial shipment and quarantine arithmetic');
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2","session_id":"00000000-0000-4000-8000-000000000014"}';
select clt.inspect_goods(:'receipt',true,'synthetic QA');
reset role;
set local role service_role;
select clt.complete_refund(:'refund',100000,'NGN');
select clt.complete_refund(:'refund',100000,'NGN');
reset role;
select pg_temp.check_((select count(*)=2 from clt.postings),'exactly one capture and one refund');
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1","session_id":"00000000-0000-4000-8000-000000000011"}';
select pg_temp.check_((select count(*)=1 from api.ownership),'ownership snapshot after shipment');
select clt.request_return(:'item',1,'synthetic return') as ret \gset
select pg_temp.reject_(format('select clt.request_return(%L,1,''duplicate quantity'')',:'item'),'return_quantity_limit');
select clt.create_cart('NG') as cart2 \gset
select clt.set_cart_item(:'cart2','30000000-0000-4000-8000-000000000001',1);
select clt.checkout(:'cart2','40000000-0000-4000-8000-000000000001','pickup','checkout-b') as ord2 \gset
select clt.cancel_order(:'ord2');
reset role;
select reference as ref2 from clt.payment_attempts where order_id=:'ord2' \gset
set local role service_role;
select pg_temp.check_(clt.apply_payment_event('late',:'ref2','success',500000,'NGN')='exception','late success recorded rather than re-reserved');
reset role;
select pg_temp.check_((select status='cancelled' and payment_status='captured_exception' from clt.orders where id=:'ord2'),'late capture no fulfillment');
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2","session_id":"00000000-0000-4000-8000-000000000013"}';
select pg_temp.reject_(format('select clt.receive_return(%L)',:'ret'),'42501');
select api.submit_institutional_operation('return.receive',gen_random_uuid(),jsonb_build_object('subject',:'ret','reason','Synthetic receipt'));
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2","session_id":"00000000-0000-4000-8000-000000000014"}';
select pg_temp.reject_(format('select clt.inspect_return(%L,false,''synthetic damaged return'')',:'ret'),'42501');
select api.submit_institutional_operation('return.inspect',gen_random_uuid(),jsonb_build_object('subject',:'ret','target','rejected','reason','Synthetic damaged return'));
reset role;
select pg_temp.check_((select damaged=1 and quarantined=0 from clt.stock_balances),'damaged return excluded from sellable stock');
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1","session_id":"00000000-0000-4000-8000-000000000011"}';
select clt.create_cart('NG') as cart3 \gset
select clt.set_cart_item(:'cart3','30000000-0000-4000-8000-000000000001',1);
select clt.checkout(:'cart3','40000000-0000-4000-8000-000000000001','pickup','checkout-c') as ord3 \gset
reset role;
select reference as ref3 from clt.payment_attempts where order_id=:'ord3' \gset
set local role service_role;
select pg_temp.check_(clt.apply_payment_event('failed',:'ref3','failure',500000,'NGN')='applied','failed payment releases stock');
reset role;
select pg_temp.check_((select reserved=1 from clt.stock_balances),'failed and cancelled reservations released');
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2","session_id":"00000000-0000-4000-8000-000000000013"}';
select pg_temp.check_(clt.record_simulated_settlement(:'ord','bad-settlement','NGN',1,0,1)='exception','settlement mismatch recorded');
select pg_temp.check_(clt.record_simulated_settlement(:'ord','good-settlement','NGN',900000,15000,885000)='matched','settlement after partial refund matched');
select pg_temp.check_(clt.record_simulated_settlement(:'ord','good-settlement','NGN',900000,15000,885000)='matched','settlement retry');
select pg_temp.check_(not has_function_privilege('authenticated','clt.create_purchase_order(uuid,uuid,text,jsonb)','execute'),'direct draft command denied');
select (api.submit_institutional_operation('procurement.draft',gen_random_uuid(),jsonb_build_object('supplier','50000000-0000-4000-8000-000000000001','warehouse','40000000-0000-4000-8000-000000000001','variant','30000000-0000-4000-8000-000000000001','qty',1,'unit_minor','200000','reason','Synthetic draft'))->>'id') as draft_po \gset
reset role;
select pg_temp.check_((select count(*)=1 from clt.po_lines where po_id=:'draft_po'),'draft PO with validated line');
select pg_temp.check_((select count(*)=2 from clt.postings where source_key like 'settlement-%'),'one settlement net/fee posting pair each');
select pg_temp.check_((select bool_and(ledger_matches) from clt.stock_reconciliation),'ledger and stock balances reconcile');
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1","session_id":"00000000-0000-4000-8000-000000000011"}';
select clt.save_device('60000000-0000-4000-8000-000000000003');
select id as own from api.ownership limit 1 \gset
select clt.open_support_case('warranty',:'own','Synthetic support') as support \gset
select clt.request_privacy('access');
select pg_temp.check_((select count(*)=1 from clt.saved_devices),'saved device owned');
select pg_temp.check_((select count(*)=1 from clt.support_cases),'warranty support owned');
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1","session_id":"00000000-0000-4000-8000-000000000012"}';
select pg_temp.check_((select count(*)=0 from clt.support_cases),'cross-customer case denial');
select pg_temp.reject_(format('select clt.open_support_case(''warranty'',%L,''not mine'')',:'own'),'42501');
reset role;
select pg_temp.reject_('insert into clt.prices(variant_id,market,channel,currency,amount_minor,valid_from,valid_until,approved_by) values(''30000000-0000-4000-8000-000000000001'',''NG'',''retail'',''NGN'',1,''2025-01-01'',''2026-01-01'',''00000000-0000-4000-8000-000000000003'')','23P01');
select pg_temp.reject_('insert into clt.cart_items(cart_id,variant_id,qty) values(gen_random_uuid(),''30000000-0000-4000-8000-000000000001'',1)','23503');
select pg_temp.check_((select count(*)=0 from pg_tables t where schemaname='clt' and not rowsecurity),'all domain tables RLS-enabled');
select pg_temp.check_((select count(*)=0 from information_schema.role_table_grants where table_schema='clt' and grantee in ('anon','authenticated') and privilege_type in ('INSERT','UPDATE','DELETE','TRUNCATE')),'no direct public mutation grants');
select pg_temp.reject_('update clt.stock_movements set reason=''tamper''','55000');
select pg_temp.reject_('insert into clt.stock_balances(warehouse_id,variant_id,on_hand,reserved) values(''40000000-0000-4000-8000-000000000001'',''30000000-0000-4000-8000-000000000002'',0,1)','23514');
rollback;


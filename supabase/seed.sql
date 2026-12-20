begin;
-- Owner-only local fixture activation. Never include this file in a hosted migration.
update clt.activation_state set mode='synthetic_enabled' where singleton;
insert into auth.users(id,email,aud,role) values
('00000000-0000-4000-8000-000000000001','buyer-a@example.invalid','authenticated','authenticated'),
('00000000-0000-4000-8000-000000000002','buyer-b@example.invalid','authenticated','authenticated'),
('00000000-0000-4000-8000-000000000003','operator@example.invalid','authenticated','authenticated'),
('00000000-0000-4000-8000-000000000004','reviewer@example.invalid','authenticated','authenticated');
insert into clt.profiles(user_id) select id from auth.users where email like '%@example.invalid';
insert into auth.sessions(id,user_id,created_at,updated_at,not_after) values
('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001',now(),now(),now()+interval '1 day'),
('00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000002',now(),now(),now()+interval '1 day'),
('00000000-0000-4000-8000-000000000013','00000000-0000-4000-8000-000000000003',now(),now(),now()+interval '1 day'),
('00000000-0000-4000-8000-000000000014','00000000-0000-4000-8000-000000000004',now(),now(),now()+interval '1 day');
insert into clt.staff_roles(user_id,role_code) select '00000000-0000-4000-8000-000000000003',code from clt.roles where code in ('catalogue_editor','catalogue_publisher','pricing_officer','procurement_officer','warehouse_operator','fulfillment_operator','finance_officer');
insert into clt.staff_roles(user_id,role_code) select '00000000-0000-4000-8000-000000000004',code from clt.roles where code in ('catalogue_reviewer','procurement_approver','qa_officer','finance_approver','auditor');
insert into clt.organizations(id,name,status) values ('10000000-0000-4000-8000-000000000001','Synthetic organization A','active'),('10000000-0000-4000-8000-000000000002','Synthetic organization B','active');
insert into clt.memberships values ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','owner',true),('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','owner',true);
update clt.markets set enabled=true where code='NG';
update clt.channels set enabled=true where code='retail';
insert into clt.delivery_policies(market,currency,method,amount_minor,enabled) values('NG','NGN','pickup',0,true),('NG','NGN','simulated_delivery',100000,true);
insert into clt.categories(id,department_id,slug,name) select '20000000-0000-4000-8000-000000000001',id,'demo-chargers','Synthetic chargers' from clt.departments where slug='power';
insert into clt.brands(id,name) values('20000000-0000-4000-8000-000000000002','Synthetic Test Brand');
insert into clt.warranty_policies(id,issuer_kind,term_days,terms,revision) values('20000000-0000-4000-8000-000000000003','cletran',30,'Synthetic warranty; no real coverage',1);
insert into clt.products(id,category_id,brand_id,slug,name,status,quality_verified) values
('20000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','demo-charger','Synthetic charger','published',true),
('20000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','demo-hidden','Synthetic unpublished charger','draft',false);
insert into clt.variants(id,product_id,sku,mpn,variant_name,warranty_policy_id,compatibility_required) values
('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000004','TEST-CHARGER','DEMO-1','Synthetic USB-C','20000000-0000-4000-8000-000000000003',true),
('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000005','TEST-HIDDEN','DEMO-2','Synthetic hidden','20000000-0000-4000-8000-000000000003',false);
insert into clt.prices(variant_id,market,channel,currency,amount_minor,tax_bps,valid_from,valid_until,approved_by) select id,'NG','retail','NGN',500000,750,'2020-01-01','2099-01-01','00000000-0000-4000-8000-000000000003' from clt.variants;
insert into clt.sales_availability select id,'NG','retail',true from clt.variants;
insert into clt.warehouses(id,market,name,enabled) values('40000000-0000-4000-8000-000000000001','NG','Synthetic local warehouse',true);
insert into clt.warehouse_access values('40000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003'),('40000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004');
select clt.move_stock('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','fixture:opening','adjustment',5,0,0,0,'40000000-0000-4000-8000-000000000001','synthetic local opening stock');
insert into clt.suppliers(id,name,qualification) values('50000000-0000-4000-8000-000000000001','Synthetic supplier','qualified');
insert into clt.purchase_orders(id,supplier_id,warehouse_id,currency,created_by) values('50000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','NGN','00000000-0000-4000-8000-000000000003');
insert into clt.po_lines(id,po_id,variant_id,qty,unit_minor) values('50000000-0000-4000-8000-000000000003','50000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001',2,300000);
insert into clt.device_manufacturers(id,name) values('60000000-0000-4000-8000-000000000001','Synthetic manufacturer');
insert into clt.device_families(id,manufacturer_id,name) values('60000000-0000-4000-8000-000000000002','60000000-0000-4000-8000-000000000001','Synthetic devices');
insert into clt.devices(id,family_id,model,generation,region,connector,protocol,required_watts) values
('60000000-0000-4000-8000-000000000003','60000000-0000-4000-8000-000000000002','Demo A','1','NG','USB-C','PD',20),
('60000000-0000-4000-8000-000000000004','60000000-0000-4000-8000-000000000002','Demo B','1','NG','Lightning','PD',20),
('60000000-0000-4000-8000-000000000005','60000000-0000-4000-8000-000000000002','Demo C','1','NG','USB-C','PD',65),
('60000000-0000-4000-8000-000000000006','60000000-0000-4000-8000-000000000002','Demo D','1','NG','USB-C','PD',20);
insert into clt.accessory_capabilities(variant_id,connector,protocol,max_watts) values('30000000-0000-4000-8000-000000000001','USB-C','PD',30);
insert into clt.compatibility_evidence(variant_id,device_id,feature,conclusion,source_ref,reviewed_by,reviewed_at,revision) values('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000003','charging','verified_compatible','fixture-only','00000000-0000-4000-8000-000000000004',now(),1);
commit;

\set ON_ERROR_STOP on
begin;
insert into storage.objects(bucket_id,name) values
('customer-evidence','00000000-0000-4000-8000-000000000001/demo.pdf'),
('customer-evidence','00000000-0000-4000-8000-000000000002/demo.pdf'),
('supplier-documents','test-private.pdf');
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"00000000-0000-4000-8000-000000000011"}';
do $$begin
 if (select count(*) from storage.objects where bucket_id='customer-evidence')<>1 then raise exception 'storage_customer_isolation';end if;
 if exists(select 1 from storage.objects where bucket_id='supplier-documents') then raise exception 'supplier_document_exposed';end if;
 begin insert into storage.objects(bucket_id,name) values('product-media','unauthorized.png');raise exception 'upload_accepted';exception when insufficient_privilege then null;end;
 raise notice 'PASS: storage owner isolation and no public upload';
end$$;
rollback;

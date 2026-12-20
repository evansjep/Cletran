begin;
create table clt.shipments (
 id uuid primary key default gen_random_uuid(),order_id uuid not null references clt.orders,order_item_id uuid not null references clt.order_items,qty integer not null check(qty>0),command_key text unique not null,status text not null default 'dispatched' check(status in ('dispatched','delivered','exception')),operator_id uuid not null references clt.profiles,created_at timestamptz not null default now()
);
create index shipment_item on clt.shipments(order_item_id);
create table clt.ownership (
 id uuid primary key default gen_random_uuid(),shipment_id uuid not null unique references clt.shipments,user_id uuid not null references clt.profiles,variant_id uuid not null references clt.variants,qty integer not null check(qty>0),
 warranty_terms text not null,warranty_issuer text not null,warranty_start date not null,warranty_end date not null,check(warranty_end>=warranty_start)
);
create index ownership_user on clt.ownership(user_id);
create trigger ownership_immutable before update or delete on clt.ownership for each row execute function clt.immutable();
create function clt.ship_item(item uuid,q integer,k text) returns uuid language plpgsql security definer set search_path='' as $$
declare i clt.order_items%rowtype;o clt.orders%rowtype;r clt.reservations%rowtype;s clt.shipments%rowtype;a uuid;sid uuid;wp clt.warranty_policies%rowtype;
begin
 if k is null or length(k) not between 1 and 100 or q is null or q<=0 then raise exception 'invalid_shipment';end if;
 select * into strict i from clt.order_items where id=item;
 select * into strict o from clt.orders where id=i.order_id for update;
 a:=clt.require_warehouse(o.warehouse_id,'fulfillment.manage');
 perform pg_advisory_xact_lock(hashtextextended('ship:'||k,0));
 select * into s from clt.shipments where command_key=k;
 if found then if row(s.order_item_id,s.qty) is distinct from row(item,q) then raise exception 'shipment_key_conflict';end if;return s.id;end if;
 select * into strict r from clt.reservations where order_item_id=item for update;
 if o.payment_status<>'captured' or r.status<>'committed' or q>r.remaining then raise exception 'shipment_not_eligible';end if;
 insert into clt.shipments(order_id,order_item_id,qty,command_key,operator_id) values(o.id,item,q,k,a) returning id into sid;
 perform clt.move_stock(o.warehouse_id,i.variant_id,'ship:'||sid,'ship',-q,-q,0,0,sid,'fulfillment');
 update clt.reservations set remaining=remaining-q,status=case when remaining=q then 'consumed' else 'committed' end where order_item_id=item;
 if exists(select 1 from clt.order_items oi join clt.reservations z on z.order_item_id=oi.id where oi.order_id=o.id and z.status='committed') then
 update clt.orders set status='partially_fulfilled',fulfillment_status='partial' where id=o.id;
 else update clt.orders set status='fulfilled',fulfillment_status='fulfilled' where id=o.id;end if;
 select * into strict wp from clt.warranty_policies where id=i.warranty_policy_id;
 insert into clt.ownership(shipment_id,user_id,variant_id,qty,warranty_terms,warranty_issuer,warranty_start,warranty_end) values(sid,o.user_id,i.variant_id,q,wp.terms,wp.issuer_kind,current_date,current_date+wp.term_days);
 perform clt.audit_act('stock.ship','order',o.id,k);return sid;
end $$;
create trigger warranty_policy_immutable before update or delete on clt.warranty_policies for each row execute function clt.immutable();
create table clt.returns (
 id uuid primary key default gen_random_uuid(),order_item_id uuid not null references clt.order_items,user_id uuid not null references clt.profiles,
 qty integer not null check(qty>0),reason text not null check(length(trim(reason))>0),status text not null default 'requested' check(status in ('requested','received','restocked','damaged','rejected')),
 received_by uuid references clt.profiles,created_at timestamptz not null default now()
);
create index returns_item on clt.returns(order_item_id);
create function clt.request_return(item uuid,q integer,reason_ text) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.actor();i clt.order_items%rowtype;o clt.orders%rowtype;r uuid;
begin
 select * into strict i from clt.order_items where id=item;
 select * into strict o from clt.orders where id=i.order_id and user_id=a for update;
 if q is null or q<=0 or q+coalesce((select sum(qty) from clt.returns where order_item_id=item and status<>'rejected'),0)>coalesce((select sum(qty) from clt.shipments where order_item_id=item),0) then raise exception 'return_quantity_limit';end if;
 insert into clt.returns(order_item_id,user_id,qty,reason) values(item,a,q,reason_) returning id into r;perform clt.audit_act('return.request','return',r,r::text);return r;
end $$;
create function clt.receive_return(rid uuid) returns void language plpgsql security definer set search_path='' as $$
declare r clt.returns%rowtype;i clt.order_items%rowtype;o clt.orders%rowtype;a uuid;
begin
 select * into strict r from clt.returns where id=rid for update;
 select * into strict i from clt.order_items where id=r.order_item_id;select * into strict o from clt.orders where id=i.order_id;
 a:=clt.require_warehouse(o.warehouse_id,'inventory.receive');
 if r.status<>'requested' then raise exception 'invalid_return_receipt';end if;
 perform clt.move_stock(o.warehouse_id,i.variant_id,'return:'||rid,'return',r.qty,0,r.qty,0,rid,'return quarantine');
 update clt.returns set status='received',received_by=a where id=rid;perform clt.audit_act('return.receive','return',rid,rid::text);
end $$;
create function clt.inspect_return(rid uuid,accepted boolean,reason_ text) returns void language plpgsql security definer set search_path='' as $$
declare r clt.returns%rowtype;i clt.order_items%rowtype;o clt.orders%rowtype;a uuid;
begin
 select * into strict r from clt.returns where id=rid for update;
 select * into strict i from clt.order_items where id=r.order_item_id;select * into strict o from clt.orders where id=i.order_id;
 a:=clt.require_warehouse(o.warehouse_id,'inventory.inspect');
 if r.status<>'received' or r.received_by=a or accepted is null then raise exception 'invalid_return_inspection';end if;
 perform clt.move_stock(o.warehouse_id,i.variant_id,'inspect-return:'||rid,'inspection',0,0,-r.qty,case when accepted then 0 else r.qty end,rid,reason_);
 update clt.returns set status=case when accepted then 'restocked' else 'damaged' end where id=rid;perform clt.audit_act('return.inspect','return',rid,rid::text,reason_);
end $$;
create table clt.saved_devices (user_id uuid references clt.profiles,device_id uuid references clt.devices,primary key(user_id,device_id));
create table clt.support_cases (id uuid primary key default gen_random_uuid(),user_id uuid not null references clt.profiles,ownership_id uuid references clt.ownership,kind text not null check(kind in ('warranty','technical','complaint')),status text not null default 'open' check(status in ('open','review','resolved','closed')),description text not null,created_at timestamptz not null default now());
create table clt.business_quotes (id uuid primary key default gen_random_uuid(),organization_id uuid not null references clt.organizations,requested_by uuid not null references clt.profiles,status text not null default 'draft' check(status in ('draft','requested','quoted','expired','declined')),created_at timestamptz not null default now());
create table clt.business_quote_items (quote_id uuid references clt.business_quotes,variant_id uuid references clt.variants,qty integer not null check(qty>0),primary key(quote_id,variant_id));
create table clt.privacy_requests (id uuid primary key default gen_random_uuid(),user_id uuid not null references clt.profiles,kind text not null check(kind in ('access','correction','deletion')),status text not null default 'requested' check(status in ('requested','review','closed')),created_at timestamptz not null default now());
-- No direct writes through Data API. All domain tables have RLS; internal commands live outside exposed schema.
do $$ declare t record;begin for t in select tablename from pg_tables where schemaname='clt' loop execute format('alter table clt.%I enable row level security',t.tablename);end loop;end $$;
revoke all on all tables in schema clt,api from public,anon,authenticated,service_role;
revoke all on all sequences in schema clt,api from public,anon,authenticated,service_role;
revoke all on all functions in schema clt,api from public,anon,authenticated,service_role;
grant usage on schema clt to anon,authenticated,service_role;
grant usage on schema api to anon,authenticated;
grant execute on function clt.active_user(),clt.member_of(uuid),clt.has_permission(text) to authenticated;
create policy product_public on clt.products for select to anon,authenticated using(status='published');
create policy variant_public on clt.variants for select to anon,authenticated using(enabled and exists(select 1 from clt.products p where p.id=product_id and p.status='published'));
create policy price_public on clt.prices for select to anon,authenticated using(channel='retail' and now()>=valid_from and now()<valid_until and exists(select 1 from clt.variants v where v.id=variant_id));
create policy availability_public on clt.sales_availability for select to anon,authenticated using(enabled and channel='retail' and exists(select 1 from clt.variants v where v.id=variant_id));
create policy market_public on clt.markets for select to anon,authenticated using(enabled);
create policy channel_public on clt.channels for select to anon,authenticated using(enabled);
grant select(id,name,slug,status,category_id) on clt.products to anon,authenticated;
grant select(id,product_id,sku,variant_name,enabled) on clt.variants to anon,authenticated;
grant select(variant_id,market,channel,currency,amount_minor,tax_bps,valid_from,valid_until) on clt.prices to anon,authenticated;
grant select on clt.sales_availability,clt.markets,clt.channels to anon,authenticated;
create view api.catalogue with(security_invoker=true) as
select p.id product_id,p.name,p.slug,p.category_id,v.id variant_id,v.sku,v.variant_name,pr.market,pr.currency,pr.amount_minor,pr.tax_bps
from clt.products p join clt.variants v on v.product_id=p.id join clt.prices pr on pr.variant_id=v.id
join clt.sales_availability s on s.variant_id=v.id and s.market=pr.market and s.channel=pr.channel
join clt.markets m on m.code=pr.market join clt.channels c on c.code=pr.channel;
grant select on api.catalogue to anon,authenticated;
create policy own_profile on clt.profiles for select to authenticated using(user_id=clt.active_user());
create policy own_cart on clt.carts for select to authenticated using(user_id=clt.active_user());
create policy own_cart_items on clt.cart_items for select to authenticated using(exists(select 1 from clt.carts c where c.id=cart_id));
create policy own_order on clt.orders for select to authenticated using(user_id=clt.active_user());
create policy own_order_item on clt.order_items for select to authenticated using(exists(select 1 from clt.orders o where o.id=order_id));
create policy own_ownership on clt.ownership for select to authenticated using(user_id=clt.active_user());
create policy own_return on clt.returns for select to authenticated using(user_id=clt.active_user());
create policy own_case on clt.support_cases for select to authenticated using(user_id=clt.active_user());
create policy own_devices on clt.saved_devices for select to authenticated using(user_id=clt.active_user());
create policy own_privacy on clt.privacy_requests for select to authenticated using(user_id=clt.active_user());
create policy org_scope on clt.organizations for select to authenticated using(clt.member_of(id));
create policy org_membership_scope on clt.memberships for select to authenticated using(clt.member_of(organization_id));
create policy org_quote_scope on clt.business_quotes for select to authenticated using(clt.member_of(organization_id));
create policy org_quote_line_scope on clt.business_quote_items for select to authenticated using(exists(select 1 from clt.business_quotes q where q.id=quote_id));
create policy audit_staff on clt.audit_events for select to authenticated using(clt.has_permission('audit.read'));
grant select on clt.profiles,clt.carts,clt.cart_items,clt.orders,clt.order_items,clt.ownership,clt.returns,clt.support_cases,clt.saved_devices,clt.privacy_requests,clt.organizations,clt.memberships,clt.business_quotes,clt.business_quote_items,clt.audit_events to authenticated;
create view api.orders with(security_invoker=true) as select id,market,currency,items_minor,tax_minor,delivery_minor,total_minor,status,payment_status,fulfillment_status,created_at from clt.orders;
create view api.cart_items with(security_invoker=true) as select cart_id,variant_id,qty from clt.cart_items;
create view api.ownership with(security_invoker=true) as select id,variant_id,qty,warranty_issuer,warranty_terms,warranty_start,warranty_end from clt.ownership;
create view api.organizations with(security_invoker=true) as select id,name,status from clt.organizations;
grant select on api.orders,api.cart_items,api.ownership,api.organizations to authenticated;
create function clt.public_compatibility(v uuid,d uuid,f text) returns text language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from clt.variants x join clt.products p on p.id=x.product_id where x.id=v and x.enabled and p.status='published') then return 'unverified';end if;
 return clt.evaluate_compatibility(v,d,f);
end $$;
revoke all on function clt.public_compatibility(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function clt.public_compatibility(uuid,uuid,text) to authenticated,anon;
grant execute on function clt.ensure_profile(),clt.set_staff_role(uuid,text,boolean,text),clt.record_compatibility(uuid,uuid,text,text,text),clt.create_price(uuid,text,text,bigint,integer,timestamptz,timestamptz),clt.product_transition(uuid,text,text),clt.po_transition(uuid,text,text),clt.receive_goods(uuid,integer,text),clt.inspect_goods(uuid,boolean,text),clt.create_cart(text,uuid),clt.set_cart_item(uuid,uuid,integer),clt.checkout(uuid,uuid,text,text),clt.cancel_order(uuid),clt.request_refund(uuid,bigint,text,text),clt.approve_refund(uuid),clt.ship_item(uuid,integer,text),clt.request_return(uuid,integer,text),clt.receive_return(uuid),clt.inspect_return(uuid,boolean,text) to authenticated;
grant execute on function clt.apply_payment_event(text,uuid,text,bigint,text),clt.complete_refund(uuid,bigint,text),clt.expire_orders() to service_role;
-- Native Supabase Storage metadata, no client upload/update/delete policies.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
('product-media','product-media',true,5242880,array['image/jpeg','image/png','image/webp','image/avif']),
('product-drafts','product-drafts',false,5242880,array['image/jpeg','image/png','image/webp','image/avif']),
('customer-evidence','customer-evidence',false,10485760,array['image/jpeg','image/png','application/pdf']),
('supplier-documents','supplier-documents',false,10485760,array['application/pdf']),
('admin-documents','admin-documents',false,10485760,array['application/pdf']);
create policy cletran_customer_evidence_read on storage.objects for select to authenticated using(bucket_id='customer-evidence' and split_part(name,'/',1)=clt.active_user()::text);
commit;

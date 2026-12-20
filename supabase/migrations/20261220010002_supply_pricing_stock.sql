begin;
create extension if not exists btree_gist with schema extensions;
set local search_path=pg_catalog,public,extensions;
create table clt.prices (
 id uuid primary key default gen_random_uuid(),variant_id uuid not null references clt.variants,
 market text not null,channel text not null references clt.channels,currency text not null,
 amount_minor bigint not null check(amount_minor between 0 and 1000000000000),
 tax_bps integer not null default 0 check(tax_bps between 0 and 10000),
 valid_from timestamptz not null,valid_until timestamptz not null,approved_by uuid not null references clt.profiles,
 foreign key(market,currency) references clt.markets(code,currency),check(valid_until>valid_from),
 exclude using gist (variant_id with =,market with =,channel with =,tstzrange(valid_from,valid_until,'[)') with &&)
);
create trigger prices_immutable before update or delete on clt.prices for each row execute function clt.immutable();
create table clt.delivery_policies (
 id uuid primary key default gen_random_uuid(),market text not null, currency text not null, method text not null check(method in ('pickup','simulated_delivery')),
 amount_minor bigint not null check(amount_minor between 0 and 1000000000000), enabled boolean not null default false,
 foreign key(market,currency) references clt.markets(code,currency), unique(market,method)
);
create table clt.promotions (id uuid primary key default gen_random_uuid(),name text not null,market text not null references clt.markets,starts_at timestamptz not null,ends_at timestamptz not null,rule jsonb not null,status text not null default 'draft' check(status in ('draft','approved','archived')),check(ends_at>starts_at));
create function clt.create_price(v uuid,m text,c text,amount bigint,tax integer,start_ timestamptz,end_ timestamptz) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.require_permission('pricing.manage');p uuid; currency_ text;
begin
 select currency into strict currency_ from clt.markets where code=m;
 insert into clt.prices(variant_id,market,channel,currency,amount_minor,tax_bps,valid_from,valid_until,approved_by) values(v,m,c,currency_,amount,tax,start_,end_,a) returning id into p;
 perform clt.audit_act('price.create','price',p,p::text);return p;
end $$;
create function clt.product_transition(p uuid,target text,reason_ text) returns void language plpgsql security definer set search_path='' as $$
declare item clt.products%rowtype; a uuid;
begin
 select * into strict item from clt.products where id=p for update;
 if target='under_review' and item.status='draft' then a:=clt.require_permission('catalogue.manage');
 elsif target='approved' and item.status='under_review' then
  a:=clt.require_permission('catalogue.review');
  if not item.quality_verified then raise exception 'quality_evidence_required';end if;
 elsif target='published' and item.status='approved' then
  a:=clt.require_permission('catalogue.publish');
  if a=item.approved_by then raise exception 'separate_publisher_required';end if;
  if not exists(select 1 from clt.variants where product_id=p and enabled) or exists(
   select 1 from clt.variants v where v.product_id=p and v.enabled and (
     not exists(select 1 from clt.product_media m where m.variant_id=v.id and m.approved)
     or not exists(select 1 from clt.product_documents d where d.variant_id=v.id and d.verified_at is not null)
     or exists(select 1 from clt.required_specs r where r.category_id=item.category_id and not exists(select 1 from clt.spec_values s join clt.spec_definitions f on f.code=s.spec_code where s.variant_id=v.id and s.spec_code=r.spec_code and ((f.value_kind='text' and s.text_value is not null) or (f.value_kind='integer' and s.int_value is not null) or (f.value_kind='boolean' and s.bool_value is not null))))
     or not exists(select 1 from clt.prices pr where pr.variant_id=v.id and now()>=pr.valid_from and now()<pr.valid_until)
     or (v.compatibility_required and not exists(select 1 from clt.compatibility_evidence e where e.variant_id=v.id and e.conclusion in ('verified_compatible','limitations') and e.reviewed_at is not null and not exists(select 1 from clt.compatibility_evidence newer where newer.variant_id=e.variant_id and newer.device_id=e.device_id and newer.feature=e.feature and newer.revision>e.revision)))
   )) then raise exception 'publication_requirements_missing';end if;
 elsif target in ('suspended','archived') and item.status in ('published','suspended') then a:=clt.require_permission('catalogue.publish');
 else raise exception 'invalid_product_transition';end if;
 update clt.products set status=target,approved_by=case when target='approved' then a else approved_by end,published_at=case when target='published' then now() else published_at end where id=p;
 perform clt.audit_act('product.transition','product',p,gen_random_uuid()::text,reason_,jsonb_build_object('from',item.status,'to',target));
end $$;
create table clt.suppliers (id uuid primary key default gen_random_uuid(),name text not null,qualification text not null default 'pending' check(qualification in ('pending','qualified','suspended')), private_contact jsonb not null default '{}');
create table clt.supplier_manufacturers (supplier_id uuid references clt.suppliers,manufacturer_id uuid references clt.manufacturers,evidence_ref text not null,primary key(supplier_id,manufacturer_id));
create table clt.supplier_quotes (id uuid primary key default gen_random_uuid(),supplier_id uuid not null references clt.suppliers,variant_id uuid not null references clt.variants,supplier_sku text not null,currency text not null references clt.currencies,unit_minor bigint not null check(unit_minor>=0),minimum_qty int not null check(minimum_qty>0),valid_until timestamptz not null);
create table clt.warehouses (id uuid primary key default gen_random_uuid(),market text not null references clt.markets,name text not null,enabled boolean not null default false);
create table clt.warehouse_access (warehouse_id uuid references clt.warehouses,user_id uuid references clt.profiles,primary key(warehouse_id,user_id));
create function clt.require_warehouse(w uuid,p text) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.require_permission(p);
begin if not exists(select 1 from clt.warehouse_access where warehouse_id=w and user_id=a) then raise exception 'warehouse_scope_denied' using errcode='42501';end if;return a;end $$;
create table clt.purchase_orders (
 id uuid primary key default gen_random_uuid(),supplier_id uuid not null references clt.suppliers,warehouse_id uuid not null references clt.warehouses,currency text not null references clt.currencies,
 status text not null default 'draft' check(status in ('draft','submitted','approved','ordered','partially_received','received','closed','cancelled')),
 created_by uuid not null references clt.profiles,approved_by uuid references clt.profiles,created_at timestamptz not null default now()
);
create table clt.po_lines (
 id uuid primary key default gen_random_uuid(),po_id uuid not null references clt.purchase_orders,variant_id uuid not null references clt.variants,
 qty integer not null check(qty between 1 and 1000000),unit_minor bigint not null check(unit_minor between 0 and 1000000000000),
 received_qty integer not null default 0 check(received_qty>=0 and received_qty<=qty)
);
create index po_lines_po on clt.po_lines(po_id);
create table clt.receipts (
 id uuid primary key default gen_random_uuid(),po_line_id uuid not null references clt.po_lines,command_key text unique not null,
 qty integer not null check(qty>0),unit_minor bigint not null check(unit_minor>=0),received_by uuid not null references clt.profiles,
 disposition text not null default 'quarantine' check(disposition in ('quarantine','accepted','rejected')),received_at timestamptz not null default now()
);
create table clt.landed_costs (id uuid primary key default gen_random_uuid(),receipt_id uuid not null references clt.receipts,kind text not null check(kind in ('freight','customs','handling','inspection','other')),currency text not null references clt.currencies,amount_minor bigint not null check(amount_minor>=0),source_ref text not null);
create table clt.supplier_invoices (id uuid primary key default gen_random_uuid(),po_id uuid not null references clt.purchase_orders,reference text not null,amount_minor bigint not null check(amount_minor>=0),unique(po_id,reference));
create table clt.stock_balances (
 warehouse_id uuid references clt.warehouses,variant_id uuid references clt.variants,
 on_hand bigint not null default 0,reserved bigint not null default 0,quarantined bigint not null default 0,damaged bigint not null default 0,
 primary key(warehouse_id,variant_id),
 check(on_hand>=0 and reserved>=0 and quarantined>=0 and damaged>=0 and on_hand>=reserved+quarantined+damaged)
);
create table clt.stock_movements (
 id uuid primary key default gen_random_uuid(),warehouse_id uuid not null references clt.warehouses,variant_id uuid not null references clt.variants,
 command_key text unique not null,kind text not null check(kind in ('receipt','inspection','reserve','release','ship','return','adjustment')),
 delta_on_hand bigint not null,delta_reserved bigint not null,delta_quarantined bigint not null,delta_damaged bigint not null,
 source_id uuid not null,reason text not null,happened_at timestamptz not null default now(),
 check(delta_on_hand<>0 or delta_reserved<>0 or delta_quarantined<>0 or delta_damaged<>0)
);
create index movement_stock on clt.stock_movements(warehouse_id,variant_id,happened_at);
create trigger stock_append_only before update or delete on clt.stock_movements for each row execute function clt.immutable();
-- Private only, exact payload replay or reject. Row constraint + FOR UPDATE protects all quantities.
create function clt.move_stock(w uuid,v uuid,k text,kind_ text,oh bigint,r bigint,q bigint,d bigint,src uuid,reason_ text) returns uuid language plpgsql set search_path='' as $$
declare existing clt.stock_movements%rowtype; mid uuid;
begin
 if length(k) not between 1 and 200 or length(trim(reason_))=0 then raise exception 'invalid_movement_key_or_reason';end if;
 perform pg_advisory_xact_lock(hashtextextended('stock:'||k,0));
 select * into existing from clt.stock_movements where command_key=k;
 if found then
  if row(existing.warehouse_id,existing.variant_id,existing.kind,existing.delta_on_hand,existing.delta_reserved,existing.delta_quarantined,existing.delta_damaged,existing.source_id,existing.reason) is distinct from row(w,v,kind_,oh,r,q,d,src,reason_) then raise exception 'movement_key_conflict';end if;
  return existing.id;
 end if;
 insert into clt.stock_balances(warehouse_id,variant_id) values(w,v) on conflict do nothing;
 perform 1 from clt.stock_balances where warehouse_id=w and variant_id=v for update;
 update clt.stock_balances set on_hand=on_hand+oh,reserved=reserved+r,quarantined=quarantined+q,damaged=damaged+d where warehouse_id=w and variant_id=v;
 insert into clt.stock_movements(warehouse_id,variant_id,command_key,kind,delta_on_hand,delta_reserved,delta_quarantined,delta_damaged,source_id,reason)
 values(w,v,k,kind_,oh,r,q,d,src,reason_) returning id into mid;
 return mid;
end $$;
create function clt.po_transition(p uuid,target text,reason_ text) returns void language plpgsql security definer set search_path='' as $$
declare o clt.purchase_orders%rowtype; a uuid;
begin
 select * into strict o from clt.purchase_orders where id=p for update;
 if target='submitted' and o.status='draft' then a:=clt.require_permission('procurement.create');if not exists(select 1 from clt.po_lines where po_id=p) then raise exception 'empty_po';end if;
 elsif target='approved' and o.status='submitted' then a:=clt.require_permission('procurement.approve');if a=o.created_by then raise exception 'self_approval_denied';end if;
 elsif target='ordered' and o.status='approved' then a:=clt.require_permission('procurement.create');
 elsif target='closed' and o.status='received' then a:=clt.require_permission('procurement.approve');
 elsif target='cancelled' and o.status in ('draft','submitted','approved','ordered') then a:=clt.require_permission('procurement.approve');
 else raise exception 'invalid_po_transition';end if;
 if target in ('approved','ordered') and not exists(select 1 from clt.suppliers where id=o.supplier_id and qualification='qualified') then raise exception 'supplier_not_qualified';end if;
 update clt.purchase_orders set status=target,approved_by=case when target='approved' then a else approved_by end where id=p;
 perform clt.audit_act('procurement.transition','po',p,gen_random_uuid()::text,reason_,jsonb_build_object('to',target));
end $$;
create function clt.receive_goods(line_ uuid,qty_ integer,k text) returns uuid language plpgsql security definer set search_path='' as $$
declare l clt.po_lines%rowtype; o clt.purchase_orders%rowtype; a uuid; receipt_ uuid; existing clt.receipts%rowtype;
begin
 if qty_<=0 then raise exception 'invalid_receipt_quantity';end if;
 select * into strict l from clt.po_lines where id=line_;
 select * into strict o from clt.purchase_orders where id=l.po_id for update;
 a:=clt.require_warehouse(o.warehouse_id,'inventory.receive');
 perform pg_advisory_xact_lock(hashtextextended('receipt:'||k,0));
 select * into existing from clt.receipts where command_key=k;
 if found then if existing.po_line_id<>line_ or existing.qty<>qty_ then raise exception 'receipt_key_conflict';end if;return existing.id;end if;
 select * into strict l from clt.po_lines where id=line_ for update;
 if o.status not in ('ordered','partially_received') or l.received_qty+qty_>l.qty then raise exception 'receipt_not_eligible';end if;
 insert into clt.receipts(po_line_id,command_key,qty,unit_minor,received_by) values(line_,k,qty_,l.unit_minor,a) returning id into receipt_;
 perform clt.move_stock(o.warehouse_id,l.variant_id,'receipt:'||k,'receipt',qty_,0,qty_,0,receipt_,'received into quarantine');
 update clt.po_lines set received_qty=received_qty+qty_ where id=line_;
 update clt.purchase_orders set status=case when exists(select 1 from clt.po_lines where po_id=o.id and received_qty<qty) then 'partially_received' else 'received' end where id=o.id;
 perform clt.audit_act('goods.receive','receipt',receipt_,k);return receipt_;
end $$;
create function clt.inspect_goods(receipt_ uuid,accepted boolean,reason_ text) returns void language plpgsql security definer set search_path='' as $$
declare rr clt.receipts%rowtype; l clt.po_lines%rowtype;o clt.purchase_orders%rowtype;a uuid;
begin
 select * into strict rr from clt.receipts where id=receipt_ for update;
 select * into strict l from clt.po_lines where id=rr.po_line_id;select * into strict o from clt.purchase_orders where id=l.po_id;
 a:=clt.require_warehouse(o.warehouse_id,'inventory.inspect');
 if a=rr.received_by then raise exception 'separate_inspector_required';end if;
 if accepted is null or rr.disposition<>'quarantine' then raise exception 'already_inspected';end if;
 perform clt.move_stock(o.warehouse_id,l.variant_id,'inspect:'||receipt_,'inspection',0,0,-rr.qty,case when accepted then 0 else rr.qty end,receipt_,reason_);
 update clt.receipts set disposition=case when accepted then 'accepted' else 'rejected' end where id=receipt_;
 perform clt.audit_act('goods.inspect','receipt',receipt_,receipt_::text,reason_);
end $$;
-- Explicit object-level closure; per-schema defaults cannot revoke global PUBLIC EXECUTE.
revoke all on all functions in schema clt,api from public,anon,authenticated,service_role;
commit;

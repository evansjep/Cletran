begin;
create table clt.carts (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references clt.profiles,organization_id uuid references clt.organizations,market text not null references clt.markets,status text not null default 'open' check(status in ('open','ordered','expired')),created_at timestamptz not null default now()
);
create table clt.cart_items (cart_id uuid references clt.carts,variant_id uuid references clt.variants,qty integer not null check(qty between 1 and 100),primary key(cart_id,variant_id));
create table clt.orders (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references clt.profiles,organization_id uuid references clt.organizations,cart_id uuid not null unique references clt.carts,request_key text not null check(length(request_key) between 1 and 100),
 warehouse_id uuid not null references clt.warehouses,market text not null,currency text not null,method text not null,address_snapshot jsonb not null default '{}',
 items_minor bigint not null check(items_minor>=0),tax_minor bigint not null check(tax_minor between 0 and items_minor),delivery_minor bigint not null check(delivery_minor>=0),
 total_minor bigint not null check(total_minor=items_minor+delivery_minor and total_minor>0),
 status text not null default 'pending_payment' check(status in ('pending_payment','confirmed','partially_fulfilled','fulfilled','cancelled')),
 payment_status text not null default 'pending' check(payment_status in ('pending','captured','failed','expired','captured_exception')),
 fulfillment_status text not null default 'unfulfilled' check(fulfillment_status in ('unfulfilled','partial','fulfilled')),
 expires_at timestamptz not null,created_at timestamptz not null default now(),
 unique(user_id,request_key),foreign key(market,currency) references clt.markets(code,currency)
);
create index orders_user on clt.orders(user_id,created_at desc);
create index orders_org on clt.orders(organization_id,created_at desc);
create index due_orders on clt.orders(expires_at) where status='pending_payment';
create table clt.order_items (
 id uuid primary key default gen_random_uuid(),order_id uuid not null references clt.orders,variant_id uuid not null references clt.variants,
 price_id uuid not null references clt.prices,sku_snapshot text not null,name_snapshot text not null,warranty_policy_id uuid not null references clt.warranty_policies,
 unit_minor bigint not null check(unit_minor>=0),qty integer not null check(qty between 1 and 100),tax_minor bigint not null check(tax_minor between 0 and unit_minor*qty),unique(order_id,variant_id)
);
create trigger items_immutable before update or delete on clt.order_items for each row execute function clt.immutable();
create function clt.protect_order_snapshot() returns trigger language plpgsql set search_path='' as $$
begin
 if (to_jsonb(new)-array['status','payment_status','fulfillment_status']) is distinct from (to_jsonb(old)-array['status','payment_status','fulfillment_status']) then raise exception 'immutable_order_snapshot';end if;return new;
end $$;
create trigger protect_order before update on clt.orders for each row execute function clt.protect_order_snapshot();
create trigger no_delete_order before delete on clt.orders for each row execute function clt.immutable();
create table clt.reservations (
 order_item_id uuid primary key references clt.order_items,qty integer not null check(qty>0),remaining integer not null check(remaining between 0 and qty),
 status text not null check(status in ('held','committed','released','consumed')),check((status in ('released','consumed') and remaining=0) or (status in ('held','committed') and remaining>0))
);
create table clt.payment_attempts (
 id uuid primary key default gen_random_uuid(),order_id uuid not null unique references clt.orders,provider text not null default 'simulated' check(provider='simulated'),reference uuid not null unique default gen_random_uuid(),
 amount_minor bigint not null check(amount_minor>0),currency text not null references clt.currencies,status text not null default 'pending' check(status in ('pending','succeeded','failed','expired','captured_exception')),created_at timestamptz not null default now()
);
create table clt.payment_events (
 event_key text primary key check(length(event_key) between 1 and 120),reference uuid not null,outcome text not null check(outcome in ('success','failure','pending')),
 amount_minor bigint not null check(amount_minor>0),currency text not null references clt.currencies,result text not null check(result in ('applied','ignored','exception')),received_at timestamptz not null default now()
);
create trigger pay_events_immutable before update or delete on clt.payment_events for each row execute function clt.immutable();
-- Each posting is one balanced debit-credit pair. Capture is a liability, not recognized revenue.
create table clt.postings (
 id uuid primary key default gen_random_uuid(),source_key text unique not null,order_id uuid not null references clt.orders,currency text not null references clt.currencies,
 debit text not null check(debit in ('processor_clearing','customer_liability','cash','processing_fee')),credit text not null check(credit in ('processor_clearing','customer_liability','cash','processing_fee')),
 amount_minor bigint not null check(amount_minor>0),created_at timestamptz not null default now(),check(debit<>credit)
);
create trigger postings_immutable before update or delete on clt.postings for each row execute function clt.immutable();
create table clt.settlement_exceptions (id uuid primary key default gen_random_uuid(),provider_ref text not null unique,reason text not null,currency text references clt.currencies,expected_minor bigint,observed_minor bigint,resolved_at timestamptz);
create function clt.create_cart(m text,o uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.actor();c uuid;
begin
 if o is not null then raise exception 'business_checkout_not_activated';end if;
 if not exists(select 1 from clt.markets where code=m and enabled) then raise exception 'market_disabled';end if;
 insert into clt.carts(user_id,organization_id,market) values(a,o,m) returning id into c;return c;
end $$;
create function clt.set_cart_item(c uuid,v uuid,q integer) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.actor();
begin
 perform 1 from clt.carts where id=c and user_id=a and status='open' for update;
 if not found then raise exception 'cart_not_available' using errcode='42501';end if;
 if q=0 then delete from clt.cart_items where cart_id=c and variant_id=v;
 else
 if not exists(select 1 from clt.variants x join clt.products p on p.id=x.product_id where x.id=v and x.enabled and p.status='published') then raise exception 'variant_unavailable';end if;
 insert into clt.cart_items values(c,v,q) on conflict(cart_id,variant_id) do update set qty=excluded.qty;
 end if;
end $$;
-- No browser price input. Limit 100 lines; all stock row locks acquired by variant id.
create function clt.checkout(c uuid,w uuid,method_ text,k text) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.actor(); ca clt.carts%rowtype; old clt.orders%rowtype; dl clt.delivery_policies%rowtype; line record; oid uuid; li uuid; subtotal bigint:=0; tax bigint:=0; n integer:=0; seen integer; price_rows jsonb:='[]';
begin
 if k is null or length(k) not between 1 and 100 then raise exception 'invalid_checkout_key';end if;
 perform pg_advisory_xact_lock(hashtextextended(a::text||':checkout:'||k,0));
 select * into old from clt.orders where user_id=a and request_key=k;
 if found then
  if row(old.cart_id,old.warehouse_id,old.method) is distinct from row(c,w,method_) then raise exception 'checkout_key_conflict';end if;return old.id;
 end if;
 select * into ca from clt.carts where id=c and user_id=a and status='open' for update;
 if not found then raise exception 'cart_not_available' using errcode='42501';end if;
 if ca.organization_id is not null then raise exception 'business_checkout_not_activated';end if;
 if not exists(select 1 from clt.markets where code=ca.market and enabled) or not exists(select 1 from clt.channels where code='retail' and enabled) or not exists(select 1 from clt.warehouses where id=w and market=ca.market and enabled) then raise exception 'market_channel_warehouse_disabled';end if;
 select * into strict dl from clt.delivery_policies where market=ca.market and method=method_ and enabled;
 select count(*) into seen from clt.cart_items where cart_id=c;
 if seen not between 1 and 100 then raise exception 'invalid_cart_size';end if;
 for line in select ci.qty,v.id vid,v.sku,v.warranty_policy_id,p.name,pr.id pid,pr.amount_minor,pr.tax_bps
 from clt.cart_items ci join clt.variants v on v.id=ci.variant_id join clt.products p on p.id=v.product_id
 join clt.sales_availability av on av.variant_id=v.id and av.market=ca.market and av.channel='retail' and av.enabled
 join clt.prices pr on pr.variant_id=v.id and pr.market=ca.market and pr.channel='retail' and now()>=pr.valid_from and now()<pr.valid_until
 where ci.cart_id=c and v.enabled and p.status='published' order by v.id for share of v,p,av
 loop
  n:=n+1;subtotal:=subtotal+line.qty*line.amount_minor;
  tax:=tax+round(line.qty*line.amount_minor::numeric*line.tax_bps/(10000+line.tax_bps))::bigint;
  price_rows:=price_rows||jsonb_build_array(to_jsonb(line));
 end loop;
 if n<>seen then raise exception 'cart_contains_unavailable_item';end if;
 insert into clt.orders(user_id,cart_id,request_key,warehouse_id,market,currency,method,items_minor,tax_minor,delivery_minor,total_minor,expires_at) values(a,c,k,w,ca.market,dl.currency,method_,subtotal,tax,dl.amount_minor,subtotal+dl.amount_minor,now()+interval '15 minutes') returning id into oid;
 for line in select * from jsonb_to_recordset(price_rows) as x(qty int,vid uuid,sku text,warranty_policy_id uuid,name text,pid uuid,amount_minor bigint,tax_bps int)
 loop
  insert into clt.order_items(order_id,variant_id,price_id,sku_snapshot,name_snapshot,warranty_policy_id,unit_minor,qty,tax_minor)
  values(oid,line.vid,line.pid,line.sku,line.name,line.warranty_policy_id,line.amount_minor,line.qty,round(line.qty*line.amount_minor::numeric*line.tax_bps/(10000+line.tax_bps))::bigint) returning id into li;
  perform clt.move_stock(w,line.vid,'reserve:'||li,'reserve',0,line.qty,0,0,li,'checkout');
  insert into clt.reservations values(li,line.qty,line.qty,'held');
 end loop;
 insert into clt.payment_attempts(order_id,amount_minor,currency) values(oid,subtotal+dl.amount_minor,dl.currency);
 update clt.carts set status='ordered' where id=c;
 insert into clt.outbox(event_type,aggregate_id,dedupe_key) values('order.pending',oid,'order.pending:'||oid);
 perform clt.audit_act('checkout.create','order',oid,k);return oid;
end $$;
-- Called only under order row lock.
create function clt.release_order(oid uuid,cause text) returns void language plpgsql set search_path='' as $$
declare o clt.orders%rowtype;r record;
begin
 select * into strict o from clt.orders where id=oid for update;
 if o.status<>'pending_payment' then raise exception 'invalid_release';end if;
 for r in select i.id,i.variant_id,z.remaining from clt.order_items i join clt.reservations z on z.order_item_id=i.id where i.order_id=oid and z.status='held' order by i.variant_id for update of z
 loop
 perform clt.move_stock(o.warehouse_id,r.variant_id,'release:'||r.id,'release',0,-r.remaining,0,0,r.id,cause);
 update clt.reservations set status='released',remaining=0 where order_item_id=r.id;
 end loop;
 update clt.orders set status='cancelled',payment_status=case when cause='failure' then 'failed' else 'expired' end where id=oid;
 update clt.payment_attempts set status=case when cause='failure' then 'failed' else 'expired' end where order_id=oid;
end $$;
create function clt.cancel_order(oid uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from clt.orders where id=oid and user_id=clt.actor() and status='pending_payment' for update;
 if not found then raise exception 'order_not_cancellable' using errcode='42501';end if;
 perform clt.release_order(oid,'customer_cancel');perform clt.audit_act('order.cancel','order',oid,oid::text);
end $$;
create function clt.expire_orders() returns integer language plpgsql security definer set search_path='' as $$
declare o record;n int:=0;
begin
 for o in select id from clt.orders where status='pending_payment' and expires_at<=now() order by expires_at,id limit 100 for update skip locked loop
 perform clt.release_order(o.id,'expiry');perform clt.audit_act('order.expire','order',o.id,o.id::text,'expired','{}','system');n:=n+1;end loop;return n;
end $$;
create function clt.apply_payment_event(k text,ref uuid,outcome_ text,amount bigint,currency_ text) returns text language plpgsql security definer set search_path='' as $$
declare existing clt.payment_events%rowtype; pa clt.payment_attempts%rowtype;o clt.orders%rowtype;result_ text:='ignored';
begin
 if k is null or length(k) not between 1 and 120 or outcome_ is null or outcome_ not in ('success','failure','pending') or amount is null or amount<=0 then raise exception 'invalid_event';end if;
 perform pg_advisory_xact_lock(hashtextextended('pay:'||k,0));
 select * into existing from clt.payment_events where event_key=k;
 if found then
 if row(existing.reference,existing.outcome,existing.amount_minor,existing.currency) is distinct from row(ref,outcome_,amount,currency_) then raise exception 'event_key_conflict';end if;return existing.result;
 end if;
 select * into strict pa from clt.payment_attempts where reference=ref;
 select * into strict o from clt.orders where id=pa.order_id for update;
 select * into strict pa from clt.payment_attempts where reference=ref for update;
 if row(pa.amount_minor,pa.currency) is distinct from row(amount,currency_) then
 result_:='exception';
 insert into clt.settlement_exceptions(provider_ref,reason,currency,expected_minor,observed_minor) values('payment:'||k,'amount_or_currency_mismatch',currency_,pa.amount_minor,amount);
 elsif outcome_='success' and pa.status not in ('succeeded','captured_exception') then
  if o.status='pending_payment' and o.expires_at>now() then
   update clt.reservations z set status='committed' from clt.order_items i where i.order_id=o.id and z.order_item_id=i.id and z.status='held';
   update clt.orders set status='confirmed',payment_status='captured' where id=o.id;
   update clt.payment_attempts set status='succeeded' where id=pa.id;result_:='applied';
  else
   if o.status='pending_payment' then perform clt.release_order(o.id,'expiry');end if;
   update clt.orders set payment_status='captured_exception' where id=o.id;
   update clt.payment_attempts set status='captured_exception' where id=pa.id;result_:='exception';
   insert into clt.settlement_exceptions(provider_ref,reason,currency,expected_minor,observed_minor) values('late:'||ref,'late_capture_manual_remediation',currency_,amount,amount);
  end if;
  insert into clt.postings(source_key,order_id,currency,debit,credit,amount_minor) values('capture:'||ref,o.id,currency_,'processor_clearing','customer_liability',amount);
 elsif outcome_='failure' and o.status='pending_payment' then perform clt.release_order(o.id,'failure');result_:='applied';
 end if;
 insert into clt.payment_events values(k,ref,outcome_,amount,currency_,result_,now());
 perform clt.audit_act('payment.event','order',o.id,k,result_,'{}','integration');return result_;
end $$;
create table clt.refunds (
 id uuid primary key default gen_random_uuid(),order_id uuid not null references clt.orders,request_key text not null unique,amount_minor bigint not null check(amount_minor>0),reason text not null check(length(trim(reason))>0),
 requested_by uuid not null references clt.profiles,approved_by uuid references clt.profiles,status text not null default 'requested' check(status in ('requested','approved','succeeded','needs_review')),check(approved_by is null or approved_by<>requested_by)
);
create index refund_order on clt.refunds(order_id);
create function clt.request_refund(oid uuid,amount bigint,k text,reason_ text) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.require_permission('refunds.request');o clt.orders%rowtype;r clt.refunds%rowtype;rid uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended('refund:'||k,0));
 select * into r from clt.refunds where request_key=k;
 if found then if row(r.order_id,r.amount_minor,r.reason,r.requested_by) is distinct from row(oid,amount,reason_,a) then raise exception 'refund_key_conflict';end if;return r.id;end if;
 select * into strict o from clt.orders where id=oid for update;
 if o.payment_status not in ('captured','captured_exception') or amount<=0 or amount+coalesce((select sum(amount_minor) from clt.refunds where order_id=oid),0)>o.total_minor then raise exception 'refund_limit';end if;
 insert into clt.refunds(order_id,amount_minor,request_key,reason,requested_by) values(oid,amount,k,reason_,a) returning id into rid;
 perform clt.audit_act('refund.request','refund',rid,k,reason_);return rid;
end $$;
create function clt.approve_refund(rid uuid) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.require_permission('refunds.approve');
begin
 update clt.refunds set status='approved',approved_by=a where id=rid and status='requested' and requested_by<>a;
 if not found then raise exception 'invalid_refund_approval' using errcode='42501';end if;
 perform clt.audit_act('refund.approve','refund',rid,rid::text);
end $$;
create function clt.complete_refund(rid uuid,amount bigint,currency_ text) returns void language plpgsql security definer set search_path='' as $$
declare r clt.refunds%rowtype;o clt.orders%rowtype;
begin
 select * into strict r from clt.refunds where id=rid;
 select * into strict o from clt.orders where id=r.order_id for update;
 select * into strict r from clt.refunds where id=rid for update;
 if row(r.amount_minor,o.currency) is distinct from row(amount,currency_) then raise exception 'refund_amount_mismatch';end if;
 if r.status='succeeded' then return;end if;
 if r.status<>'approved' then raise exception 'refund_not_approved';end if;
 insert into clt.postings(source_key,order_id,currency,debit,credit,amount_minor) values('refund:'||rid,o.id,o.currency,'customer_liability','processor_clearing',amount);
 update clt.refunds set status='succeeded' where id=rid;
 perform clt.audit_act('refund.complete','refund',rid,rid::text,'','{}','integration');
end $$;
-- Explicit object-level closure; per-schema defaults cannot revoke global PUBLIC EXECUTE.
revoke all on all functions in schema clt,api from public,anon,authenticated,service_role;
commit;

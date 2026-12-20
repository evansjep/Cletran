begin;
-- Replay receipts contain only a digest and bounded outcome, never descriptions
-- or provider credentials. Each command is actor-scoped and keyed by a UUID.
create table clt.operation_receipts (
 actor_id uuid not null references clt.profiles,
 request_key uuid not null,
 operation text not null,
 payload_hash bytea not null check(octet_length(payload_hash)=32),
 outcome jsonb not null,
 created_at timestamptz not null default now(),
 primary key(actor_id,request_key)
);
alter table clt.operation_receipts enable row level security;
revoke all on clt.operation_receipts from public,anon,authenticated,service_role;
create trigger operation_receipts_immutable before update or delete on clt.operation_receipts for each row execute function clt.immutable();
create trigger cletran_activation_guard before insert or update or delete or truncate on clt.operation_receipts for each statement execute function clt.enforce_write_activation();

-- Single constrained router: validate every input and current authorization,
-- including on retries. Existing domain commands remain transaction authority.
create function clt.execute_controlled_operation(operation_ text,request_key_ uuid,payload_ jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.require_live_session(); old clt.operation_receipts%rowtype;
 fingerprint bytea; outcome_ jsonb; target_ text; subject_ uuid; reason_ text; w uuid; quantity_ integer; decision_ boolean; expected_keys text[];
begin
 perform clt.actor();
 if request_key_ is null or jsonb_typeof(payload_) is distinct from 'object' or octet_length(payload_::text)>12000 then raise exception 'invalid_command';end if;
 -- Exact fields prevent ignored, ambiguous or accidentally logged inputs.
 case operation_
 when 'care.open' then expected_keys:=array['kind','ownership','reason'];
 when 'return.request' then expected_keys:=array['item','qty','reason'];
 when 'catalogue.transition' then expected_keys:=array['product','target','reason'];
 when 'inventory.receive' then expected_keys:=array['line','qty'];
 when 'inventory.inspect' then expected_keys:=array['receipt','accepted','reason'];
 when 'procurement.transition' then expected_keys:=array['po','target','reason'];
 when 'finance.settlement' then expected_keys:=array['order','reference','currency','gross','fee','net'];
 else raise exception 'invalid_operation';end case;
 if not payload_ ?& expected_keys or (select count(*) from jsonb_object_keys(payload_))<>cardinality(expected_keys) then raise exception 'invalid_fields';end if;
 reason_:=payload_->>'reason';
 if 'reason'=any(expected_keys) and (jsonb_typeof(payload_->'reason') is distinct from 'string' or length(trim(reason_)) not between 1 and 1000) then raise exception 'invalid_reason';end if;
 if 'qty'=any(expected_keys) then
  if jsonb_typeof(payload_->'qty') is distinct from 'number' or (payload_->>'qty') !~ '^[0-9]{1,6}$' then raise exception 'invalid_quantity';end if;
  quantity_:=(payload_->>'qty')::integer;
  if quantity_ not between 1 and 100000 then raise exception 'invalid_quantity';end if;
 end if;
 -- Check live ownership/permission and warehouse before looking at replay data.
 case operation_
 when 'care.open' then
  target_:=payload_->>'kind';subject_:=(payload_->>'ownership')::uuid;
  if target_ is null or target_ not in ('warranty','technical','complaint') or (target_='warranty' and subject_ is null) then raise exception 'invalid_case';end if;
  if subject_ is not null and not exists(select 1 from clt.ownership where id=subject_ and user_id=a) then raise exception 'ownership_denied' using errcode='42501';end if;
 when 'return.request' then
  subject_:=(payload_->>'item')::uuid;
  if not exists(select 1 from clt.order_items i join clt.orders o on o.id=i.order_id where i.id=subject_ and o.user_id=a) then raise exception 'ownership_denied' using errcode='42501';end if;
 when 'catalogue.transition' then
  subject_:=(payload_->>'product')::uuid;target_:=payload_->>'target';
  if target_='under_review' then perform clt.require_permission('catalogue.manage');
  elsif target_='approved' then perform clt.require_permission('catalogue.review');
  else raise exception 'publication_not_enabled';end if;
 when 'inventory.receive' then
  subject_:=(payload_->>'line')::uuid;
  select o.warehouse_id into w from clt.po_lines l join clt.purchase_orders o on o.id=l.po_id where l.id=subject_;
  perform clt.require_warehouse(w,'inventory.receive');
 when 'inventory.inspect' then
  subject_:=(payload_->>'receipt')::uuid;
  if jsonb_typeof(payload_->'accepted') is distinct from 'boolean' then raise exception 'invalid_disposition';end if;
  decision_:=(payload_->>'accepted')::boolean;
  select o.warehouse_id into w from clt.receipts r join clt.po_lines l on l.id=r.po_line_id join clt.purchase_orders o on o.id=l.po_id where r.id=subject_;
  perform clt.require_warehouse(w,'inventory.inspect');
 when 'procurement.transition' then
  subject_:=(payload_->>'po')::uuid;target_:=payload_->>'target';
  if target_ in ('submitted','ordered') then perform clt.require_permission('procurement.create');
  elsif target_ in ('approved','closed','cancelled') then perform clt.require_permission('procurement.approve');
  else raise exception 'invalid_procurement_target';end if;
  -- Procurement transition must also be scoped to an assigned warehouse.
  select warehouse_id into w from clt.purchase_orders where id=subject_;
  if target_ in ('submitted','ordered') then perform clt.require_warehouse(w,'procurement.create');
  else perform clt.require_warehouse(w,'procurement.approve');end if;
 when 'finance.settlement' then
  perform clt.require_permission('finance.reconcile');
  subject_:=(payload_->>'order')::uuid;
  if payload_->>'currency' is distinct from 'NGN' or coalesce(payload_->>'reference','') !~ '^synthetic-[A-Za-z0-9_-]{1,80}$'
   or coalesce(payload_->>'gross','') !~ '^[0-9]{1,12}$' or coalesce(payload_->>'fee','') !~ '^[0-9]{1,12}$' or coalesce(payload_->>'net','') !~ '^[0-9]{1,12}$' then raise exception 'invalid_simulated_settlement';end if;
 end case;
 fingerprint:=sha256(convert_to(payload_::text,'UTF8'));
 perform pg_advisory_xact_lock(hashtextextended(a::text||':controlled:'||request_key_::text,0));
 select * into old from clt.operation_receipts where actor_id=a and request_key=request_key_;
 if found then
  if row(old.operation,old.payload_hash) is distinct from row(operation_,fingerprint) then raise exception 'command_key_conflict';end if;
  return old.outcome;
 end if;
 case operation_
 when 'care.open' then outcome_:=jsonb_build_object('id',clt.open_support_case(target_,subject_,reason_));
 when 'return.request' then outcome_:=jsonb_build_object('id',clt.request_return(subject_,quantity_,reason_));
 when 'catalogue.transition' then perform clt.product_transition(subject_,target_,reason_);outcome_:=jsonb_build_object('status',target_);
 when 'inventory.receive' then outcome_:=jsonb_build_object('id',clt.receive_goods(subject_,quantity_,'controlled:'||a::text||':'||request_key_::text));
 when 'inventory.inspect' then perform clt.inspect_goods(subject_,decision_,reason_);outcome_:=jsonb_build_object('status',case when decision_ then 'accepted' else 'rejected' end);
 when 'procurement.transition' then perform clt.po_transition(subject_,target_,reason_);outcome_:=jsonb_build_object('status',target_);
 when 'finance.settlement' then outcome_:=jsonb_build_object('status',clt.record_simulated_settlement(subject_,payload_->>'reference',payload_->>'currency',(payload_->>'gross')::bigint,(payload_->>'fee')::bigint,(payload_->>'net')::bigint));
 end case;
 insert into clt.operation_receipts(actor_id,request_key,operation,payload_hash,outcome) values(a,request_key_,operation_,fingerprint,outcome_);
 return outcome_;
end $$;
revoke all on function clt.execute_controlled_operation(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function clt.execute_controlled_operation(text,uuid,jsonb) to authenticated;
create function api.submit_operation(operation text,request_key uuid,payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select clt.execute_controlled_operation(operation,request_key,payload)
$$;
revoke all on function api.submit_operation(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function api.submit_operation(text,uuid,jsonb) to authenticated;

-- Bounded operational queues, no supplier contacts, item costs, customer PII
-- or raw provider references. Finance sees monetary snapshots only.
create function clt.staff_supply_queue() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a uuid:=clt.actor();result jsonb;
begin
 if not (clt.has_permission('procurement.create') or clt.has_permission('procurement.approve') or clt.has_permission('inventory.receive') or clt.has_permission('inventory.inspect')) then raise exception 'supply_queue_denied' using errcode='42501';end if;
 select jsonb_build_object(
 'orders',coalesce((select jsonb_agg(to_jsonb(x)) from (select o.id,o.status,w.name warehouse from clt.purchase_orders o join clt.warehouse_access wa on wa.warehouse_id=o.warehouse_id and wa.user_id=a join clt.warehouses w on w.id=o.warehouse_id order by o.created_at desc,o.id limit 31)x),'[]'::jsonb),
 'lines',coalesce((select jsonb_agg(to_jsonb(x)) from (select l.id,l.po_id,v.sku,l.qty,l.received_qty from clt.po_lines l join clt.purchase_orders o on o.id=l.po_id join clt.warehouse_access wa on wa.warehouse_id=o.warehouse_id and wa.user_id=a join clt.variants v on v.id=l.variant_id where o.status in ('ordered','partially_received') and l.received_qty<l.qty order by l.id limit 31)x),'[]'::jsonb),
 'receipts',coalesce((select jsonb_agg(to_jsonb(x)) from (select r.id,r.qty,r.disposition,v.sku from clt.receipts r join clt.po_lines l on l.id=r.po_line_id join clt.purchase_orders o on o.id=l.po_id join clt.warehouse_access wa on wa.warehouse_id=o.warehouse_id and wa.user_id=a join clt.variants v on v.id=l.variant_id where r.disposition='quarantine' order by r.received_at,r.id limit 31)x),'[]'::jsonb)
 ) into result;return result;
end $$;
create function clt.staff_finance_queue() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 perform clt.require_permission('finance.reconcile');
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (
 select o.id,o.currency,o.total_minor::text,
 (o.total_minor-coalesce((select sum(r.amount_minor) from clt.refunds r where r.order_id=o.id and r.status='succeeded'),0))::text expected_minor
 from clt.orders o where o.payment_status in ('captured','captured_exception') and not exists(select 1 from clt.settlements s where s.order_id=o.id) order by o.created_at desc,o.id limit 31
 ) x;return result;
end $$;
revoke all on function clt.staff_supply_queue(),clt.staff_finance_queue() from public,anon,authenticated,service_role;
grant execute on function clt.staff_supply_queue(),clt.staff_finance_queue() to authenticated;
create function api.staff_supply_queue() returns jsonb language sql stable security invoker set search_path='' as $$ select clt.staff_supply_queue() $$;
create function api.staff_finance_queue() returns jsonb language sql stable security invoker set search_path='' as $$ select clt.staff_finance_queue() $$;
revoke all on function api.staff_supply_queue(),api.staff_finance_queue() from public,anon,authenticated,service_role;
grant execute on function api.staff_supply_queue(),api.staff_finance_queue() to authenticated;
create function clt.staff_capabilities() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('catalogue_submit',clt.has_permission('catalogue.manage'),'catalogue_review',clt.has_permission('catalogue.review'),
 'procurement_create',clt.has_permission('procurement.create'),'procurement_approve',clt.has_permission('procurement.approve'),
 'inventory_receive',clt.has_permission('inventory.receive'),'inventory_inspect',clt.has_permission('inventory.inspect'),'finance_reconcile',clt.has_permission('finance.reconcile'))
$$;
revoke all on function clt.staff_capabilities() from public,anon,authenticated,service_role;
grant execute on function clt.staff_capabilities() to authenticated;
create function api.staff_capabilities() returns jsonb language sql stable security invoker set search_path='' as $$ select clt.staff_capabilities() $$;
revoke all on function api.staff_capabilities() from public,anon,authenticated,service_role;
grant execute on function api.staff_capabilities() to authenticated;
commit;

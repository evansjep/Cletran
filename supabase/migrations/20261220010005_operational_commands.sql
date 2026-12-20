begin;
-- Additional operations: one restricted authority; no customer-facing activation.
create function clt.create_purchase_order(s uuid,w uuid,c text,lines jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.require_permission('procurement.create');oid uuid;l record;
begin
 if jsonb_typeof(lines) is distinct from 'array' or jsonb_array_length(lines) not between 1 and 100 then raise exception 'invalid_po_lines';end if;
 if not exists(select 1 from clt.suppliers where id=s and qualification='qualified') then raise exception 'supplier_not_qualified';end if;
 if not exists(select 1 from clt.warehouses where id=w) then raise exception 'unknown_warehouse';end if;
 insert into clt.purchase_orders(supplier_id,warehouse_id,currency,created_by) values(s,w,c,a) returning id into oid;
 for l in select * from jsonb_to_recordset(lines) as x(variant_id uuid,qty integer,unit_minor bigint) loop
  insert into clt.po_lines(po_id,variant_id,qty,unit_minor) values(oid,l.variant_id,l.qty,l.unit_minor);
 end loop;
 perform clt.audit_act('procurement.draft','po',oid,oid::text);return oid;
end $$;
-- A simulated single-order settlement: real providers use batch reconciliation in a later mandate.
create table clt.settlements (
 id uuid primary key default gen_random_uuid(),order_id uuid not null unique references clt.orders,
 provider_ref text unique not null check(length(provider_ref) between 1 and 120),currency text not null references clt.currencies,
 gross_minor bigint not null check(gross_minor>0),fee_minor bigint not null check(fee_minor>=0),net_minor bigint not null check(net_minor>=0),
 recorded_by uuid not null references clt.profiles,recorded_at timestamptz not null default now(),check(gross_minor=fee_minor+net_minor)
);
alter table clt.settlements enable row level security;
create trigger settlements_immutable before update or delete on clt.settlements for each row execute function clt.immutable();
create function clt.record_simulated_settlement(oid uuid,ref text,c text,gross bigint,fee bigint,net bigint) returns text language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.require_permission('finance.reconcile');o clt.orders%rowtype;s clt.settlements%rowtype;expected bigint;sid uuid;e clt.settlement_exceptions%rowtype;
begin
 if ref is null or length(ref) not between 1 and 120 or gross is null or fee is null or net is null or gross<=0 or fee<0 or net<0 or gross<>fee+net then raise exception 'invalid_settlement';end if;
 perform pg_advisory_xact_lock(hashtextextended('settlement:'||ref,0));
 select * into s from clt.settlements where provider_ref=ref;
 if found then
  if row(s.order_id,s.currency,s.gross_minor,s.fee_minor,s.net_minor) is distinct from row(oid,c,gross,fee,net) then raise exception 'settlement_key_conflict';end if;return 'matched';
 end if;
 select * into strict o from clt.orders where id=oid for update;
 if o.payment_status not in ('captured','captured_exception') then raise exception 'settlement_not_captured';end if;
 if exists(select 1 from clt.settlements where order_id=oid) then raise exception 'order_already_settled';end if;
 expected:=o.total_minor-coalesce((select sum(amount_minor) from clt.refunds where order_id=oid and status='succeeded'),0);
 if row(expected,o.currency) is distinct from row(gross,c) then
  insert into clt.settlement_exceptions(provider_ref,reason,currency,expected_minor,observed_minor) values('settlement:'||ref,'settlement_amount_or_currency_mismatch',c,expected,gross) on conflict(provider_ref) do nothing;
  perform clt.audit_act('settlement.exception','order',oid,ref,'mismatch');return 'exception';
 end if;
 if exists(select 1 from clt.settlement_exceptions where provider_ref='settlement:'||ref and resolved_at is null) then raise exception 'settlement_exception_requires_review';end if;
 insert into clt.settlements(order_id,provider_ref,currency,gross_minor,fee_minor,net_minor,recorded_by) values(oid,ref,c,gross,fee,net,a) returning id into sid;
 if net>0 then insert into clt.postings(source_key,order_id,currency,debit,credit,amount_minor) values('settlement-net:'||sid,oid,c,'cash','processor_clearing',net);end if;
 if fee>0 then insert into clt.postings(source_key,order_id,currency,debit,credit,amount_minor) values('settlement-fee:'||sid,oid,c,'processing_fee','processor_clearing',fee);end if;
 perform clt.audit_act('settlement.match','order',oid,ref);return 'matched';
end $$;
create function clt.save_device(d uuid) returns void language plpgsql security definer set search_path='' as $$
begin insert into clt.saved_devices values(clt.actor(),d) on conflict do nothing;end $$;
create function clt.open_support_case(kind_ text,ownership_ uuid,description_ text) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.actor();cid uuid;
begin
 if description_ is null or length(trim(description_)) not between 1 and 3000 then raise exception 'invalid_case_description';end if;
 if ownership_ is not null and not exists(select 1 from clt.ownership where id=ownership_ and user_id=a) then raise exception 'ownership_denied' using errcode='42501';end if;
 if kind_='warranty' and ownership_ is null then raise exception 'ownership_required';end if;
 insert into clt.support_cases(user_id,ownership_id,kind,description) values(a,ownership_,kind_,description_) returning id into cid;
 perform clt.audit_act('care.open','support_case',cid,cid::text);return cid;
end $$;
create function clt.request_privacy(kind_ text) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.actor();rid uuid;
begin insert into clt.privacy_requests(user_id,kind) values(a,kind_) returning id into rid;
 perform clt.audit_act('privacy.request','privacy_request',rid,rid::text);return rid;end $$;
-- Comparison of the durable ledger and cached quantities for a privileged reconciliation job.
create view clt.stock_reconciliation with(security_invoker=true) as
select b.warehouse_id,b.variant_id,b.on_hand,b.reserved,b.quarantined,b.damaged,
 b.on_hand-b.reserved-b.quarantined-b.damaged as available,
 b.on_hand=coalesce(sum(m.delta_on_hand),0) and b.reserved=coalesce(sum(m.delta_reserved),0) and
 b.quarantined=coalesce(sum(m.delta_quarantined),0) and b.damaged=coalesce(sum(m.delta_damaged),0) as ledger_matches
from clt.stock_balances b left join clt.stock_movements m on m.warehouse_id=b.warehouse_id and m.variant_id=b.variant_id
group by b.warehouse_id,b.variant_id,b.on_hand,b.reserved,b.quarantined,b.damaged;
revoke all on clt.settlements,clt.stock_reconciliation from public,anon,authenticated,service_role;
revoke all on function clt.create_purchase_order(uuid,uuid,text,jsonb),clt.record_simulated_settlement(uuid,text,text,bigint,bigint,bigint),clt.save_device(uuid),clt.open_support_case(text,uuid,text),clt.request_privacy(text) from public,anon,authenticated,service_role;
grant execute on function clt.create_purchase_order(uuid,uuid,text,jsonb),clt.record_simulated_settlement(uuid,text,text,bigint,bigint,bigint),clt.save_device(uuid),clt.open_support_case(text,uuid,text),clt.request_privacy(text) to authenticated;
commit;

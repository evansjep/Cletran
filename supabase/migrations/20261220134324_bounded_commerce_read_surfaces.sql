begin;
-- Public technical fields only, available solely for currently listed NG variants.
-- Source references, internal evidence and draft products never cross the API.
create policy spec_value_listed on clt.spec_values for select to anon,authenticated using(
 exists(select 1 from api.catalogue c where c.variant_id=spec_values.variant_id and c.market='NG'));
create policy spec_definition_listed on clt.spec_definitions for select to anon,authenticated using(
 exists(select 1 from clt.spec_values v where v.spec_code=spec_definitions.code));
grant select(variant_id,spec_code,text_value,int_value,bool_value) on clt.spec_values to anon,authenticated;
grant select(code,name,value_kind,unit) on clt.spec_definitions to anon,authenticated;
create view api.product_specifications with(security_invoker=true) as
 select v.variant_id,d.code,d.name,d.value_kind,d.unit,v.text_value,v.int_value::text int_value,v.bool_value
 from clt.spec_values v join clt.spec_definitions d on d.code=v.spec_code
 where (d.value_kind='text' and v.text_value is not null)
 or (d.value_kind='integer' and v.int_value is not null)
 or (d.value_kind='boolean' and v.bool_value is not null);
revoke all on api.product_specifications from public,anon,authenticated,service_role;
grant select on api.product_specifications to anon,authenticated;

-- Existing customer ownership RLS remains authoritative. Narrow projections
-- avoid private operator identities, addresses, free-text reasons and descriptions.
create policy own_shipment_read on clt.shipments for select to authenticated using(
 exists(select 1 from clt.orders o where o.id=shipments.order_id and o.user_id=(select clt.active_user())));
grant select(id,order_id,order_item_id,qty,status,created_at) on clt.shipments to authenticated;
create view api.order_shipments with(security_invoker=true) as
 select id,order_id,order_item_id,qty,status,created_at from clt.shipments;
create view api.customer_returns with(security_invoker=true) as
 select id,order_item_id,qty,status,created_at from clt.returns;
create view api.customer_care with(security_invoker=true) as
 select id,ownership_id,kind,status,created_at from clt.support_cases;
revoke all on api.order_shipments,api.customer_returns,api.customer_care from public,anon,authenticated,service_role;
grant select on api.order_shipments,api.customer_returns,api.customer_care to authenticated;

-- Do not add permissive staff policies to the public catalogue's source tables:
-- they could widen the public view for staff. Instead narrowly project a bounded
-- read in private schema functions with explicit live AAL2/role/warehouse checks.
create function clt.staff_catalogue_read() returns jsonb
 language plpgsql stable security definer set search_path='' as $$
 declare result jsonb;
 begin
 if not (clt.has_permission('catalogue.manage') or clt.has_permission('catalogue.review') or clt.has_permission('catalogue.publish')) then
  raise exception 'staff_catalogue_denied' using errcode='42501';
 end if;
 select coalesce(jsonb_agg(to_jsonb(r) order by r.name,r.id),'[]'::jsonb) into result
 from (select p.id,p.name,p.status from clt.products p order by p.name,p.id limit 51) r;
 return result;
 end $$;
create function clt.staff_inventory_read() returns jsonb
 language plpgsql stable security definer set search_path='' as $$
 declare result jsonb;
 begin
 if not (clt.has_permission('inventory.receive') or clt.has_permission('inventory.inspect') or clt.has_permission('inventory.adjust')) then
  raise exception 'staff_inventory_denied' using errcode='42501';
 end if;
 select coalesce(jsonb_agg(to_jsonb(r) order by r.warehouse_name,r.warehouse_id,r.variant_id),'[]'::jsonb) into result
 from (select b.warehouse_id,w.name warehouse_name,b.variant_id,v.sku,b.on_hand::text on_hand,
 b.reserved::text reserved,b.quarantined::text quarantined,b.damaged::text damaged,
 (b.on_hand-b.reserved-b.quarantined-b.damaged)::text available
 from clt.stock_balances b join clt.warehouse_access a on a.warehouse_id=b.warehouse_id
 join clt.warehouses w on w.id=b.warehouse_id join clt.variants v on v.id=b.variant_id
 where a.user_id=clt.active_user() order by w.name,b.warehouse_id,b.variant_id limit 51) r;
 return result;
 end $$;
revoke all on function clt.staff_catalogue_read(),clt.staff_inventory_read() from public,anon,authenticated,service_role;
grant execute on function clt.staff_catalogue_read(),clt.staff_inventory_read() to authenticated;
create function api.staff_catalogue_read() returns jsonb language sql stable security invoker set search_path='' as $$ select clt.staff_catalogue_read() $$;
create function api.staff_inventory_read() returns jsonb language sql stable security invoker set search_path='' as $$ select clt.staff_inventory_read() $$;
revoke all on function api.staff_catalogue_read(),api.staff_inventory_read() from public,anon,authenticated,service_role;
grant execute on function api.staff_catalogue_read(),api.staff_inventory_read() to authenticated;
commit;

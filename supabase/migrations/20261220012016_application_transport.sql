begin;
-- Signed Auth sessions are supplied only by PostgREST. This guard additionally
-- verifies that the session still exists; no caller-supplied subject or role.
create function clt.require_live_session() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare a uuid:=auth.uid();
begin
 if a is null or not exists(select 1 from auth.sessions s where s.user_id=a and s.id::text=auth.jwt()->>'session_id' and (s.not_after is null or s.not_after>now())) then
  raise exception 'verified_session_required' using errcode='42501';
 end if;
 return a;
end $$;
revoke all on function clt.require_live_session() from public,anon,authenticated,service_role;
grant execute on function clt.require_live_session() to authenticated;
-- Exposed wrappers are SECURITY INVOKER and use explicit grants. The private
-- commands retain their transaction, ownership, role and authorization checks.
create function api.ensure_session() returns uuid language plpgsql security invoker set search_path='' as $$
begin perform clt.require_live_session();return clt.ensure_profile();end $$;
create function api.open_cart() returns uuid language plpgsql security invoker set search_path='' as $$
declare a uuid:=clt.require_live_session();c uuid;
begin
 perform clt.ensure_profile();
 perform pg_advisory_xact_lock(hashtextextended(a::text||':open-cart:NG',0));
 select id into c from clt.carts where user_id=a and organization_id is null and market='NG' and status='open' order by created_at desc,id limit 1;
 if c is null then c:=clt.create_cart('NG',null);end if;return c;
end $$;
create function api.set_cart_item(cart uuid,variant uuid,quantity integer) returns void language plpgsql security invoker set search_path='' as $$
begin perform clt.require_live_session();perform clt.set_cart_item(cart,variant,quantity);end $$;
create function api.reserve_checkout(cart uuid,warehouse uuid,request_key text) returns uuid language plpgsql security invoker set search_path='' as $$
begin perform clt.require_live_session();return clt.checkout(cart,warehouse,'pickup',request_key);end $$;
create function api.cancel_order(order_id uuid) returns void language plpgsql security invoker set search_path='' as $$
begin perform clt.require_live_session();perform clt.cancel_order(order_id);end $$;
create function api.compatibility(variant uuid,device uuid,feature text) returns text language sql stable security invoker set search_path='' as $$
select clt.public_compatibility(variant,device,feature) $$;
-- Only public, non-sensitive device identity fields; no internal capability
-- evidence or staff information is exposed.
create policy device_public_registry on clt.devices for select to anon,authenticated using(true);
grant select(id,model,region) on clt.devices to anon,authenticated;
create view api.device_registry with(security_invoker=true) as select id,model,region from clt.devices;
grant select on api.device_registry to anon,authenticated;
create policy enabled_pickup_locations on clt.warehouses for select to authenticated using(enabled and clt.active_user() is not null);
grant select(id,name,market,enabled) on clt.warehouses to authenticated;
create view api.pickup_locations with(security_invoker=true) as select id,name,market from clt.warehouses where enabled;
grant select on api.pickup_locations to authenticated;
create view api.carts with(security_invoker=true) as select id,market,status,created_at from clt.carts where organization_id is null;
create view api.order_items with(security_invoker=true) as select id,order_id,sku_snapshot,name_snapshot,unit_minor,qty,tax_minor from clt.order_items;
grant select on api.carts,api.order_items to authenticated;
revoke all on function api.ensure_session(),api.open_cart(),api.set_cart_item(uuid,uuid,integer),api.reserve_checkout(uuid,uuid,text),api.cancel_order(uuid),api.compatibility(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function api.ensure_session(),api.open_cart(),api.set_cart_item(uuid,uuid,integer),api.reserve_checkout(uuid,uuid,text),api.cancel_order(uuid) to authenticated;
grant execute on function api.compatibility(uuid,uuid,text) to anon,authenticated;
commit;

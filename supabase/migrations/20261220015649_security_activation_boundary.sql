begin;
-- No automatic activation, no remote configuration, no public setting endpoint.
-- The owner may enable a disposable synthetic fixture only under separate authority.
create table clt.activation_state (
 singleton boolean primary key default true check(singleton),
 mode text not null default 'read_only' check(mode in ('read_only','synthetic_enabled'))
);
insert into clt.activation_state(singleton,mode) values(true,'read_only');
alter table clt.activation_state enable row level security;
revoke all on clt.activation_state from public,anon,authenticated,service_role;

-- Live session must match BOTH validated JWT subject and its exact session.
-- Missing/malformed session claims are denied without a UUID cast exception.
create function clt.live_session_user() returns uuid
language sql stable security definer set search_path='' as $$
 select s.user_id from auth.sessions s
 where s.user_id=(select auth.uid())
 and s.id=case when (auth.jwt()->>'session_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   then (auth.jwt()->>'session_id')::uuid else null end
 and (auth.jwt()->>'role')='authenticated'
 and (s.not_after is null or s.not_after>now())
$$;
revoke all on function clt.live_session_user() from public,anon,authenticated,service_role;
create or replace function clt.active_user() returns uuid
language sql stable security definer set search_path='' as $$
 select p.user_id from clt.profiles p where p.user_id=(select clt.live_session_user()) and p.status='active'
$$;

-- Shared row lock holds the activation decision for the whole transaction;
-- a disable must wait for already-authorized transactions to finish.
create function clt.require_write_activation() returns void
language plpgsql volatile security definer set search_path='' as $$
declare enabled text;
begin
 select mode into enabled from clt.activation_state where singleton for share;
 if enabled is distinct from 'synthetic_enabled' then
   raise exception 'commerce_read_only' using errcode='42501';
 end if;
end $$;
revoke all on function clt.require_write_activation() from public,anon,authenticated,service_role;

-- Existing API wrappers call this before doing anything, including replay.
-- The private ensure_profile command also checks before an insert.
create or replace function clt.require_live_session() returns uuid
language plpgsql volatile security definer set search_path='' as $$
declare a uuid:=clt.live_session_user();
begin
 if a is null then raise exception 'verified_session_required' using errcode='42501';end if;
 perform clt.require_write_activation();
 return a;
end $$;
create or replace function clt.ensure_profile() returns uuid
language plpgsql volatile security definer set search_path='' as $$
declare a uuid:=clt.require_live_session();
begin
 insert into clt.profiles(user_id) values(a) on conflict do nothing;
 return clt.actor();
end $$;

-- Defense in depth: ALL current Cletran domain tables deny actual writes
-- while read-only, even if a private command is accidentally exposed or a
-- service credential calls it. Statement trigger includes no-op mutation and
-- TRUNCATE. Only the owner-controlled singleton is exempt.
create function clt.enforce_write_activation() returns trigger
language plpgsql volatile security definer set search_path='' as $$
begin perform clt.require_write_activation();return null;end $$;
revoke all on function clt.enforce_write_activation() from public,anon,authenticated,service_role;
do $$
declare t record;
begin
 for t in select tablename from pg_tables where schemaname='clt' and tablename<>'activation_state' order by tablename loop
  execute format('create trigger cletran_activation_guard before insert or update or delete or truncate on clt.%I for each statement execute function clt.enforce_write_activation()',t.tablename);
 end loop;
end $$;

-- A bounded privileged maintenance tick releases up to 100 due order holds
-- and verifies that inventory balances agree with movements and remaining
-- held/committed reservation quantities. One atomic transaction; no external
-- payment or refund invocation. The service role has no activation control.
create function clt.run_reservation_maintenance() returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare expired integer;due bigint;ledger_bad boolean;reservation_bad boolean;
begin
 perform clt.require_write_activation();
 if not pg_try_advisory_xact_lock(hashtextextended('cletran:reservation-maintenance',0)) then
   return jsonb_build_object('status','busy','expired',0);
 end if;
 expired:=clt.expire_orders();
 select exists(select 1 from clt.stock_reconciliation where not ledger_matches)
 or exists(select 1 from clt.stock_movements m where not exists(select 1 from clt.stock_balances b where b.warehouse_id=m.warehouse_id and b.variant_id=m.variant_id))
 into ledger_bad;
 with held as (
  select o.warehouse_id,i.variant_id,sum(r.remaining) as qty
  from clt.reservations r join clt.order_items i on i.id=r.order_item_id
  join clt.orders o on o.id=i.order_id where r.status in ('held','committed')
  group by o.warehouse_id,i.variant_id
 )
 select exists(select 1 from clt.stock_balances b full join held h using(warehouse_id,variant_id)
 where coalesce(b.reserved,0)<>coalesce(h.qty,0)) into reservation_bad;
 if ledger_bad or reservation_bad then
   raise exception 'inventory_reconciliation_failed' using errcode='23514';
 end if;
 select count(*) into due from clt.orders where status='pending_payment' and expires_at<=now();
 return jsonb_build_object('status','ok','expired',expired,'remaining_due',due,'ledger_matches',true,'reservations_match',true);
end $$;
revoke all on function clt.run_reservation_maintenance() from public,anon,authenticated,service_role;
grant execute on function clt.run_reservation_maintenance() to service_role;
-- Route expiry through the bounded, reconciled worker rather than a bare command.
revoke execute on function clt.expire_orders() from service_role;
commit;

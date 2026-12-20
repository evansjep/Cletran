begin;
-- Only synthetic local activation can create these records. Identity evidence is
-- a reference, never a credential, OTP, document, or real personal information.
create table clt.staff_identity_bindings (
 user_id uuid primary key references clt.profiles,
 factor_id uuid,
 status text not null check(status in ('active','suspended')),
 changed_at timestamptz not null default clock_timestamp(),
 check(status='suspended' or factor_id is not null)
);
create table clt.staff_appointments (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references clt.profiles,
 factor_id uuid not null, role_code text not null references clt.roles,
 evidence_ref text not null check(evidence_ref ~ '^synthetic-[A-Za-z0-9_-]{1,80}$'),
 requested_by uuid not null references clt.profiles, decided_by uuid references clt.profiles,
 status text not null default 'pending' check(status in ('pending','approved','cancelled')),
 created_at timestamptz not null default clock_timestamp(),
 check(user_id<>requested_by and (decided_by is null or (decided_by<>user_id and decided_by<>requested_by))),
 check(role_code<>'security_admin')
);
create unique index staff_appointments_pending on clt.staff_appointments(user_id,role_code) where status='pending';
create table clt.supplier_reviews (
 supplier_id uuid primary key references clt.suppliers, proposed_by uuid not null references clt.profiles,
 evidence_ref text not null check(evidence_ref ~ '^synthetic-[A-Za-z0-9_-]{1,80}$'),
 decided_by uuid references clt.profiles, check(decided_by is null or decided_by<>proposed_by)
);
create table clt.return_refunds (
 return_id uuid primary key references clt.returns, refund_id uuid not null unique references clt.refunds
);
create trigger return_refunds_immutable before update or delete on clt.return_refunds for each row execute function clt.immutable();
do $$ declare t text;
begin
 foreach t in array array['staff_identity_bindings','staff_appointments','supplier_reviews','return_refunds'] loop
  execute format('alter table clt.%I enable row level security',t);
  execute format('revoke all on clt.%I from public,anon,authenticated,service_role',t);
  execute format('create trigger cletran_activation_guard before insert or update or delete or truncate on clt.%I for each statement execute function clt.enforce_write_activation()',t);
 end loop;
end $$;

-- Existing synthetic SQL-policy fixtures are intentionally preserved ONLY while
-- the synthetic activation gate is enabled. No unbound governor is trusted.
create or replace function clt.has_permission(p text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((auth.jwt()->>'aal')='aal2',false)
 and exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=clt.active_user() and (s.not_after is null or s.not_after>now()))
 and exists(select 1 from clt.staff_roles r join clt.role_permissions rp on rp.role_code=r.role_code where r.user_id=clt.active_user() and r.active and rp.permission_code=p)
 and (exists(select 1 from clt.staff_identity_bindings b join auth.mfa_factors f on f.id=b.factor_id and f.user_id=b.user_id and f.status='verified' and f.factor_type='totp' join auth.sessions bs on bs.user_id=b.user_id and bs.factor_id=b.factor_id and bs.id::text=auth.jwt()->>'session_id' and bs.aal='aal2' where b.user_id=clt.active_user() and b.status='active')
  or (p<>'roles.manage' and not exists(select 1 from clt.staff_identity_bindings b where b.user_id=clt.active_user()) and exists(select 1 from clt.activation_state where singleton and mode='synthetic_enabled')))
$$;
-- Legacy single-actor role mutation must not be executable by client roles.
revoke all on function clt.set_staff_role(uuid,text,boolean,text) from public,anon,authenticated,service_role;
-- New controlled operations are the only application-callable route to these
-- internal commands. The owner remains able to execute domain integrity tests.
revoke all on function clt.create_purchase_order(uuid,uuid,text,jsonb),clt.request_refund(uuid,bigint,text,text),clt.approve_refund(uuid),clt.receive_return(uuid),clt.inspect_return(uuid,boolean,text) from public,anon,authenticated,service_role;

-- Serialize PO decisions against supplier suspension and enforce assignment inside the private command.
create or replace function clt.po_transition(p uuid,target text,reason_ text) returns void language plpgsql security definer set search_path='' as $$
declare o clt.purchase_orders%rowtype; a uuid;
begin
 select * into strict o from clt.purchase_orders where id=p for update;
 if target='submitted' and o.status='draft' then a:=clt.require_warehouse(o.warehouse_id,'procurement.create');if not exists(select 1 from clt.po_lines where po_id=p) then raise exception 'empty_po';end if;
 elsif target='approved' and o.status='submitted' then a:=clt.require_warehouse(o.warehouse_id,'procurement.approve');if a=o.created_by then raise exception 'self_approval_denied';end if;
 elsif target='ordered' and o.status='approved' then a:=clt.require_warehouse(o.warehouse_id,'procurement.create');
 elsif target='closed' and o.status='received' then a:=clt.require_warehouse(o.warehouse_id,'procurement.approve');
 elsif target='cancelled' and o.status in ('draft','submitted','approved','ordered') then a:=clt.require_warehouse(o.warehouse_id,'procurement.approve');
 else raise exception 'invalid_po_transition';end if;
 if target in ('approved','ordered') then perform 1 from clt.suppliers where id=o.supplier_id and qualification='qualified' for share; if not found then raise exception 'supplier_not_qualified';end if;end if;
 update clt.purchase_orders set status=target,approved_by=case when target='approved' then a else approved_by end where id=p;
 perform clt.audit_act('procurement.transition','po',p,gen_random_uuid()::text,reason_,jsonb_build_object('to',target));
end $$;

-- Narrow extension of the existing actor-key replay authority. No second ledger.
create function clt.execute_institutional_operation(operation_ text,request_key_ uuid,payload_ jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.require_live_session(); old clt.operation_receipts%rowtype;
 fingerprint bytea; outcome_ jsonb; subject_ uuid; factor_ uuid; role_ text; target_ text; reason_ text; evidence_ text;
 w uuid; sid uuid; v uuid; q integer; cost_ bigint; expected_keys text[]; ap clt.staff_appointments%rowtype; binding clt.staff_identity_bindings%rowtype;
 r clt.returns%rowtype; i clt.order_items%rowtype; o clt.orders%rowtype; rid uuid; maker uuid; current_status text;
begin
 perform clt.actor();
 if request_key_ is null or jsonb_typeof(payload_) is distinct from 'object' or octet_length(payload_::text)>12000 then raise exception 'invalid_command';end if;
 case operation_
 when 'identity.propose' then expected_keys:=array['user','factor','role','evidence','reason'];
 when 'identity.approve' then expected_keys:=array['subject','reason'];
 when 'identity.suspend' then expected_keys:=array['subject','reason'];
 when 'supplier.propose' then expected_keys:=array['name','evidence','reason'];
 when 'supplier.qualify' then expected_keys:=array['subject','target','reason'];
 when 'procurement.draft' then expected_keys:=array['supplier','warehouse','variant','qty','unit_minor','reason'];
 when 'return.receive' then expected_keys:=array['subject','reason'];
 when 'return.inspect' then expected_keys:=array['subject','target','reason'];
 when 'care.transition' then expected_keys:=array['subject','target','reason'];
 when 'refund.request_return' then expected_keys:=array['subject','reason'];
 when 'refund.approve_return' then expected_keys:=array['subject','reason'];
 else raise exception 'invalid_institutional_operation';end case;
 if not payload_ ?& expected_keys or (select count(*) from jsonb_object_keys(payload_))<>cardinality(expected_keys) then raise exception 'invalid_fields';end if;
 reason_:=payload_->>'reason';target_:=payload_->>'target';evidence_:=payload_->>'evidence';
 if jsonb_typeof(payload_->'reason') is distinct from 'string' or length(trim(reason_)) not between 1 and 1000 then raise exception 'invalid_reason';end if;
 if 'evidence'=any(expected_keys) and (jsonb_typeof(payload_->'evidence') is distinct from 'string' or evidence_ !~ '^synthetic-[A-Za-z0-9_-]{1,80}$') then raise exception 'synthetic_evidence_required';end if;
 if 'subject'=any(expected_keys) then subject_:=(payload_->>'subject')::uuid;if subject_ is null then raise exception 'missing_subject';end if;end if;
 -- Authorization precedes replay, even for an already-completed command.
 case operation_
 when 'identity.propose' then
  perform clt.require_permission('roles.manage');subject_:=(payload_->>'user')::uuid;factor_:=(payload_->>'factor')::uuid;role_:=payload_->>'role';
  if subject_=a or role_ is null or role_='security_admin' or not exists(select 1 from clt.roles where code=role_) then raise exception 'invalid_appointment' using errcode='42501';end if;
 when 'identity.approve' then perform clt.require_permission('roles.manage');
 when 'identity.suspend' then perform clt.require_permission('roles.manage');if subject_=a then raise exception 'self_suspension_denied' using errcode='42501';end if;
 when 'supplier.propose' then perform clt.require_permission('procurement.create');
  if jsonb_typeof(payload_->'name') is distinct from 'string' or length(trim(payload_->>'name')) not between 11 and 120 or payload_->>'name' not like 'Synthetic %' then raise exception 'synthetic_supplier_name_required';end if;
 when 'supplier.qualify' then perform clt.require_permission('procurement.approve');if target_ is null or target_ not in ('qualified','suspended') then raise exception 'invalid_supplier_target';end if;
 when 'procurement.draft' then
  w:=(payload_->>'warehouse')::uuid;sid:=(payload_->>'supplier')::uuid;v:=(payload_->>'variant')::uuid;perform clt.require_warehouse(w,'procurement.create');
  if jsonb_typeof(payload_->'qty') is distinct from 'number' or coalesce(payload_->>'qty','') !~ '^[0-9]{1,5}$' or coalesce(payload_->>'unit_minor','') !~ '^[0-9]{1,12}$' then raise exception 'invalid_po_line';end if;
  q:=(payload_->>'qty')::integer;cost_:=(payload_->>'unit_minor')::bigint;if q not between 1 and 10000 or cost_<=0 then raise exception 'invalid_po_line';end if;
 when 'return.receive','return.inspect' then
  select o2.warehouse_id into w from clt.returns r2 join clt.order_items i2 on i2.id=r2.order_item_id join clt.orders o2 on o2.id=i2.order_id where r2.id=subject_;
  if operation_='return.receive' then perform clt.require_warehouse(w,'inventory.receive');
  else perform clt.require_warehouse(w,'inventory.inspect');if target_ is null or target_ not in ('accepted','rejected') then raise exception 'invalid_return_disposition';end if;end if;
 when 'care.transition' then perform clt.require_permission('care.manage');if target_ is null or target_ not in ('review','resolved','closed') then raise exception 'invalid_case_target';end if;
 when 'refund.request_return' then perform clt.require_permission('refunds.request');
 when 'refund.approve_return' then perform clt.require_permission('refunds.approve');
 end case;
 fingerprint:=sha256(convert_to(payload_::text,'UTF8'));
 perform pg_advisory_xact_lock(hashtextextended(a::text||':controlled:'||request_key_::text,0));
 select * into old from clt.operation_receipts where actor_id=a and request_key=request_key_;
 if found then
  if row(old.operation,old.payload_hash) is distinct from row(operation_,fingerprint) then raise exception 'command_key_conflict';end if;return old.outcome;
 end if;
 case operation_
 when 'identity.propose' then
  perform pg_advisory_xact_lock(hashtextextended('staff-identity:'||subject_::text,0));
  if not exists(select 1 from clt.profiles where user_id=subject_ and status='active') or not exists(select 1 from auth.mfa_factors where id=factor_ and user_id=subject_ and status='verified' and factor_type='totp') then raise exception 'verified_target_factor_required' using errcode='42501';end if;
  if exists(select 1 from clt.staff_roles where user_id=subject_ and role_code='security_admin' and active) then raise exception 'governor_bootstrap_owner_only' using errcode='42501';end if;
  if exists(select 1 from clt.staff_identity_bindings b where b.user_id=subject_ and ((b.status='active' and b.factor_id<>factor_) or (b.status='suspended' and b.factor_id=factor_))) then raise exception 'fresh_recovery_factor_required' using errcode='42501';end if;
  insert into clt.staff_appointments(user_id,factor_id,role_code,evidence_ref,requested_by) values(subject_,factor_,role_,evidence_,a) returning id into rid;
  perform clt.audit_act('identity.propose','staff_appointment',rid,request_key_::text,reason_);outcome_:=jsonb_build_object('id',rid);
 when 'identity.approve' then
  select * into strict ap from clt.staff_appointments where id=subject_;
  perform pg_advisory_xact_lock(hashtextextended('staff-identity:'||ap.user_id::text,0));
  select * into strict ap from clt.staff_appointments where id=subject_ for update;
  if ap.status<>'pending' or a in (ap.user_id,ap.requested_by) or not exists(select 1 from clt.profiles where user_id=ap.user_id and status='active') or not exists(select 1 from auth.mfa_factors where id=ap.factor_id and user_id=ap.user_id and status='verified' and factor_type='totp') then raise exception 'independent_verified_approval_required' using errcode='42501';end if;
  if exists(select 1 from clt.staff_roles where user_id=ap.user_id and role_code='security_admin' and active) then raise exception 'governor_bootstrap_owner_only' using errcode='42501';end if;
  select * into binding from clt.staff_identity_bindings where user_id=ap.user_id;
  if found and ((binding.status='active' and binding.factor_id<>ap.factor_id) or (binding.status='suspended' and (ap.created_at<=binding.changed_at or binding.factor_id=ap.factor_id))) then raise exception 'fresh_recovery_appointment_required' using errcode='42501';end if;
  -- A previously unbound account may carry legacy synthetic roles: deactivate
  -- all before its first governed grant so unrelated privilege cannot revive.
  if binding.user_id is null or binding.status='suspended' then update clt.staff_roles set active=false where user_id=ap.user_id;end if;
  insert into clt.staff_identity_bindings(user_id,factor_id,status) values(ap.user_id,ap.factor_id,'active') on conflict(user_id) do update set factor_id=excluded.factor_id,status='active',changed_at=clock_timestamp();
  insert into clt.staff_roles(user_id,role_code,active) values(ap.user_id,ap.role_code,true) on conflict(user_id,role_code) do update set active=true;
  update clt.staff_appointments set status='approved',decided_by=a where id=ap.id;
  perform clt.audit_act('identity.approve','staff_appointment',ap.id,request_key_::text,reason_);outcome_:=jsonb_build_object('status','approved');
 when 'identity.suspend' then
  perform pg_advisory_xact_lock(hashtextextended('staff-identity:'||subject_::text,0));
  if exists(select 1 from clt.staff_roles where user_id=subject_ and role_code='security_admin' and active) or not exists(select 1 from clt.staff_roles where user_id=subject_) then raise exception 'governor_or_nonstaff_suspension_denied' using errcode='42501';end if;
  update clt.staff_roles set active=false where user_id=subject_;
  insert into clt.staff_identity_bindings(user_id,status) values(subject_,'suspended') on conflict(user_id) do update set status='suspended',changed_at=clock_timestamp();
  update clt.staff_appointments set status='cancelled' where user_id=subject_ and status='pending';
  perform clt.audit_act('identity.suspend','profile',subject_,request_key_::text,reason_);outcome_:=jsonb_build_object('status','suspended');
 when 'supplier.propose' then
  insert into clt.suppliers(name) values(trim(payload_->>'name')) returning id into sid;
  insert into clt.supplier_reviews(supplier_id,proposed_by,evidence_ref) values(sid,a,evidence_);
  perform clt.audit_act('supplier.propose','supplier',sid,request_key_::text,reason_);outcome_:=jsonb_build_object('id',sid);
 when 'supplier.qualify' then
  select proposed_by into strict maker from clt.supplier_reviews where supplier_id=subject_ for update;
  select qualification into strict current_status from clt.suppliers where id=subject_ for update;
  if maker=a or not ((current_status='pending' and target_='qualified') or (current_status in ('pending','qualified') and target_='suspended')) then raise exception 'independent_supplier_review_required' using errcode='42501';end if;
  update clt.suppliers set qualification=target_ where id=subject_;
  update clt.supplier_reviews set decided_by=a where supplier_id=subject_;
  perform clt.audit_act('supplier.review','supplier',subject_,request_key_::text,reason_,jsonb_build_object('status',target_));outcome_:=jsonb_build_object('status',target_);
 when 'procurement.draft' then
  if not exists(select 1 from clt.warehouses where id=w and enabled and market='NG') or not exists(select 1 from clt.variants vv join clt.products pp on pp.id=vv.product_id where vv.id=v and vv.enabled and pp.status in ('approved','published')) then raise exception 'invalid_purchase_target';end if;
  perform 1 from clt.suppliers where id=sid and qualification='qualified' for share; if not found then raise exception 'supplier_not_qualified';end if;
  rid:=clt.create_purchase_order(sid,w,'NGN',jsonb_build_array(jsonb_build_object('variant_id',v,'qty',q,'unit_minor',cost_)));
  perform clt.audit_act('procurement.draft.controlled','po',rid,request_key_::text,reason_);outcome_:=jsonb_build_object('id',rid);
 when 'return.receive' then perform clt.receive_return(subject_);perform clt.audit_act('return.receive.controlled','return',subject_,request_key_::text,reason_);outcome_:=jsonb_build_object('status','received');
 when 'return.inspect' then perform clt.inspect_return(subject_,target_='accepted',reason_);outcome_:=jsonb_build_object('status',case when target_='accepted' then 'restocked' else 'damaged' end);
 when 'care.transition' then
  select status into strict current_status from clt.support_cases where id=subject_ for update;
  if not ((current_status='open' and target_='review') or (current_status='review' and target_='resolved') or (current_status='resolved' and target_='closed')) then raise exception 'invalid_case_transition';end if;
  update clt.support_cases set status=target_ where id=subject_;
  perform clt.audit_act('care.transition','support_case',subject_,request_key_::text,reason_,jsonb_build_object('status',target_));outcome_:=jsonb_build_object('status',target_);
 when 'refund.request_return' then
  select * into strict r from clt.returns where id=subject_ for update;
  if r.status not in ('restocked','damaged') or exists(select 1 from clt.return_refunds where return_id=r.id) then raise exception 'inspected_return_required';end if;
  select * into strict i from clt.order_items where id=r.order_item_id;
  select * into strict o from clt.orders where id=i.order_id;
  if o.currency<>'NGN' or i.unit_minor*r.qty<=0 then raise exception 'invalid_refund_snapshot';end if;
  rid:=clt.request_refund(o.id,i.unit_minor*r.qty,'controlled-return:'||r.id::text,reason_);
  insert into clt.return_refunds(return_id,refund_id) values(r.id,rid);
  outcome_:=jsonb_build_object('id',rid,'status','requested');
 when 'refund.approve_return' then
  if not exists(select 1 from clt.return_refunds where refund_id=subject_) then raise exception 'controlled_return_refund_required';end if;
  perform clt.approve_refund(subject_);perform clt.audit_act('refund.approve.controlled','refund',subject_,request_key_::text,reason_);outcome_:=jsonb_build_object('status','approved');
 end case;
 insert into clt.operation_receipts(actor_id,request_key,operation,payload_hash,outcome) values(a,request_key_,operation_,fingerprint,outcome_);
 return outcome_;
end $$;
revoke all on function clt.execute_institutional_operation(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function clt.execute_institutional_operation(text,uuid,jsonb) to authenticated;
create function api.submit_institutional_operation(operation text,request_key uuid,payload jsonb) returns jsonb language sql security invoker set search_path='' as $$ select clt.execute_institutional_operation(operation,request_key,payload) $$;
revoke all on function api.submit_institutional_operation(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function api.submit_institutional_operation(text,uuid,jsonb) to authenticated;

-- Scope-specific bounded reads. Names of synthetic suppliers, IDs and business
-- state only; never auth secrets, contact data, case descriptions or payment refs.
create function clt.institutional_queue() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a uuid:=clt.actor(); result jsonb:='{}'::jsonb;
begin
 if clt.has_permission('roles.manage') then
  result:=result||jsonb_build_object('appointments',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,user_id,role_code,status,(requested_by=a) made_by_you from clt.staff_appointments order by created_at desc,id limit 31)x),'[]'::jsonb),
  'identities',coalesce((select jsonb_agg(to_jsonb(x)) from (select user_id id,status from clt.staff_identity_bindings b where not exists(select 1 from clt.staff_roles sr where sr.user_id=b.user_id and sr.role_code='security_admin' and sr.active) order by changed_at desc,user_id limit 31)x),'[]'::jsonb));
 end if;
 if clt.has_permission('procurement.create') or clt.has_permission('procurement.approve') then
  result:=result||jsonb_build_object('suppliers',coalesce((select jsonb_agg(to_jsonb(x)) from (select s.id,s.name,s.qualification,coalesce(r.proposed_by=a,false) made_by_you,(r.supplier_id is not null) governed from clt.suppliers s left join clt.supplier_reviews r on r.supplier_id=s.id where s.name like 'Synthetic %' order by s.name,s.id limit 31)x),'[]'::jsonb));
 end if;
 if clt.has_permission('procurement.create') then
  result:=result||jsonb_build_object('warehouses',coalesce((select jsonb_agg(to_jsonb(x)) from (select w.id,w.name from clt.warehouses w join clt.warehouse_access wa on wa.warehouse_id=w.id and wa.user_id=a where w.enabled and w.market='NG' order by w.name,w.id limit 31)x),'[]'::jsonb),
  'variants',coalesce((select jsonb_agg(to_jsonb(x)) from (select v.id,v.sku from clt.variants v join clt.products p on p.id=v.product_id where v.enabled and p.status in ('approved','published') order by v.sku,v.id limit 31)x),'[]'::jsonb));
 end if;
 if clt.has_permission('inventory.receive') or clt.has_permission('inventory.inspect') then
  result:=result||jsonb_build_object('returns',coalesce((select jsonb_agg(to_jsonb(x)) from (select r.id,r.qty,r.status,i.sku_snapshot sku,(r.received_by=a) made_by_you from clt.returns r join clt.order_items i on i.id=r.order_item_id join clt.orders o on o.id=i.order_id join clt.warehouse_access wa on wa.warehouse_id=o.warehouse_id and wa.user_id=a where r.status in ('requested','received') order by r.created_at,r.id limit 31)x),'[]'::jsonb));
 end if;
 if clt.has_permission('care.manage') then result:=result||jsonb_build_object('cases',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,kind,status from clt.support_cases where status<>'closed' order by created_at,id limit 31)x),'[]'::jsonb));end if;
 if clt.has_permission('refunds.request') then
  result:=result||jsonb_build_object('refundable_returns',coalesce((select jsonb_agg(to_jsonb(x)) from (select r.id,r.qty,i.sku_snapshot sku,(i.unit_minor*r.qty)::text amount_minor from clt.returns r join clt.order_items i on i.id=r.order_item_id join clt.orders o on o.id=i.order_id where r.status in ('restocked','damaged') and o.currency='NGN' and o.payment_status in ('captured','captured_exception') and i.unit_minor*r.qty>0 and not exists(select 1 from clt.return_refunds rr where rr.return_id=r.id) order by r.created_at,r.id limit 31)x),'[]'::jsonb));
 end if;
 if clt.has_permission('refunds.approve') or clt.has_permission('refunds.request') then
  result:=result||jsonb_build_object('refunds',coalesce((select jsonb_agg(to_jsonb(x)) from (select f.id,f.status,f.amount_minor::text,(f.requested_by=a) made_by_you from clt.refunds f join clt.return_refunds rr on rr.refund_id=f.id order by f.id limit 31)x),'[]'::jsonb));
 end if;
 if clt.has_permission('finance.reconcile') then
  result:=result||jsonb_build_object('exceptions',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,currency,expected_minor::text,observed_minor::text from clt.settlement_exceptions where resolved_at is null order by id limit 31)x),'[]'::jsonb));
 end if;
 if result='{}'::jsonb then raise exception 'institutional_queue_denied' using errcode='42501';end if;return result;
end $$;
revoke all on function clt.institutional_queue() from public,anon,authenticated,service_role;
grant execute on function clt.institutional_queue() to authenticated;
create function api.institutional_queue() returns jsonb language sql stable security invoker set search_path='' as $$ select clt.institutional_queue() $$;
revoke all on function api.institutional_queue() from public,anon,authenticated,service_role;
grant execute on function api.institutional_queue() to authenticated;
create or replace function clt.staff_capabilities() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('catalogue_submit',clt.has_permission('catalogue.manage'),'catalogue_review',clt.has_permission('catalogue.review'),
 'procurement_create',clt.has_permission('procurement.create'),'procurement_approve',clt.has_permission('procurement.approve'),
 'inventory_receive',clt.has_permission('inventory.receive'),'inventory_inspect',clt.has_permission('inventory.inspect'),'finance_reconcile',clt.has_permission('finance.reconcile'),
 'roles_manage',clt.has_permission('roles.manage'),'care_manage',clt.has_permission('care.manage'),'refund_request',clt.has_permission('refunds.request'),'refund_approve',clt.has_permission('refunds.approve'))
$$;
commit;

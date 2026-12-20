begin;
-- Local synthetic operations only; existing catalogue, stock and commercial authority.
create table clt.catalogue_intakes(
 product_id uuid primary key references clt.products, created_by uuid not null references clt.profiles,
 evidence_ref text not null check(evidence_ref ~ '^synthetic-[A-Za-z0-9_-]{1,80}$'),
 reviewer_id uuid references clt.profiles, review_ref text,
 check(reviewer_id is null or reviewer_id<>created_by),
 check((reviewer_id is null and review_ref is null) or (reviewer_id is not null and review_ref ~ '^synthetic-[A-Za-z0-9_-]{1,80}$'))
);
create table clt.warehouse_access_requests(
 id uuid primary key default gen_random_uuid(), warehouse_id uuid not null references clt.warehouses,
 user_id uuid not null references clt.profiles, requested_by uuid not null references clt.profiles,
 decided_by uuid references clt.profiles, status text not null default 'pending' check(status in ('pending','approved','cancelled')),
 evidence_ref text not null check(evidence_ref ~ '^synthetic-[A-Za-z0-9_-]{1,80}$'), created_at timestamptz not null default now(),
 check(user_id<>requested_by),check(status<>'approved' or (decided_by is not null and decided_by<>requested_by and decided_by<>user_id))
);
create unique index warehouse_access_pending on clt.warehouse_access_requests(user_id,warehouse_id) where status='pending';
create table clt.business_quote_terms(
 quote_id uuid primary key references clt.business_quotes, price_id uuid not null references clt.prices,
 variant_id uuid not null references clt.variants, sku text not null, qty integer not null check(qty between 1 and 100),
 unit_minor bigint not null check(unit_minor between 1 and 1000000000000), currency text not null check(currency='NGN'),
 tax_bps integer not null check(tax_bps between 0 and 10000), valid_until timestamptz not null,
 prepared_by uuid not null references clt.profiles
);
create trigger quote_terms_immutable before update or delete on clt.business_quote_terms for each row execute function clt.immutable();
create table clt.business_quote_carts(
 quote_id uuid primary key references clt.business_quotes, cart_id uuid unique not null references clt.carts,
 converted_by uuid not null references clt.profiles, created_at timestamptz not null default now()
);
create trigger quote_cart_immutable before update or delete on clt.business_quote_carts for each row execute function clt.immutable();
do $$ declare t text;begin
 foreach t in array array['catalogue_intakes','warehouse_access_requests','business_quote_terms','business_quote_carts'] loop
  execute format('alter table clt.%I enable row level security',t);
  execute format('revoke all on clt.%I from public,anon,authenticated,service_role',t);
  execute format('create trigger cletran_activation_guard before insert or update or delete or truncate on clt.%I for each statement execute function clt.enforce_write_activation()',t);
 end loop;
end $$;
-- Schema-owner-only reference metadata installation; no activation mode change.
-- DDL locks isolate this transaction; all guards are restored before commit.
alter table clt.roles disable trigger cletran_activation_guard;
alter table clt.permissions disable trigger cletran_activation_guard;
alter table clt.role_permissions disable trigger cletran_activation_guard;
insert into clt.roles values ('business_quote_editor'),('business_quote_approver');
insert into clt.permissions values ('business.quote.prepare'),('business.quote.approve');
insert into clt.role_permissions values ('business_quote_editor','business.quote.prepare'),('business_quote_approver','business.quote.approve');
alter table clt.role_permissions enable trigger cletran_activation_guard;
alter table clt.permissions enable trigger cletran_activation_guard;
alter table clt.roles enable trigger cletran_activation_guard;
alter table clt.business_quotes add column reviewed_by uuid references clt.profiles;
-- A governed draft cannot be advanced through the historical catalogue path
-- without complete specs, distinct review and documented evidence. Publication is
-- deliberately blocked for all intakes in this migration.
create function clt.guard_catalogue_intake() returns trigger language plpgsql security definer set search_path='' as $$
declare intake clt.catalogue_intakes%rowtype;
begin
 select * into intake from clt.catalogue_intakes where product_id=old.id;
 if not found then return new;end if;
 if new.status is distinct from old.status then
  if new.status='under_review' and old.status='draft' then
   if clt.actor()<>intake.created_by or not exists(select 1 from clt.variants where product_id=old.id and enabled) or exists(
    select 1 from clt.variants v join clt.required_specs rs on rs.category_id=old.category_id
    where v.product_id=old.id and v.enabled and not exists(select 1 from clt.spec_values s join clt.spec_definitions d on d.code=s.spec_code where s.variant_id=v.id and s.spec_code=rs.spec_code and s.source_ref ~ '^synthetic-' and ((d.value_kind='text' and s.text_value is not null) or (d.value_kind='integer' and s.int_value is not null) or (d.value_kind='boolean' and s.bool_value is not null)))
   ) then raise exception 'intake_specs_incomplete';end if;
  elsif new.status='approved' and old.status='under_review' then
   if intake.reviewer_id is distinct from clt.actor() or intake.review_ref is null or not new.quality_verified then raise exception 'intake_independent_review_required' using errcode='42501';end if;
  else raise exception 'intake_publication_or_transition_disabled' using errcode='42501';end if;
 end if;
 return new;
end $$;
revoke all on function clt.guard_catalogue_intake() from public,anon,authenticated,service_role;
create trigger governed_intake_transition before update on clt.products for each row execute function clt.guard_catalogue_intake();

-- Warehouse user grants are not restored after suspension or factor recovery.
-- The original identity command already serializes on staff-identity:user.
create function clt.clear_suspended_warehouse_access() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' or new.status='suspended' then
  delete from clt.warehouse_access where user_id=new.user_id;
  update clt.warehouse_access_requests set status='cancelled' where user_id=new.user_id and status='pending';
 end if;
 return new;
end $$;
revoke all on function clt.clear_suspended_warehouse_access() from public,anon,authenticated,service_role;
create trigger clear_suspended_warehouse_access after insert or update of status on clt.staff_identity_bindings for each row execute function clt.clear_suspended_warehouse_access();
create or replace function clt.require_warehouse(w uuid,p text) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.require_permission(p);
begin
 perform 1 from clt.warehouse_access wa join clt.warehouses wh on wh.id=wa.warehouse_id where wa.warehouse_id=w and wa.user_id=a and wh.enabled for share of wa,wh;
 if not found then raise exception 'warehouse_scope_denied' using errcode='42501';end if;return a;
end $$;
-- The business-cart link is a nonbinding purchasing draft, not a payable order.
-- Ordinary cart mutation cannot alter this snapshot, and checkout still rejects
-- any organization cart.
create or replace function clt.set_cart_item(c uuid,v uuid,q integer) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.actor();
begin
 perform 1 from clt.carts where id=c and user_id=a and status='open' and organization_id is null for update;
 if not found then raise exception 'cart_not_available' using errcode='42501';end if;
 if q=0 then delete from clt.cart_items where cart_id=c and variant_id=v;
 else
 if not exists(select 1 from clt.variants x join clt.products p on p.id=x.product_id where x.id=v and x.enabled and p.status='published') then raise exception 'variant_unavailable';end if;
 insert into clt.cart_items values(c,v,q) on conflict(cart_id,variant_id) do update set qty=excluded.qty;
 end if;
end $$;
-- Organization draft visibility ends as soon as membership or the organization is inactive.
alter policy own_cart on clt.carts using(user_id=clt.active_user() and (organization_id is null or clt.member_of(organization_id)));
-- The legacy dispatch command is internal; all signed dispatch uses the governed route.
revoke execute on function clt.ship_item(uuid,integer,text) from authenticated;
-- Live organization membership is checked before replay; hold locks through mutation.
create function clt.require_quote_member(org uuid,roles_ text[]) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.actor();
begin
 perform 1 from clt.memberships m join clt.organizations g on g.id=m.organization_id where m.organization_id=org and m.user_id=a and m.active and m.membership_role=any(roles_) and g.status='active' for share of m,g;
 if not found then raise exception 'organization_scope_denied' using errcode='42501';end if;return a;
end $$;
revoke all on function clt.require_quote_member(uuid,text[]) from public,anon,authenticated,service_role;
create function clt.require_warehouse_candidate(subject_ uuid,w uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if subject_=clt.actor() or not exists(select 1 from clt.staff_identity_bindings b join auth.mfa_factors f on f.id=b.factor_id and f.user_id=b.user_id and f.status='verified' and f.factor_type='totp' join clt.profiles p on p.user_id=b.user_id and p.status='active' where b.user_id=subject_ and b.status='active') or exists(select 1 from clt.staff_roles where user_id=subject_ and role_code='security_admin' and active)
 or not exists(select 1 from clt.staff_roles r join clt.role_permissions rp on rp.role_code=r.role_code where r.user_id=subject_ and r.active and rp.permission_code in ('procurement.create','procurement.approve','inventory.receive','inventory.inspect','inventory.adjust','fulfillment.manage'))
 or not exists(select 1 from clt.warehouses where id=w and enabled and market='NG') then raise exception 'ineligible_warehouse_candidate' using errcode='42501';end if;
end $$;
revoke all on function clt.require_warehouse_candidate(uuid,uuid) from public,anon,authenticated,service_role;

create function clt.execute_expansion_operation(operation_ text,request_key_ uuid,payload_ jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.require_live_session(); old clt.operation_receipts%rowtype; k text[]; fingerprint bytea; outcome_ jsonb;
 reason_ text; evidence_ text; target_ text; subject_ uuid; w uuid; v uuid; org uuid; q integer; pr uuid; rid uuid; maker uuid; st text; spec clt.spec_definitions%rowtype;
 intake clt.catalogue_intakes%rowtype; ar clt.warehouse_access_requests%rowtype; ap clt.staff_appointments%rowtype;
 bq clt.business_quotes%rowtype; terms clt.business_quote_terms%rowtype; price_row clt.prices%rowtype; shipment clt.shipments%rowtype; cart_ uuid; sku_ text;
begin
 perform clt.actor();
 if request_key_ is null or jsonb_typeof(payload_) is distinct from 'object' or octet_length(payload_::text)>12000 then raise exception 'invalid_command';end if;
 case operation_
 when 'catalogue.draft' then k:=array['category','brand','warranty','name','sku','evidence','reason'];
 when 'catalogue.spec' then k:=array['subject','code','value','evidence','reason'];
 when 'catalogue.submit','identity.cancel','warehouse.approve','warehouse.cancel','quote.prepare','quote.approve','quote.convert' then k:=array['subject','reason'];
 when 'catalogue.review' then k:=array['subject','evidence','reason'];
 when 'warehouse.propose' then k:=array['subject','warehouse','evidence','reason'];
 when 'warehouse.revoke' then k:=array['subject','warehouse','reason'];
 when 'fulfillment.dispatch' then k:=array['subject','qty','reason'];
 when 'fulfillment.status' then k:=array['subject','target','reason'];
 when 'quote.request' then k:=array['organization','variant','qty','reason'];
 else raise exception 'unknown_operation';end case;
 if not payload_ ?& k or (select count(*) from jsonb_object_keys(payload_))<>cardinality(k) then raise exception 'invalid_fields';end if;
 reason_:=payload_->>'reason';evidence_:=payload_->>'evidence';target_:=payload_->>'target';
 if jsonb_typeof(payload_->'reason') is distinct from 'string' or length(trim(reason_)) not between 1 and 1000 then raise exception 'invalid_reason';end if;
 if 'evidence'=any(k) and (jsonb_typeof(payload_->'evidence') is distinct from 'string' or evidence_ !~ '^synthetic-[A-Za-z0-9_-]{1,80}$') then raise exception 'synthetic_evidence_required';end if;
 if 'subject'=any(k) then subject_:=(payload_->>'subject')::uuid;if subject_ is null then raise exception 'missing_subject';end if;end if;
 if 'qty'=any(k) then
  if jsonb_typeof(payload_->'qty') is distinct from 'number' or coalesce(payload_->>'qty','') !~ '^[0-9]{1,3}$' then raise exception 'invalid_quantity';end if;
  q:=(payload_->>'qty')::integer;if q not between 1 and 100 then raise exception 'invalid_quantity';end if;
 end if;
 -- Permission and object scope before replay.
 case operation_
 when 'catalogue.draft','catalogue.spec','catalogue.submit' then perform clt.require_permission('catalogue.manage');
 when 'catalogue.review' then perform clt.require_permission('catalogue.review');
 when 'identity.cancel','warehouse.propose','warehouse.approve','warehouse.cancel','warehouse.revoke' then perform clt.require_permission('roles.manage');
 when 'fulfillment.dispatch' then
  select o.warehouse_id into w from clt.order_items i join clt.orders o on o.id=i.order_id where i.id=subject_;perform clt.require_warehouse(w,'fulfillment.manage');
 when 'fulfillment.status' then
  select o.warehouse_id into w from clt.shipments s join clt.orders o on o.id=s.order_id where s.id=subject_;perform clt.require_warehouse(w,'fulfillment.manage');
  if target_ is null or target_ not in ('delivered','exception','dispatched') then raise exception 'invalid_shipment_target';end if;
 when 'quote.request' then org:=(payload_->>'organization')::uuid;v:=(payload_->>'variant')::uuid;perform clt.require_quote_member(org,array['owner','buyer']);
 when 'quote.prepare','quote.approve' then
  perform clt.require_permission(case when operation_='quote.prepare' then 'business.quote.prepare' else 'business.quote.approve' end);
  select organization_id into org from clt.business_quotes where id=subject_;
  perform 1 from clt.organizations where id=org and status='active' for share;
  if not found then raise exception 'active_quote_organization_required' using errcode='42501';end if;
 when 'quote.convert' then select organization_id into org from clt.business_quotes where id=subject_;perform clt.require_quote_member(org,array['owner','approver']);
 end case;
 fingerprint:=sha256(convert_to(payload_::text,'UTF8'));
 perform pg_advisory_xact_lock(hashtextextended(a::text||':controlled:'||request_key_::text,0));
 select * into old from clt.operation_receipts where actor_id=a and request_key=request_key_;
 if found then
  if row(old.operation,old.payload_hash) is distinct from row(operation_,fingerprint) then raise exception 'command_key_conflict';end if;return old.outcome;
 end if;
 case operation_
 when 'catalogue.draft' then
  if jsonb_typeof(payload_->'name') is distinct from 'string' or payload_->>'name' not like 'Synthetic %' or length(trim(payload_->>'name')) not between 11 and 120 or coalesce(payload_->>'sku','') !~ '^SYNTHETIC-[A-Z0-9-]{3,48}$' then raise exception 'synthetic_catalogue_required';end if;
  sku_:=payload_->>'sku';
  insert into clt.products(category_id,brand_id,slug,name) values((payload_->>'category')::uuid,(payload_->>'brand')::uuid,lower(sku_),trim(payload_->>'name')) returning id into pr;
  insert into clt.variants(product_id,sku,mpn,variant_name,warranty_policy_id,compatibility_required) values(pr,sku_,sku_,'Synthetic variant',(payload_->>'warranty')::uuid,true) returning id into v;
  insert into clt.catalogue_intakes(product_id,created_by,evidence_ref) values(pr,a,evidence_);
  outcome_:=jsonb_build_object('product',pr,'variant',v);rid:=pr;
 when 'catalogue.spec' then
  select p.id into strict pr from clt.variants x join clt.products p on p.id=x.product_id where x.id=subject_ and p.status='draft' for update of p;
  select * into strict intake from clt.catalogue_intakes where product_id=pr;
  if intake.created_by<>a then raise exception 'intake_maker_required' using errcode='42501';end if;
  select d.* into strict spec from clt.spec_definitions d join clt.required_specs rs on rs.spec_code=d.code join clt.products p on p.category_id=rs.category_id where p.id=pr and d.code=payload_->>'code';
  if jsonb_typeof(payload_->'value') is distinct from 'string' or length(trim(payload_->>'value')) not between 1 and 250 then raise exception 'invalid_spec';end if;
  if spec.value_kind='integer' and payload_->>'value' !~ '^-?[0-9]{1,12}$' or spec.value_kind='boolean' and payload_->>'value' not in ('true','false') then raise exception 'wrong_spec_type';end if;
  insert into clt.spec_values(variant_id,spec_code,text_value,int_value,bool_value,source_ref) values(subject_,spec.code,case when spec.value_kind='text' then trim(payload_->>'value') end,case when spec.value_kind='integer' then (payload_->>'value')::bigint end,case when spec.value_kind='boolean' then (payload_->>'value')::boolean end,evidence_)
   on conflict(variant_id,spec_code) do update set text_value=excluded.text_value,int_value=excluded.int_value,bool_value=excluded.bool_value,source_ref=excluded.source_ref;
  rid:=subject_;outcome_:=jsonb_build_object('status','recorded');
 when 'catalogue.submit' then
  if not exists(select 1 from clt.catalogue_intakes where product_id=subject_ and created_by=a) then raise exception 'intake_maker_required' using errcode='42501';end if;
  perform clt.product_transition(subject_,'under_review',reason_);rid:=subject_;outcome_:=jsonb_build_object('status','under_review');
 when 'catalogue.review' then
  perform 1 from clt.products where id=subject_ and status='under_review' for update;if not found then raise exception 'intake_not_under_review';end if;
  update clt.catalogue_intakes set reviewer_id=a,review_ref=evidence_ where product_id=subject_ and created_by<>a and reviewer_id is null;
  if not found then raise exception 'independent_intake_reviewer_required' using errcode='42501';end if;
  update clt.products set quality_verified=true where id=subject_;
  perform clt.product_transition(subject_,'approved',reason_);rid:=subject_;outcome_:=jsonb_build_object('status','approved');
 when 'identity.cancel' then
  select * into strict ap from clt.staff_appointments where id=subject_;
  perform pg_advisory_xact_lock(hashtextextended('staff-identity:'||ap.user_id::text,0));
  update clt.staff_appointments set status='cancelled' where id=subject_ and status='pending' and user_id<>a;
  if not found then raise exception 'pending_appointment_required';end if;rid:=subject_;outcome_:=jsonb_build_object('status','cancelled');
 when 'warehouse.propose' then
  w:=(payload_->>'warehouse')::uuid;
  perform pg_advisory_xact_lock(hashtextextended('staff-identity:'||subject_::text,0));
  perform clt.require_warehouse_candidate(subject_,w);
  if exists(select 1 from clt.warehouse_access where user_id=subject_ and warehouse_id=w) then raise exception 'already_assigned';end if;
  insert into clt.warehouse_access_requests(user_id,warehouse_id,requested_by,evidence_ref) values(subject_,w,a,evidence_) returning id into rid;
  outcome_:=jsonb_build_object('id',rid);
 when 'warehouse.approve','warehouse.cancel' then
  select * into strict ar from clt.warehouse_access_requests where id=subject_;
  perform pg_advisory_xact_lock(hashtextextended('staff-identity:'||ar.user_id::text,0));
  select * into strict ar from clt.warehouse_access_requests where id=subject_ for update;
  if ar.status<>'pending' or ar.user_id=a then raise exception 'pending_access_request_required' using errcode='42501';end if;
  if operation_='warehouse.approve' then
   if ar.requested_by=a then raise exception 'independent_access_approval_required' using errcode='42501';end if;
   perform clt.require_warehouse_candidate(ar.user_id,ar.warehouse_id);
   insert into clt.warehouse_access values(ar.warehouse_id,ar.user_id);
   update clt.warehouse_access_requests set status='approved',decided_by=a where id=subject_;st:='approved';
  else update clt.warehouse_access_requests set status='cancelled',decided_by=a where id=subject_;st:='cancelled';end if;
  rid:=subject_;outcome_:=jsonb_build_object('status',st);
 when 'warehouse.revoke' then
  w:=(payload_->>'warehouse')::uuid;
  if subject_=a or exists(select 1 from clt.staff_roles where user_id=subject_ and role_code='security_admin' and active) then raise exception 'invalid_access_revocation' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended('staff-identity:'||subject_::text,0));
  delete from clt.warehouse_access where user_id=subject_ and warehouse_id=w;
  if not found then raise exception 'assignment_not_found';end if;
  update clt.warehouse_access_requests set status='cancelled' where user_id=subject_ and warehouse_id=w and status='pending';
  rid:=subject_;outcome_:=jsonb_build_object('status','revoked');
 when 'fulfillment.dispatch' then
  rid:=clt.ship_item(subject_,q,'expansion:'||a::text||':'||request_key_::text);outcome_:=jsonb_build_object('id',rid,'status','dispatched');
 when 'fulfillment.status' then
  select * into strict shipment from clt.shipments where id=subject_ for update;
  if not ((shipment.status='dispatched' and target_ in ('delivered','exception')) or (shipment.status='exception' and target_='dispatched')) then raise exception 'invalid_shipment_transition';end if;
  update clt.shipments set status=target_ where id=subject_;rid:=subject_;outcome_:=jsonb_build_object('status',target_);
 when 'quote.request' then
  if not exists(select 1 from clt.variants x join clt.products p on p.id=x.product_id where x.id=v and x.enabled and p.status='published') then raise exception 'variant_unavailable';end if;
  insert into clt.business_quotes(organization_id,requested_by,status) values(org,a,'requested') returning id into rid;
  insert into clt.business_quote_items values(rid,v,q);outcome_:=jsonb_build_object('id',rid,'status','requested');
 when 'quote.prepare' then
  select * into strict bq from clt.business_quotes where id=subject_ for update;
  if bq.status<>'requested' or bq.requested_by=a or not exists(select 1 from clt.organizations where id=bq.organization_id and status='active') then raise exception 'quote_not_eligible';end if;
  select qi.variant_id,qi.qty,x.sku into strict v,q,sku_ from clt.business_quote_items qi join clt.variants x on x.id=qi.variant_id join clt.products p on p.id=x.product_id where qi.quote_id=subject_ and x.enabled and p.status='published' for share of x,p;
  select pp.* into strict price_row from clt.prices pp join clt.sales_availability sa on sa.variant_id=pp.variant_id and sa.market=pp.market and sa.channel=pp.channel join clt.channels ch on ch.code=pp.channel join clt.markets m on m.code=pp.market where pp.variant_id=v and pp.market='NG' and pp.channel='business' and pp.currency='NGN' and pp.amount_minor>0 and pp.valid_from<=now() and pp.valid_until>now() and sa.enabled and ch.enabled and m.enabled for share of sa,ch,m;
  insert into clt.business_quote_terms(quote_id,price_id,variant_id,sku,qty,unit_minor,currency,tax_bps,valid_until,prepared_by) values(subject_,price_row.id,v,sku_,q,price_row.amount_minor,'NGN',price_row.tax_bps,least(price_row.valid_until,now()+interval '24 hours'),a);
  rid:=subject_;outcome_:=jsonb_build_object('status','prepared');
 when 'quote.approve' then
  select * into strict bq from clt.business_quotes where id=subject_ for update;
  select * into strict terms from clt.business_quote_terms where quote_id=subject_;
  if bq.status<>'requested' or a in (bq.requested_by,terms.prepared_by) or terms.valid_until<=now() or not exists(select 1 from clt.organizations where id=bq.organization_id and status='active') then raise exception 'independent_valid_quote_required' using errcode='42501';end if;
  perform 1 from clt.prices pp join clt.variants x on x.id=pp.variant_id join clt.products p on p.id=x.product_id join clt.sales_availability sa on sa.variant_id=x.id and sa.market=pp.market and sa.channel=pp.channel join clt.channels ch on ch.code=pp.channel join clt.markets m on m.code=pp.market where pp.id=terms.price_id and pp.valid_from<=now() and pp.valid_until>now() and x.enabled and p.status='published' and sa.enabled and ch.enabled and m.enabled for share of x,p,sa,ch,m; if not found then raise exception 'quote_price_unavailable';end if;
  update clt.business_quotes set status='quoted',reviewed_by=a where id=subject_;rid:=subject_;outcome_:=jsonb_build_object('status','quoted');
 when 'quote.convert' then
  select * into strict bq from clt.business_quotes where id=subject_ for update;
  select * into strict terms from clt.business_quote_terms where quote_id=subject_;
  if bq.status<>'quoted' or bq.reviewed_by is null or a in (bq.requested_by,terms.prepared_by,bq.reviewed_by) or terms.valid_until<=now() then raise exception 'quote_conversion_not_eligible' using errcode='42501';end if;
  perform 1 from clt.prices pp join clt.variants x on x.id=pp.variant_id join clt.products p on p.id=x.product_id join clt.sales_availability sa on sa.variant_id=x.id and sa.market=pp.market and sa.channel=pp.channel join clt.channels ch on ch.code=pp.channel join clt.markets m on m.code=pp.market where pp.id=terms.price_id and pp.valid_from<=now() and pp.valid_until>now() and x.enabled and p.status='published' and sa.enabled and ch.enabled and m.enabled for share of x,p,sa,ch,m; if not found then raise exception 'quote_price_unavailable';end if;
  insert into clt.carts(user_id,organization_id,market) values(a,bq.organization_id,'NG') returning id into cart_;
  insert into clt.cart_items values(cart_,terms.variant_id,terms.qty);
  insert into clt.business_quote_carts(quote_id,cart_id,converted_by) values(subject_,cart_,a);rid:=subject_;outcome_:=jsonb_build_object('status','cart_draft','cart',cart_);
 end case;
 perform clt.audit_act(operation_,split_part(operation_,'.',1),rid,request_key_::text,reason_);
 insert into clt.operation_receipts(actor_id,request_key,operation,payload_hash,outcome) values(a,request_key_,operation_,fingerprint,outcome_);
 return outcome_;
end $$;
revoke all on function clt.execute_expansion_operation(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function clt.execute_expansion_operation(text,uuid,jsonb) to authenticated;
create function api.submit_expansion_operation(operation text,request_key uuid,payload jsonb) returns jsonb language sql security invoker set search_path='' as $$ select clt.execute_expansion_operation(operation,request_key,payload) $$;
revoke all on function api.submit_expansion_operation(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function api.submit_expansion_operation(text,uuid,jsonb) to authenticated;

-- Explicit bounded read DTOs. No provider refs, addresses, evidence content,
-- private contact or factor ID.
create function clt.expansion_queue() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a uuid:=clt.actor(); r jsonb:='{}'::jsonb;
begin
 if clt.has_permission('catalogue.manage') or clt.has_permission('catalogue.review') then
  r:=r||jsonb_build_object('intakes',coalesce((select jsonb_agg(to_jsonb(x)) from (select p.id,p.name,p.status,v.id variant,v.sku,ci.created_by=a made_by_you from clt.catalogue_intakes ci join clt.products p on p.id=ci.product_id join clt.variants v on v.product_id=p.id order by p.name,p.id limit 31)x),'[]'::jsonb),
  'specs',coalesce((select jsonb_agg(to_jsonb(x)) from (select v.id variant,rs.spec_code code,d.value_kind,coalesce(s.text_value,s.int_value::text,s.bool_value::text) value from clt.catalogue_intakes ci join clt.products p on p.id=ci.product_id join clt.variants v on v.product_id=p.id join clt.required_specs rs on rs.category_id=p.category_id join clt.spec_definitions d on d.code=rs.spec_code left join clt.spec_values s on s.variant_id=v.id and s.spec_code=rs.spec_code where p.status in ('draft','under_review') order by p.id,rs.spec_code limit 91)x),'[]'::jsonb),
  'categories',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,name from clt.categories order by name,id limit 31)x),'[]'::jsonb),
  'brands',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,name from clt.brands order by name,id limit 31)x),'[]'::jsonb),
  'warranties',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,issuer_kind,term_days from clt.warranty_policies order by id limit 31)x),'[]'::jsonb));
 end if;
 if clt.has_permission('roles.manage') then
  r:=r||jsonb_build_object('warehouse_requests',coalesce((select jsonb_agg(to_jsonb(x)) from (select t.id,t.user_id,t.warehouse_id,w.name warehouse,t.status,t.requested_by=a made_by_you from clt.warehouse_access_requests t join clt.warehouses w on w.id=t.warehouse_id order by t.created_at desc,t.id limit 31)x),'[]'::jsonb),
  'governed_staff',coalesce((select jsonb_agg(to_jsonb(x)) from (select b.user_id id from clt.staff_identity_bindings b where b.status='active' and not exists(select 1 from clt.staff_roles sr where sr.user_id=b.user_id and sr.role_code='security_admin' and sr.active) order by b.user_id limit 31)x),'[]'::jsonb),
  'locations',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,name from clt.warehouses where enabled and market='NG' order by name,id limit 31)x),'[]'::jsonb),
  'assignments',coalesce((select jsonb_agg(to_jsonb(x)) from (select wa.user_id id,wa.warehouse_id,w.name warehouse from clt.warehouse_access wa join clt.warehouses w on w.id=wa.warehouse_id join clt.staff_identity_bindings b on b.user_id=wa.user_id where b.status='active' order by wa.user_id,wa.warehouse_id limit 31)x),'[]'::jsonb));
 end if;
 if clt.has_permission('fulfillment.manage') then
  r:=r||jsonb_build_object('ready_items',coalesce((select jsonb_agg(to_jsonb(x)) from (select i.id,i.sku_snapshot sku,o.id order_id,o.method,res.remaining,w.name warehouse from clt.order_items i join clt.orders o on o.id=i.order_id join clt.reservations res on res.order_item_id=i.id join clt.warehouses w on w.id=o.warehouse_id join clt.warehouse_access wa on wa.warehouse_id=w.id and wa.user_id=a where w.enabled and o.payment_status='captured' and res.status='committed' order by o.created_at,i.id limit 31)x),'[]'::jsonb),
  'shipments',coalesce((select jsonb_agg(to_jsonb(x)) from (select s.id,s.qty,s.status,i.sku_snapshot sku,o.method,w.name warehouse from clt.shipments s join clt.order_items i on i.id=s.order_item_id join clt.orders o on o.id=s.order_id join clt.warehouses w on w.id=o.warehouse_id join clt.warehouse_access wa on wa.warehouse_id=w.id and wa.user_id=a where w.enabled order by s.created_at desc,s.id limit 31)x),'[]'::jsonb));
 end if;
 if clt.has_permission('business.quote.prepare') or clt.has_permission('business.quote.approve') then
  r:=r||jsonb_build_object('staff_quotes',coalesce((select jsonb_agg(to_jsonb(x)) from (select b.id,b.status,g.name organization,qi.qty,v.sku,(t.quote_id is not null) prepared,coalesce(t.prepared_by=a,false) made_by_you,t.unit_minor::text unit_minor from clt.business_quotes b join clt.organizations g on g.id=b.organization_id join clt.business_quote_items qi on qi.quote_id=b.id join clt.variants v on v.id=qi.variant_id left join clt.business_quote_terms t on t.quote_id=b.id where g.status='active' order by b.created_at desc,b.id limit 31)x),'[]'::jsonb));
 end if;
 if r='{}'::jsonb then raise exception 'expansion_queue_denied' using errcode='42501';end if;
 return r;
end $$;
create function clt.business_queue() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a uuid:=clt.actor();begin
 return jsonb_build_object(
 'organizations',coalesce((select jsonb_agg(to_jsonb(x)) from (select g.id,g.name,m.membership_role from clt.memberships m join clt.organizations g on g.id=m.organization_id where m.user_id=a and m.active and g.status='active' order by g.name,g.id limit 31)x),'[]'::jsonb),
 'quotes',coalesce((select jsonb_agg(to_jsonb(x)) from (select b.id,b.status,g.name organization,qi.qty,v.sku,m.membership_role,b.requested_by=a requested_by_you,case when b.status='quoted' then t.unit_minor::text end unit_minor,case when b.status='quoted' then t.valid_until end valid_until,coalesce(b.status='quoted' and t.valid_until<=now(),false) expired,(bc.cart_id is not null) converted from clt.business_quotes b join clt.organizations g on g.id=b.organization_id join clt.memberships m on m.organization_id=g.id and m.user_id=a and m.active join clt.business_quote_items qi on qi.quote_id=b.id join clt.variants v on v.id=qi.variant_id left join clt.business_quote_terms t on t.quote_id=b.id left join clt.business_quote_carts bc on bc.quote_id=b.id where g.status='active' order by b.created_at desc,b.id limit 31)x),'[]'::jsonb));
end $$;
create function api.expansion_queue() returns jsonb language sql stable security invoker set search_path='' as $$select clt.expansion_queue()$$;
create function api.business_queue() returns jsonb language sql stable security invoker set search_path='' as $$select clt.business_queue()$$;
revoke all on function clt.expansion_queue(),clt.business_queue(),api.expansion_queue(),api.business_queue() from public,anon,authenticated,service_role;
grant execute on function clt.expansion_queue(),clt.business_queue(),api.expansion_queue(),api.business_queue() to authenticated;
-- Exposed capabilities preserve all existing keys.
create or replace function clt.staff_capabilities() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('catalogue_submit',clt.has_permission('catalogue.manage'),'catalogue_review',clt.has_permission('catalogue.review'),'procurement_create',clt.has_permission('procurement.create'),'procurement_approve',clt.has_permission('procurement.approve'),'inventory_receive',clt.has_permission('inventory.receive'),'inventory_inspect',clt.has_permission('inventory.inspect'),'finance_reconcile',clt.has_permission('finance.reconcile'),'roles_manage',clt.has_permission('roles.manage'),'care_manage',clt.has_permission('care.manage'),'refund_request',clt.has_permission('refunds.request'),'refund_approve',clt.has_permission('refunds.approve'),'fulfillment_manage',clt.has_permission('fulfillment.manage'),'quote_prepare',clt.has_permission('business.quote.prepare'),'quote_approve',clt.has_permission('business.quote.approve'))
$$;
commit;

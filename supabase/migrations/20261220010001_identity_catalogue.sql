-- Genesis-004 candidate: private transactional schema; API exposes read views only.
begin;
-- Never change the migration owner's global default function ACL.
create schema clt;
create schema api;
revoke all on schema clt, api from public, anon, authenticated, service_role;
grant usage on schema api, clt to anon, authenticated;
grant usage on schema clt to service_role;
alter default privileges in schema clt revoke all on tables from public, anon, authenticated, service_role;
alter default privileges in schema clt revoke execute on functions from public, anon, authenticated, service_role;
alter default privileges in schema api revoke all on tables from public, anon, authenticated, service_role;
alter default privileges in schema api revoke execute on functions from public, anon, authenticated, service_role;

create table clt.profiles (
 user_id uuid primary key references auth.users(id) on delete restrict,
 status text not null default 'active' check(status in ('active','suspended','closed')),
 created_at timestamptz not null default now()
);
create table clt.organizations (
 id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 1 and 180),
 status text not null default 'pending' check(status in ('pending','active','suspended')),
 created_at timestamptz not null default now()
);
create table clt.memberships (
 organization_id uuid not null references clt.organizations, user_id uuid not null references clt.profiles,
 membership_role text not null check(membership_role in ('owner','member','buyer','approver')),
 active boolean not null default false, primary key(organization_id,user_id)
);
create index memberships_user on clt.memberships(user_id,organization_id);
create table clt.roles (code text primary key);
create table clt.permissions (code text primary key);
create table clt.role_permissions (role_code text references clt.roles, permission_code text references clt.permissions,primary key(role_code,permission_code));
create table clt.staff_roles (
 user_id uuid references clt.profiles, role_code text references clt.roles,
 active boolean not null default true, primary key(user_id,role_code)
);
create table clt.audit_events (
 id uuid primary key default gen_random_uuid(), actor uuid references clt.profiles,
 actor_kind text not null check(actor_kind in ('user','integration','system')),
 action text not null,target_kind text not null,target_id uuid, correlation_id text not null,
 reason text not null default '', detail jsonb not null default '{}', happened_at timestamptz not null default clock_timestamp()
);
create index audit_target on clt.audit_events(target_kind,target_id,happened_at desc);
create table clt.outbox (
 id uuid primary key default gen_random_uuid(), event_type text not null, aggregate_id uuid not null,
 dedupe_key text not null unique, payload jsonb not null default '{}', created_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','delivered','dead_letter')),
 attempts integer not null default 0 check(attempts>=0)
);
create function clt.immutable() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'append_only' using errcode='55000'; end $$;
create trigger audit_immutable before update or delete on clt.audit_events for each row execute function clt.immutable();
create function clt.active_user() returns uuid language sql stable security definer set search_path='' as $$
 select p.user_id from clt.profiles p where p.user_id=(select auth.uid()) and p.status='active'
$$;
create function clt.actor() returns uuid language plpgsql stable security definer set search_path='' as $$
declare a uuid:=clt.active_user(); begin if a is null then raise exception 'active_account_required' using errcode='42501'; end if; return a; end $$;
create function clt.member_of(o uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from clt.memberships m join clt.organizations g on g.id=m.organization_id where m.organization_id=o and m.user_id=clt.active_user() and m.active and g.status='active')
$$;
-- Staff authorization checks live assignment, active profile, AAL2 and a still-live Auth session.
create function clt.has_permission(p text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((auth.jwt()->>'aal')='aal2',false)
 and exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=clt.active_user() and (s.not_after is null or s.not_after>now()))
 and exists(select 1 from clt.staff_roles r join clt.role_permissions rp on rp.role_code=r.role_code where r.user_id=clt.active_user() and r.active and rp.permission_code=p)
$$;
create function clt.require_permission(p text) returns uuid language plpgsql stable security definer set search_path='' as $$
begin if not clt.has_permission(p) then raise exception 'permission_denied: %',p using errcode='42501';end if;return clt.actor();end $$;
create function clt.audit_act(action_ text,kind text,target uuid,correlation text,reason_ text default '',detail_ jsonb default '{}',actor_kind_ text default 'user') returns void
language sql security definer set search_path='' as $$
 insert into clt.audit_events(actor,actor_kind,action,target_kind,target_id,correlation_id,reason,detail)
 values(case when actor_kind_='user' then clt.actor() else null end,actor_kind_,action_,kind,target,correlation,reason_,detail_)
$$;
create function clt.ensure_profile() returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid(); begin
 if a is null then raise exception 'authentication_required' using errcode='42501';end if;
 insert into clt.profiles(user_id) values(a) on conflict do nothing;
 return clt.actor();
end $$;
create function clt.set_staff_role(target uuid,role_ text,active_ boolean,reason_ text) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.require_permission('roles.manage');begin
 if a=target or length(trim(reason_))=0 then raise exception 'self_assignment_or_missing_reason' using errcode='42501';end if;
 insert into clt.staff_roles values(target,role_,active_) on conflict(user_id,role_code) do update set active=excluded.active;
 perform clt.audit_act('role.change','profile',target,gen_random_uuid()::text,reason_,jsonb_build_object('role',role_,'active',active_));
end $$;
insert into clt.roles values ('catalogue_editor'),('catalogue_reviewer'),('catalogue_publisher'),('pricing_officer'),('procurement_officer'),('procurement_approver'),('warehouse_operator'),('qa_officer'),('fulfillment_operator'),('care_agent'),('finance_officer'),('finance_approver'),('security_admin'),('auditor');
insert into clt.permissions values ('catalogue.manage'),('catalogue.review'),('catalogue.publish'),('compatibility.verify'),('pricing.manage'),('procurement.create'),('procurement.approve'),('inventory.receive'),('inventory.inspect'),('inventory.adjust'),('fulfillment.manage'),('care.manage'),('refunds.request'),('refunds.approve'),('finance.reconcile'),('roles.manage'),('audit.read');
insert into clt.role_permissions values
 ('catalogue_editor','catalogue.manage'),('catalogue_reviewer','catalogue.review'),('catalogue_reviewer','compatibility.verify'),('catalogue_publisher','catalogue.publish'),('pricing_officer','pricing.manage'),('procurement_officer','procurement.create'),('procurement_approver','procurement.approve'),('warehouse_operator','inventory.receive'),('qa_officer','inventory.inspect'),('qa_officer','inventory.adjust'),('fulfillment_operator','fulfillment.manage'),('care_agent','care.manage'),('finance_officer','refunds.request'),('finance_officer','finance.reconcile'),('finance_approver','refunds.approve'),('security_admin','roles.manage'),('auditor','audit.read');

create table clt.currencies (code text primary key check(code ~ '^[A-Z]{3}$'), exponent smallint not null check(exponent between 0 and 3));
create table clt.markets (code text primary key check(code ~ '^[A-Z]{2}$'), currency text not null references clt.currencies, enabled boolean not null default false, unique(code,currency));
create table clt.channels (code text primary key, enabled boolean not null default false);
insert into clt.currencies values ('NGN',2);
insert into clt.markets values ('NG','NGN',false);
insert into clt.channels values ('retail',false),('wholesale',false),('business',false);
create table clt.departments (id uuid primary key default gen_random_uuid(), slug text unique not null, name text not null);
create table clt.categories (
 id uuid primary key default gen_random_uuid(), department_id uuid not null references clt.departments,
 parent_id uuid, slug text not null, name text not null, unique(department_id,slug), unique(id,department_id),
 foreign key(parent_id,department_id) references clt.categories(id,department_id),
 check(parent_id is distinct from id)
);
create index category_parent on clt.categories(parent_id);
insert into clt.departments(slug,name) values ('mobile','Mobile'),('power','Power'),('audio','Audio'),('computing','Computing'),('smart','Smart'),('gaming','Gaming'),('creator','Creator'),('connect','Connect'),('essentials','Essentials');
create table clt.manufacturers (id uuid primary key default gen_random_uuid(), name text unique not null);
create table clt.brands (id uuid primary key default gen_random_uuid(), manufacturer_id uuid references clt.manufacturers, name text unique not null);
create table clt.product_families (id uuid primary key default gen_random_uuid(),brand_id uuid not null references clt.brands,name text not null,unique(brand_id,name));
create table clt.warranty_policies (
 id uuid primary key default gen_random_uuid(), issuer_kind text not null check(issuer_kind in ('manufacturer','supplier','cletran')),
 term_days integer not null check(term_days between 0 and 3650), terms text not null, revision integer not null check(revision>0), unique(id,revision)
);
create table clt.products (
 id uuid primary key default gen_random_uuid(), category_id uuid not null references clt.categories,
 brand_id uuid not null references clt.brands, family_id uuid references clt.product_families,
 slug text unique not null, name text not null, description text not null default '',
 status text not null default 'draft' check(status in ('draft','under_review','approved','published','suspended','archived')),
 approved_by uuid references clt.profiles, published_at timestamptz, quality_verified boolean not null default false
);
create index products_category on clt.products(category_id,status);
create table clt.variants (
 id uuid primary key default gen_random_uuid(),product_id uuid not null references clt.products,sku text unique not null,
 mpn text not null,barcode text unique, variant_name text not null, warranty_policy_id uuid not null references clt.warranty_policies,
 compatibility_required boolean not null default false, enabled boolean not null default true, unique(product_id,mpn,variant_name)
);
create index variants_product on clt.variants(product_id);
create table clt.spec_definitions (code text primary key, name text not null, value_kind text not null check(value_kind in ('text','integer','boolean')), unit text);
create table clt.required_specs (category_id uuid references clt.categories,spec_code text references clt.spec_definitions, primary key(category_id,spec_code));
create table clt.spec_values (
 variant_id uuid references clt.variants,spec_code text references clt.spec_definitions,
 text_value text,int_value bigint,bool_value boolean, source_ref text not null,
 primary key(variant_id,spec_code),check(num_nonnulls(text_value,int_value,bool_value)=1)
);
create table clt.product_media (id uuid primary key default gen_random_uuid(),variant_id uuid not null references clt.variants,object_path text not null unique,alt_text text not null,approved boolean not null default false, sort_order integer not null default 0);
create table clt.product_documents (id uuid primary key default gen_random_uuid(),variant_id uuid not null references clt.variants,evidence_type text not null,private_path text not null, verified_at timestamptz);
create table clt.collections (id uuid primary key default gen_random_uuid(),name text not null,slug text unique not null);
create table clt.collection_items (collection_id uuid references clt.collections,variant_id uuid references clt.variants,primary key(collection_id,variant_id));
create table clt.product_relationships (variant_id uuid references clt.variants,related_variant_id uuid references clt.variants,kind text not null check(kind in ('related','bundle_component','replacement')),quantity integer not null default 1 check(quantity>0),primary key(variant_id,related_variant_id,kind),check(variant_id<>related_variant_id));
create table clt.sales_availability (variant_id uuid references clt.variants,market text references clt.markets,channel text references clt.channels,enabled boolean not null default false,primary key(variant_id,market,channel));

create table clt.device_manufacturers (id uuid primary key default gen_random_uuid(),name text unique not null);
create table clt.device_families (id uuid primary key default gen_random_uuid(),manufacturer_id uuid not null references clt.device_manufacturers,name text not null,unique(manufacturer_id,name));
create table clt.devices (
 id uuid primary key default gen_random_uuid(),family_id uuid not null references clt.device_families,
 model text not null,generation text not null,region text not null,connector text,protocol text,required_watts integer check(required_watts>0),
 wireless text, height_mm integer check(height_mm>0), width_mm integer check(width_mm>0), depth_mm integer check(depth_mm>0),
 unique(family_id,model,generation,region)
);
create table clt.accessory_capabilities (
 variant_id uuid primary key references clt.variants, connector text,protocol text,max_watts integer check(max_watts>0),wireless text,
 exact_device_id uuid references clt.devices
);
create table clt.compatibility_evidence (
 id uuid primary key default gen_random_uuid(),variant_id uuid not null references clt.variants,device_id uuid not null references clt.devices,
 feature text not null check(feature in ('charging','physical_fit','wireless')), conclusion text not null check(conclusion in ('verified_compatible','limitations','incompatible','unverified')),
 source_ref text not null check(length(trim(source_ref))>0), reviewed_by uuid references clt.profiles, reviewed_at timestamptz, revision integer not null check(revision>0),
 unique(variant_id,device_id,feature,revision),check(conclusion='unverified' or (reviewed_by is not null and reviewed_at is not null))
);
create index compatibility_lookup on clt.compatibility_evidence(variant_id,device_id,feature,revision desc);
create function clt.evaluate_compatibility(v uuid,d uuid,feature_ text) returns text language plpgsql stable set search_path='' as $$
declare cap clt.accessory_capabilities%rowtype; dev clt.devices%rowtype; e text;
begin
 select * into cap from clt.accessory_capabilities where variant_id=v; select * into dev from clt.devices where id=d;
 if cap.variant_id is null or dev.id is null then return 'unverified';end if;
 select conclusion into e from clt.compatibility_evidence where variant_id=v and device_id=d and feature=feature_ order by revision desc limit 1;
 if e='incompatible' then return e;end if;
 if feature_='physical_fit' then
  if cap.exact_device_id is not null and cap.exact_device_id<>d then return 'incompatible';end if;
  if cap.exact_device_id is null then return 'unverified';end if;
 elsif feature_='charging' then
  if cap.connector is null or dev.connector is null then return 'unverified';end if;
  if cap.connector<>dev.connector then return 'incompatible';end if;
  if cap.protocol is null or dev.protocol is null or cap.max_watts is null or dev.required_watts is null then return 'unverified';end if;
  if cap.protocol<>dev.protocol or cap.max_watts<dev.required_watts then return 'limitations';end if;
 elsif feature_='wireless' then
  if cap.wireless is null or dev.wireless is null then return 'unverified';end if;
  if cap.wireless<>dev.wireless then return 'incompatible';end if;
 else return 'unverified';end if;
 return coalesce(e,'unverified');
end $$;
create function clt.record_compatibility(v uuid,d uuid,feature_ text,conclusion_ text,source_ text) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.require_permission('compatibility.verify'); e uuid; revision_ int;
begin
 perform 1 from clt.variants where id=v for update;
 select coalesce(max(revision),0)+1 into revision_ from clt.compatibility_evidence where variant_id=v and device_id=d and feature=feature_;
 insert into clt.compatibility_evidence(variant_id,device_id,feature,conclusion,source_ref,reviewed_by,reviewed_at,revision)
 values(v,d,feature_,conclusion_,source_,a,now(),revision_) returning id into e;
 perform clt.audit_act('compatibility.review','variant',v,e::text,'',jsonb_build_object('device',d,'feature',feature_,'conclusion',conclusion_));
 return e;
end $$;
-- Explicit object-level closure; per-schema defaults cannot revoke global PUBLIC EXECUTE.
revoke all on all functions in schema clt,api from public,anon,authenticated,service_role;
commit;

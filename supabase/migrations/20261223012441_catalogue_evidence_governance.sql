begin;
-- Synthetic-only, append-only internal evidence register. It never populates
-- product_media, product_documents, compatibility_evidence or publication.
create table clt.catalogue_evidence_versions (
 id uuid primary key default gen_random_uuid(),
 variant_id uuid not null references clt.variants,
 kind text not null check(kind in ('source','media','compatibility')),
 device_id uuid references clt.devices,
 feature text check(feature in ('charging','physical_fit','wireless')),
 claim text not null,
 revision integer not null check(revision between 1 and 1000000),
 synthetic_reference text not null check(synthetic_reference ~ '^synthetic-[A-Za-z0-9_-]{1,80}$'),
 maker_id uuid not null references clt.profiles,
 created_at timestamptz not null default clock_timestamp(),
 unique nulls not distinct(variant_id,kind,device_id,feature,revision),
 check((kind='source' and device_id is null and feature is null and claim in ('manufacturer_reference','supplier_reference'))
    or (kind='media' and device_id is null and feature is null and claim='illustrative_media')
    or (kind='compatibility' and device_id is not null and feature is not null and claim in ('compatible','limited','incompatible','unverified')))
);
create index catalogue_evidence_device on clt.catalogue_evidence_versions(device_id);
create index catalogue_evidence_maker on clt.catalogue_evidence_versions(maker_id);
create table clt.catalogue_evidence_decisions (
 version_id uuid not null references clt.catalogue_evidence_versions,
 action text not null check(action in ('review','revoke')),
 decision text not null,
 checker_id uuid not null references clt.profiles,
 reason_ref text not null check(reason_ref ~ '^synthetic-[A-Za-z0-9_-]{1,80}$'),
 created_at timestamptz not null default clock_timestamp(),
 primary key(version_id,action),
 check((action='review' and decision in ('approved','rejected')) or (action='revoke' and decision='revoked'))
);
create index catalogue_evidence_checker on clt.catalogue_evidence_decisions(checker_id);
do $$ declare t text;begin
 foreach t in array array['catalogue_evidence_versions','catalogue_evidence_decisions'] loop
  execute format('alter table clt.%I enable row level security',t);
  execute format('revoke all on clt.%I from public,anon,authenticated,service_role',t);
  execute format('create trigger cletran_activation_guard before insert or update or delete or truncate on clt.%I for each statement execute function clt.enforce_write_activation()',t);
  execute format('create trigger evidence_append_only before update or delete on clt.%I for each row execute function clt.immutable()',t);
 end loop;
end $$;
-- Both commands and queue use the same explicit governed-intake boundary.
-- Authoritative commercial data, files, rights and compatibility remain untouched.
create function clt.execute_evidence_operation(operation_ text,request_key_ uuid,payload_ jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.require_live_session(); old clt.operation_receipts%rowtype;
 v uuid; d uuid; feature_ text; kind_ text; claim_ text; ref_ text; reason_ text;
 subject_ uuid; verdict text; k text[]; maker uuid; latest integer;
 ev clt.catalogue_evidence_versions%rowtype; fingerprint bytea; outcome_ jsonb;
begin
 perform clt.actor();
 if request_key_ is null or jsonb_typeof(payload_) is distinct from 'object' or octet_length(payload_::text)>4000 then raise exception 'invalid_evidence_command';end if;
 case operation_
 when 'evidence.create' then k:=array['variant','kind','device','feature','claim','reference','reason'];
 when 'evidence.review' then k:=array['subject','decision','reason'];
 when 'evidence.revoke' then k:=array['subject','reason'];
 else raise exception 'invalid_evidence_operation';end case;
 if not payload_ ?& k or (select count(*) from jsonb_object_keys(payload_))<>cardinality(k) then raise exception 'invalid_evidence_fields';end if;
 reason_:=payload_->>'reason';
 if jsonb_typeof(payload_->'reason') is distinct from 'string' or coalesce(reason_,'') !~ '^synthetic-[A-Za-z0-9_-]{1,80}$' then raise exception 'synthetic_reason_required';end if;
 if operation_='evidence.create' then
  perform clt.require_permission('catalogue.manage');
  if jsonb_typeof(payload_->'variant') is distinct from 'string' or coalesce(payload_->>'variant','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then raise exception 'invalid_variant';end if;
  v:=(payload_->>'variant')::uuid;kind_:=payload_->>'kind';claim_:=payload_->>'claim';ref_:=payload_->>'reference';
  if jsonb_typeof(payload_->'kind') is distinct from 'string' or jsonb_typeof(payload_->'claim') is distinct from 'string' or jsonb_typeof(payload_->'reference') is distinct from 'string' or coalesce(ref_,'') !~ '^synthetic-[A-Za-z0-9_-]{1,80}$' then raise exception 'invalid_synthetic_reference';end if;
  if kind_='compatibility' then
   if jsonb_typeof(payload_->'device') is distinct from 'string' or coalesce(payload_->>'device','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or jsonb_typeof(payload_->'feature') is distinct from 'string' then raise exception 'invalid_feature_scope';end if;
   d:=(payload_->>'device')::uuid;feature_:=payload_->>'feature';
   if feature_ not in ('charging','physical_fit','wireless') or claim_ not in ('compatible','limited','incompatible','unverified') or not exists(select 1 from clt.devices where id=d and region='NG') then raise exception 'invalid_feature_scope';end if;
  elsif kind_ in ('source','media') then
   if jsonb_typeof(payload_->'device') is distinct from 'null' or jsonb_typeof(payload_->'feature') is distinct from 'null' or (kind_='source' and claim_ not in ('manufacturer_reference','supplier_reference')) or (kind_='media' and claim_<>'illustrative_media') then raise exception 'invalid_evidence_scope';end if;
  else raise exception 'invalid_evidence_kind';end if;
 else
  perform clt.require_permission('catalogue.review');
  if jsonb_typeof(payload_->'subject') is distinct from 'string' or coalesce(payload_->>'subject','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then raise exception 'invalid_evidence_subject';end if;
  subject_:=(payload_->>'subject')::uuid;
  select * into ev from clt.catalogue_evidence_versions where id=subject_;
  if not found or ev.maker_id=a then raise exception 'independent_checker_required' using errcode='42501';end if;
  v:=ev.variant_id;kind_:=ev.kind;d:=ev.device_id;feature_:=ev.feature;
  if kind_='compatibility' then perform clt.require_permission('compatibility.verify');end if;
  verdict:=case when operation_='evidence.revoke' then 'revoked' else payload_->>'decision' end;
  if operation_='evidence.review' and (jsonb_typeof(payload_->'decision') is distinct from 'string' or verdict not in ('approved','rejected')) then raise exception 'invalid_evidence_decision';end if;
 end if;
 -- The exact variant row serializes new versions and decisions together.
 select ci.created_by into maker from clt.variants x join clt.products p on p.id=x.product_id join clt.catalogue_intakes ci on ci.product_id=p.id
 where x.id=v and x.enabled and p.status in ('draft','under_review','approved') for update of x;
 if not found or (operation_='evidence.create' and maker<>a) then raise exception 'governed_variant_scope_denied' using errcode='42501';end if;
 -- Scope and current authority are checked before replay, just like other commands.
 fingerprint:=sha256(convert_to(payload_::text,'UTF8'));
 perform pg_advisory_xact_lock(hashtextextended(a::text||':controlled:'||request_key_::text,0));
 select * into old from clt.operation_receipts where actor_id=a and request_key=request_key_;
 if found then
  if row(old.operation,old.payload_hash) is distinct from row(operation_,fingerprint) then raise exception 'command_key_conflict';end if;
  return old.outcome;
 end if;
 select coalesce(max(revision),0) into latest from clt.catalogue_evidence_versions where variant_id=v and kind=kind_ and device_id is not distinct from d and feature is not distinct from feature_;
 if operation_='evidence.create' then
  insert into clt.catalogue_evidence_versions(variant_id,kind,device_id,feature,claim,revision,synthetic_reference,maker_id)
  values(v,kind_,d,feature_,claim_,latest+1,ref_,a) returning id into subject_;
  outcome_:=jsonb_build_object('id',subject_,'revision',latest+1,'state','pending');
 else
  if ev.revision<>latest then raise exception 'superseded_evidence';end if;
  if operation_='evidence.review' then
   if exists(select 1 from clt.catalogue_evidence_decisions where version_id=subject_) then raise exception 'evidence_already_decided';end if;
   insert into clt.catalogue_evidence_decisions values(subject_,'review',verdict,a,reason_,clock_timestamp());
  else
   if not exists(select 1 from clt.catalogue_evidence_decisions where version_id=subject_ and action='review' and decision='approved') or exists(select 1 from clt.catalogue_evidence_decisions where version_id=subject_ and action='revoke') then raise exception 'evidence_not_revocable';end if;
   insert into clt.catalogue_evidence_decisions values(subject_,'revoke','revoked',a,reason_,clock_timestamp());
  end if;
  outcome_:=jsonb_build_object('id',subject_,'revision',ev.revision,'state',verdict);
 end if;
 perform clt.audit_act(operation_,'catalogue_evidence_version',subject_,request_key_::text,reason_,jsonb_build_object('kind',kind_,'variant',v,'synthetic',true));
 insert into clt.operation_receipts(actor_id,request_key,operation,payload_hash,outcome) values(a,request_key_,operation_,fingerprint,outcome_);
 return outcome_;
end $$;
-- Strictly bounded, current-version-only queue. A newer version always begins
-- pending, so superseded approval cannot carry forward. No file paths, actor IDs,
-- customer details or provider secrets leave the database.
create function clt.catalogue_evidence_queue() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a uuid:=clt.actor(); can_make boolean:=clt.has_permission('catalogue.manage'); can_check boolean:=clt.has_permission('catalogue.review'); can_compat boolean:=clt.has_permission('compatibility.verify');
begin
 if not (can_make or can_check) then raise exception 'evidence_queue_denied' using errcode='42501';end if;
 return jsonb_build_object('can_make',can_make,'can_check',can_check,'can_compat',can_compat,
 'variants',coalesce((select jsonb_agg(to_jsonb(x)) from (select v.id,v.sku from clt.variants v join clt.products p on p.id=v.product_id join clt.catalogue_intakes ci on ci.product_id=p.id where can_make and ci.created_by=a and v.enabled and p.status in ('draft','under_review','approved') order by v.sku,v.id limit 31)x),'[]'::jsonb),
 'devices',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,model,region from clt.devices where can_make and region='NG' order by model,id limit 51)x),'[]'::jsonb),
 'records',coalesce((select jsonb_agg(to_jsonb(x)) from (
  select e.id,e.variant_id,v.sku,e.kind,e.device_id,d.model as device_model,d.region,e.feature,e.claim,e.revision,e.synthetic_reference,
   e.maker_id=a made_by_you,coalesce(rv.decision,r.decision,'pending') state
  from clt.catalogue_evidence_versions e join clt.variants v on v.id=e.variant_id join clt.products p on p.id=v.product_id join clt.catalogue_intakes ci on ci.product_id=p.id
  left join clt.devices d on d.id=e.device_id
  left join clt.catalogue_evidence_decisions r on r.version_id=e.id and r.action='review'
  left join clt.catalogue_evidence_decisions rv on rv.version_id=e.id and rv.action='revoke'
  where v.enabled and p.status in ('draft','under_review','approved') and ((can_make and ci.created_by=a) or (can_check and (e.kind<>'compatibility' or can_compat)))
  and not exists(select 1 from clt.catalogue_evidence_versions n where n.variant_id=e.variant_id and n.kind=e.kind and n.device_id is not distinct from e.device_id and n.feature is not distinct from e.feature and n.revision>e.revision)
  order by v.sku,e.kind,e.device_id,e.feature,e.id limit 51)x),'[]'::jsonb));
end $$;
create function api.submit_evidence_operation(operation text,request_key uuid,payload jsonb) returns jsonb language sql security invoker set search_path='' as $$select clt.execute_evidence_operation(operation,request_key,payload)$$;
create function api.catalogue_evidence_queue() returns jsonb language sql stable security invoker set search_path='' as $$select clt.catalogue_evidence_queue()$$;
revoke all on function clt.execute_evidence_operation(text,uuid,jsonb),clt.catalogue_evidence_queue(),api.submit_evidence_operation(text,uuid,jsonb),api.catalogue_evidence_queue() from public,anon,authenticated,service_role;
grant execute on function clt.execute_evidence_operation(text,uuid,jsonb),clt.catalogue_evidence_queue(),api.submit_evidence_operation(text,uuid,jsonb),api.catalogue_evidence_queue() to authenticated;
-- Bounded batch read for the catalogue page; reuses exact existing public rules.
create function api.compatibility_batch(variants uuid[],device uuid,feature text) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
begin
 if variants is null or cardinality(variants) not between 1 and 12 or array_position(variants,null) is not null or device is null or feature is null or feature not in ('charging','physical_fit','wireless')
 or cardinality(variants)<>(select count(distinct x) from unnest(variants) x) then raise exception 'invalid_batch';end if;
 return (select jsonb_agg(jsonb_build_object('variant',x.id,'state',clt.public_compatibility(x.id,device,feature)) order by x.ordinality) from unnest(variants) with ordinality x(id,ordinality));
end $$;
revoke all on function api.compatibility_batch(uuid[],uuid,text) from public,anon,authenticated,service_role;
grant execute on function api.compatibility_batch(uuid[],uuid,text) to anon,authenticated;

-- 005AG: independent assessment of synthetic settlement discrepancies. A
-- disposition is investigation evidence only; it never resolves the exception,
-- posts money, modifies the ledger or changes order/refund/payment state.
create table clt.reconciliation_assessments(
 exception_id uuid primary key references clt.settlement_exceptions,
 proposed_by uuid not null references clt.profiles,
 disposition text not null check(disposition in ('investigate','escalate','request_corrected_statement')),
 reason_ref text not null check(reason_ref ~ '^synthetic-[A-Za-z0-9_-]{1,80}$'),
 created_at timestamptz not null default clock_timestamp()
);
create table clt.reconciliation_assessment_reviews(
 exception_id uuid primary key references clt.reconciliation_assessments,
 checked_by uuid not null references clt.profiles,
 decision text not null check(decision in ('acknowledged','rejected')),
 reason_ref text not null check(reason_ref ~ '^synthetic-[A-Za-z0-9_-]{1,80}$'),
 created_at timestamptz not null default clock_timestamp()
);
create index reconciliation_assessment_maker on clt.reconciliation_assessments(proposed_by);
create index reconciliation_assessment_checker on clt.reconciliation_assessment_reviews(checked_by);
do $$ declare t text;begin
 foreach t in array array['reconciliation_assessments','reconciliation_assessment_reviews'] loop
  execute format('alter table clt.%I enable row level security',t);
  execute format('revoke all on clt.%I from public,anon,authenticated,service_role',t);
  execute format('create trigger cletran_activation_guard before insert or update or delete or truncate on clt.%I for each statement execute function clt.enforce_write_activation()',t);
  execute format('create trigger reconciliation_append_only before update or delete on clt.%I for each row execute function clt.immutable()',t);
 end loop;
end $$;
-- Install one explicit least-privilege reference role, never assign it to users.
alter table clt.roles disable trigger cletran_activation_guard;
alter table clt.permissions disable trigger cletran_activation_guard;
alter table clt.role_permissions disable trigger cletran_activation_guard;
insert into clt.roles values ('reconciliation_reviewer');
insert into clt.permissions values ('finance.exception.review');
insert into clt.role_permissions values ('reconciliation_reviewer','finance.exception.review');
alter table clt.role_permissions enable trigger cletran_activation_guard;
alter table clt.permissions enable trigger cletran_activation_guard;
alter table clt.roles enable trigger cletran_activation_guard;
create function clt.execute_reconciliation_assessment(operation_ text,request_key_ uuid,payload_ jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a uuid:=clt.require_live_session(); old clt.operation_receipts%rowtype;
 e uuid; reason_ text; target_ text; maker uuid; fingerprint bytea; outcome_ jsonb;
begin
 perform clt.actor();
 if request_key_ is null or jsonb_typeof(payload_) is distinct from 'object' or octet_length(payload_::text)>1000
 or not payload_ ?& array['subject','target','reason'] or (select count(*) from jsonb_object_keys(payload_))<>3
 or jsonb_typeof(payload_->'subject') is distinct from 'string' or coalesce(payload_->>'subject','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 or jsonb_typeof(payload_->'target') is distinct from 'string' or jsonb_typeof(payload_->'reason') is distinct from 'string' or coalesce(payload_->>'reason','') !~ '^synthetic-[A-Za-z0-9_-]{1,80}$' then raise exception 'invalid_assessment';end if;
 e:=(payload_->>'subject')::uuid; target_:=payload_->>'target'; reason_:=payload_->>'reason';
 if operation_='reconciliation.propose' then
  perform clt.require_permission('finance.reconcile');if target_ not in ('investigate','escalate','request_corrected_statement') then raise exception 'invalid_disposition';end if;
 elsif operation_='reconciliation.review' then
  perform clt.require_permission('finance.exception.review');if target_ not in ('acknowledged','rejected') then raise exception 'invalid_assessment_review';end if;
 else raise exception 'invalid_assessment_operation';end if;
 -- Lock the actual unresolved exception, not a financial snapshot from client.
 perform 1 from clt.settlement_exceptions where id=e and resolved_at is null and provider_ref ~ '^settlement:synthetic-[A-Za-z0-9_-]{1,80}$' and currency='NGN' for update;
 if not found then raise exception 'eligible_exception_required' using errcode='42501';end if;
 if operation_='reconciliation.review' then
  select proposed_by into maker from clt.reconciliation_assessments where exception_id=e;
  if not found or maker=a then raise exception 'independent_finance_checker_required' using errcode='42501';end if;
 end if;
 fingerprint:=sha256(convert_to(payload_::text,'UTF8'));
 perform pg_advisory_xact_lock(hashtextextended(a::text||':controlled:'||request_key_::text,0));
 select * into old from clt.operation_receipts where actor_id=a and request_key=request_key_;
 if found then
  if row(old.operation,old.payload_hash) is distinct from row(operation_,fingerprint) then raise exception 'command_key_conflict';end if;return old.outcome;
 end if;
 if operation_='reconciliation.propose' then
  insert into clt.reconciliation_assessments(exception_id,proposed_by,disposition,reason_ref) values(e,a,target_,reason_);
  outcome_:=jsonb_build_object('id',e,'state','pending');
 else
  insert into clt.reconciliation_assessment_reviews(exception_id,checked_by,decision,reason_ref) values(e,a,target_,reason_);
  outcome_:=jsonb_build_object('id',e,'state',target_);
 end if;
 perform clt.audit_act(operation_,'settlement_exception',e,request_key_::text,reason_,jsonb_build_object('disposition',target_,'synthetic',true,'financial_resolution',false));
 insert into clt.operation_receipts(actor_id,request_key,operation,payload_hash,outcome) values(a,request_key_,operation_,fingerprint,outcome_);
 return outcome_;
end $$;
create function clt.reconciliation_assessment_queue() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a uuid:=clt.actor(); maker boolean:=clt.has_permission('finance.reconcile'); checker boolean:=clt.has_permission('finance.exception.review');
begin
 if not (maker or checker) then raise exception 'assessment_queue_denied' using errcode='42501';end if;
 return jsonb_build_object('can_make',maker,'can_check',checker,'records',coalesce((select jsonb_agg(to_jsonb(x)) from (
  select e.id,e.expected_minor::text,e.observed_minor::text,e.currency,p.disposition,coalesce(r.decision,case when p.exception_id is not null then 'pending' else 'unassessed' end) state,coalesce(p.proposed_by=a,false) made_by_you
  from clt.settlement_exceptions e left join clt.reconciliation_assessments p on p.exception_id=e.id left join clt.reconciliation_assessment_reviews r on r.exception_id=e.id
  where e.resolved_at is null and e.provider_ref ~ '^settlement:synthetic-[A-Za-z0-9_-]{1,80}$' and e.currency='NGN' order by e.id limit 31
 )x),'[]'::jsonb));
end $$;
create function api.submit_reconciliation_assessment(operation text,request_key uuid,payload jsonb) returns jsonb language sql security invoker set search_path='' as $$select clt.execute_reconciliation_assessment(operation,request_key,payload)$$;
create function api.reconciliation_assessment_queue() returns jsonb language sql stable security invoker set search_path='' as $$select clt.reconciliation_assessment_queue()$$;
revoke all on function clt.execute_reconciliation_assessment(text,uuid,jsonb),clt.reconciliation_assessment_queue(),api.submit_reconciliation_assessment(text,uuid,jsonb),api.reconciliation_assessment_queue() from public,anon,authenticated,service_role;
grant execute on function clt.execute_reconciliation_assessment(text,uuid,jsonb),clt.reconciliation_assessment_queue(),api.submit_reconciliation_assessment(text,uuid,jsonb),api.reconciliation_assessment_queue() to authenticated;
create or replace function clt.staff_capabilities() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('catalogue_submit',clt.has_permission('catalogue.manage'),'catalogue_review',clt.has_permission('catalogue.review'),'procurement_create',clt.has_permission('procurement.create'),'procurement_approve',clt.has_permission('procurement.approve'),'inventory_receive',clt.has_permission('inventory.receive'),'inventory_inspect',clt.has_permission('inventory.inspect'),'finance_reconcile',clt.has_permission('finance.reconcile'),'roles_manage',clt.has_permission('roles.manage'),'care_manage',clt.has_permission('care.manage'),'refund_request',clt.has_permission('refunds.request'),'refund_approve',clt.has_permission('refunds.approve'),'fulfillment_manage',clt.has_permission('fulfillment.manage'),'quote_prepare',clt.has_permission('business.quote.prepare'),'quote_approve',clt.has_permission('business.quote.approve'),'finance_exception_review',clt.has_permission('finance.exception.review'))
$$;
commit;

\set ON_ERROR_STOP on
explain (analyze,buffers) select * from api.catalogue where market='NG' order by name limit 20;
explain (analyze,buffers) select * from clt.orders where user_id='00000000-0000-4000-8000-000000000001' order by created_at desc limit 20;
explain (analyze,buffers) select * from clt.compatibility_evidence where variant_id='30000000-0000-4000-8000-000000000001' and device_id='60000000-0000-4000-8000-000000000003' and feature='charging' order by revision desc limit 1;
-- Fixture-scale query plan, not load or p95 measurements.

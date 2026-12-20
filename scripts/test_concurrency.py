"""Two independent PostgreSQL transactions compete for five synthetic units."""
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor

DSN = os.environ["CLETRAN_LOCAL_DSN"]
assert DSN.startswith("postgresql://postgres:postgres@127.0.0.1:"), "Local ephemeral DB only"
def run(sql, check=True):
    return subprocess.run(["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", DSN, "-c", sql], capture_output=True, text=True, check=check)
def buyer(n):
    user = f"00000000-0000-4000-8000-00000000000{n}"
    claims = '{"sub":"' + user + '","role":"authenticated","aal":"aal1","session_id":"00000000-0000-4000-8000-00000000001' + str(n) + '"}'
    return run(f"""begin; set local role authenticated; set local request.jwt.claims='{claims}';
do $$ declare c uuid;begin
 c:=clt.create_cart('NG');perform clt.set_cart_item(c,'30000000-0000-4000-8000-000000000001',4);
 perform clt.checkout(c,'40000000-0000-4000-8000-000000000001','pickup','concurrent-{n}');
end $$;select pg_sleep(0.4);commit;""", False)
with ThreadPoolExecutor(max_workers=2) as pool:
    results=list(pool.map(buyer,[1,2]))
assert sum(r.returncode==0 for r in results)==1, [(r.returncode,r.stderr) for r in results]
failure=next(r for r in results if r.returncode)
assert "check constraint" in failure.stderr, failure.stderr
assert run("select on_hand=5 and reserved=4 from clt.stock_balances").stdout.strip()=="t"
assert run("select count(*)=1 from clt.orders").stdout.strip()=="t"
print("PASS: concurrent independent checkout transactions; one committed, one rolled back; no oversell or orphan order.")

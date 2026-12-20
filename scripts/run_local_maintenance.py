"""Run bounded maintenance against the disposable loopback database only.

No secrets, cloud endpoint or scheduler provisioning. In production a separately
authorized restricted DB worker would call the same private routine.
"""
import argparse
import json
import os
import subprocess
import time

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--interval", type=int, default=0, help="0 = one tick; otherwise seconds (at least 30)")
args = parser.parse_args()
if args.interval and args.interval < 30:
    parser.error("interval must be at least 30 seconds")
dsn = os.environ.get("CLETRAN_LOCAL_DSN", "")
if dsn != "postgresql://postgres:postgres@127.0.0.1:54322/postgres":
    raise SystemExit("Refusing non-disposable database. Set the documented exact local DSN.")
while True:
    result = subprocess.run(
        ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", dsn, "-c",
         "begin; set local statement_timeout='15s'; set local lock_timeout='5s'; set local role service_role; select clt.run_reservation_maintenance(); commit;"],
        check=True, capture_output=True, text=True, timeout=22,
    )
    tick = json.loads(result.stdout.strip())
    if tick.get("status") not in {"ok", "busy"}:
        raise SystemExit("Unexpected maintenance response")
    print(json.dumps(tick, separators=(",", ":")), flush=True)
    if not args.interval:
        break
    time.sleep(args.interval)

"""Fail closed on unknown Supabase CLI lint output or new error diagnostics.

The CLI can exit 0 while printing level=error findings. Retain only the two
exact previously reproduced diagnostics, not a broad schema/function bypass.
These exceptions remain review items, not a clean lint claim.
"""
import json
from pathlib import Path
import sys

BASELINE = {
    ("clt.cancel_order", "error", "42501", "active_account_required"),
    ("extensions.apply_pg_net_grants", "error", "42883",
     "function extensions.grant_pg_net_api_access(name, regprocedure[]) does not exist"),
}


def inspect(output):
    lines = output.splitlines()
    starts = [i for i, line in enumerate(lines) if line == "["]
    ends = [i for i, line in enumerate(lines) if line == "]"]
    # CLI logs before/after JSON are expected. Unknown or ambiguous output fails.
    if not starts and not ends and any(line.strip() == "No schema errors found" for line in lines):
        return set()
    if len(starts) != 1 or len(ends) != 1 or ends[0] <= starts[0]:
        raise ValueError("Unrecognized or ambiguous lint response")
    data = json.loads("\n".join(lines[starts[0]:ends[0] + 1]))
    if not isinstance(data, list):
        raise ValueError("Unexpected lint response type")
    seen = set()
    for record in data:
        if not isinstance(record, dict) or not isinstance(record.get("issues"), list) or not record["issues"]:
            raise ValueError("Invalid lint record")
        for issue in record["issues"]:
            key = (record["function"], issue["level"], issue["sqlState"], issue["message"])
            if key not in BASELINE or key in seen:
                raise ValueError(f"Unexpected or duplicate lint diagnostic: {key}")
            seen.add(key)
    return seen


if __name__ == "__main__":
    try:
        findings = inspect(Path(sys.argv[1]).read_text(encoding="utf-8"))
    except (ValueError, KeyError, TypeError, OSError) as error:
        raise SystemExit(f"Database lint gate FAILED: {error}") from error
    print(f"PASS: lint gate has no new diagnostics; {len(findings)} exact baseline exceptions remain.")

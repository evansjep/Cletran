"""Actual logical export/import rehearsal of synthetic department records only.

Separate session-local temporary table; no hosted connection, no reset, and no
claim of database-wide backup, platform configuration or disaster recovery.
"""
import hashlib
import os
from pathlib import Path
import subprocess
import tempfile

LOCAL_DSN = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"


def local_dsn(value: str) -> str:
    if value != LOCAL_DSN:
        raise ValueError("Refusing any target other than exact disposable loopback DSN")
    return value


def checksum(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def run() -> None:
    dsn = local_dsn(os.environ.get("CLETRAN_LOCAL_DSN", ""))
    command = ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", dsn]
    env = {key: value for key, value in os.environ.items() if not key.startswith("PG")}
    env.update(PGCONNECT_TIMEOUT="5", PGOPTIONS="-c statement_timeout=15000")
    def sql(statement: str) -> bytes:
        return subprocess.run(command + ["-c", statement], check=True,
                              capture_output=True, timeout=25, env=env).stdout
    if sql("select mode from clt.activation_state where singleton").strip() != b"synthetic_enabled":
        raise SystemExit("Recovery rehearsal requires explicitly activated synthetic fixtures")
    source = sql("COPY (SELECT id,slug,name FROM clt.departments ORDER BY id) TO STDOUT WITH (FORMAT csv, HEADER true)")
    if source.count(b"\n") < 2:
        raise SystemExit("Expected nonempty synthetic catalogue export")
    digest = checksum(source)
    with tempfile.TemporaryDirectory(prefix="cletran-recovery-") as directory:
        archive = Path(directory) / "departments.csv"
        archive.write_bytes(source)
        archive.chmod(0o600)
        if checksum(archive.read_bytes()) != digest:
            raise SystemExit("Archive checksum mismatch")
        # The temporary relation has the same data constraints as the source.
        # It disappears with the verification session, not an application table.
        statement = ("CREATE TEMP TABLE restored_departments (id uuid PRIMARY KEY, slug text UNIQUE NOT NULL, name text NOT NULL);\n"
                     + "\\copy restored_departments(id,slug,name) FROM '" + str(archive) + "' WITH (FORMAT csv, HEADER true)\n"
                     + "COPY (SELECT id,slug,name FROM restored_departments ORDER BY id) TO STDOUT WITH (FORMAT csv, HEADER true);\n")
        restored = subprocess.run(command, input=statement.encode(), check=True,
                                  capture_output=True, timeout=25, env=env).stdout
        if restored != source or checksum(restored) != digest:
            raise SystemExit("Restore content differs from export")
    print("PASS: synthetic catalogue reference export, checksum and isolated temporary-table restore matched; no hosted backup claim")


if __name__ == "__main__":
    run()

#!/usr/bin/env bash
set -euo pipefail
# Use only a disposable private cluster, no remote connections or downloads.
test "${CI:-}" = true
test "$(ip -j link show | python3 -c 'import json,sys; print(",".join(x["ifname"] for x in json.load(sys.stdin)))')" = lo
PG_BIN="$(find /usr/lib/postgresql -path '*/bin/initdb' -print | sort -V | tail -n1 | xargs dirname)"
test -x "$PG_BIN/initdb"
temp="$(mktemp -d)"
mkdir "$temp/socket"
cleanup() { "$PG_BIN/pg_ctl" -D "$temp/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$temp"; }
trap cleanup EXIT
"$PG_BIN/initdb" -D "$temp/data" -A trust --no-locale -E UTF8 >/dev/null
"$PG_BIN/pg_ctl" -D "$temp/data" -o "-h '' -k $temp/socket -p 55430" -l "$temp/server.log" -w start >/dev/null
export PGHOST="$temp/socket" PGPORT=55430
"$PG_BIN/createdb" hs_early_access_test
"$PG_BIN/psql" -X -v ON_ERROR_STOP=1 -d hs_early_access_test -c "create role anon; create role authenticated; create role service_role bypassrls;" >/dev/null
"$PG_BIN/psql" -X -v ON_ERROR_STOP=1 -d hs_early_access_test -f sql/early-access/install.sql
"$PG_BIN/psql" -X -v ON_ERROR_STOP=1 -d hs_early_access_test -f sql/early-access/postcheck.sql
"$PG_BIN/psql" -X -v ON_ERROR_STOP=1 -d hs_early_access_test -f sql/early-access/test.sql
"$PG_BIN/postgres" --version
node scripts/test-early-access-v3-postgres.mjs "$PG_BIN"

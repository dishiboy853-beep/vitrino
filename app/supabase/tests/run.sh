#!/usr/bin/env bash
# Vaqtinchalik lokal PostgreSQL'da migratsiya va RLS testlari. Haqiqiy bazaga tegmaydi.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BIN="${PG_BIN:-$(pg_config --bindir)}"
DIR="$(mktemp -d)"
trap '"$BIN/pg_ctl" -D "$DIR/data" stop -m immediate >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
"$BIN/initdb" -D "$DIR/data" -U postgres -E UTF8 --locale=C >/dev/null
"$BIN/pg_ctl" -D "$DIR/data" -o "-k $DIR -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
run() { "$BIN/psql" -h "$DIR" -U postgres -d postgres -q -X -v ON_ERROR_STOP=1 -f "$1"; }
run "$ROOT/tests/supabase_stub.sql"
for f in "$ROOT"/migrations/*.sql; do run "$f"; done
run "$ROOT/seed.sql"; run "$ROOT/seed.sql"
run "$ROOT/tests/rls_test.sql" >/dev/null

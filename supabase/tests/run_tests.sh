#!/usr/bin/env bash
# Uso: bash supabase/tests/run_tests.sh   (requer Postgres local; roda como superusuário)
set -e
cd "$(dirname "$0")/.."
DB=beleza_test; P="psql -v ON_ERROR_STOP=1 -q -t -A -d $DB"
dropdb --if-exists $DB; createdb $DB
$P -f tests/stubs.sql
for f in migrations/00*.sql seed.sql seed_services.sql seed_phase2.sql; do $P -f $f; done
$P -c "grant all on all tables in schema public to anon, authenticated; grant usage on schema public to anon, authenticated;"
$P -f tests/tests.sql
psql -d $DB -q -t -A -f tests/tests_phase3.sql

#!/usr/bin/env bash
# Applies every migration to a throwaway Postgres database and runs the
# row-level security tests. Needs psql and a Postgres server; set
# DATABASE_URL to an empty database you are happy to wipe.
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL to an empty test database}"
cd "$(dirname "$0")/.."
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f supabase/tests/supabase_stub.sql
for f in supabase/migrations/*.sql; do
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$f"
done
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -t -f supabase/tests/rls_test.sql | grep -E 'passed'

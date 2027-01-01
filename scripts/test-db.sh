#!/usr/bin/env bash
# Applies every migration to a throwaway Postgres database and runs the
# row-level security tests. Needs psql and a Postgres server; set
# DATABASE_URL to an empty database you are happy to wipe.
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL to an empty test database}"
cd "$(dirname "$0")/.."
# Supabase tracks each migration by the number before the first underscore, so
# two files with the same number make the real database skip or re-run one.
duplicates=$(ls supabase/migrations/*.sql | xargs -n1 basename | cut -d_ -f1 | sort | uniq -d)
if [ -n "$duplicates" ]; then
  echo "Two migrations share a version number: $duplicates. Give one a later number." >&2
  exit 1
fi
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f supabase/tests/supabase_stub.sql
for f in supabase/migrations/*.sql; do
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$f"
done
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -t -f supabase/tests/rls_test.sql | grep -E 'passed'

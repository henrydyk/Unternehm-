#!/usr/bin/env bash
# Runs the migrations + RLS tests against the LOCAL Supabase stack (Docker).
# Start the stack once with: npx supabase start
# The local database is wiped and rebuilt from supabase/migrations first.
set -euo pipefail
cd "$(dirname "$0")/.."

DB_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres"
npx supabase db reset --local >/dev/null
psql "$DB_URL" -v ON_ERROR_STOP=1 -q -o /dev/null -f supabase/tests/rls.test.sql 2>&1 | sed -E 's/^psql:[^ ]+ NOTICE:  //'
exit "${PIPESTATUS[0]}"

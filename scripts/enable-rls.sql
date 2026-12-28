-- Supabase only: run in the SQL Editor, and again after adding a table.
--
-- The app reaches the database only through Prisma, connected as the table
-- owner, which RLS does not restrict. The Supabase API roles (anon and
-- authenticated) need no access, so this closes every table to them.
-- Safe to run more than once.

BEGIN;

SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT c.oid, c.relname, c.relrowsecurity
    FROM pg_class c
    WHERE c.relnamespace = 'public'::regnamespace
      AND c.relkind IN ('r', 'p')
    ORDER BY c.relname
  LOOP
    IF NOT t.relrowsecurity THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.relname);
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policy
      WHERE polrelid = t.oid AND polname = 'deny_all_' || t.relname
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO anon, authenticated USING (false)',
        'deny_all_' || t.relname, t.relname
      );
    END IF;
  END LOOP;
END
$$;

-- Second barrier: remove the API roles' privileges, now and for new tables.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;

COMMIT;

-- Verify: every row should show true, 1 or more, false, false.
SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  (SELECT count(*) FROM pg_policy p WHERE p.polrelid = c.oid) AS policies,
  has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE') AS anon_access,
  has_table_privilege('authenticated', c.oid, 'SELECT, INSERT, UPDATE, DELETE') AS authenticated_access
FROM pg_class c
WHERE c.relnamespace = 'public'::regnamespace
  AND c.relkind IN ('r', 'p')
ORDER BY c.relname;

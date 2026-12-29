-- ============================================================================
-- RePart BD — LOCAL Postgres bootstrap for running the 0008/0007 write tests
-- ----------------------------------------------------------------------------
-- Supabase branches ALREADY have `auth`, `storage`, `auth.uid()`, and the
-- roles anon / authenticated / service_role — so on a branch SKIP this file
-- and run 01_migration_0008_0007_write_tests.sql directly (as `postgres`).
--
-- To test against plain PostgreSQL (Docker / local / CI) instead, run THIS
-- file first. It creates the minimum Supabase-shaped stubs that migrations
-- 0001–0008 reference, so they apply and the RLS / column-GRANT / trigger
-- behavior is identical to a Supabase branch.
--
-- ZERO PRODUCTION WRITES: this only creates schemas, roles, functions, tables.
--
-- Run as a superuser. Then apply the real migrations 0001..0008 IN ORDER on
-- the same database, then run 01_migration_0008_0007_write_tests.sql.
-- ============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS storage;

-- auth.users: only the columns the handle_new_user trigger + FKs touch ----
CREATE TABLE IF NOT EXISTS auth.users (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email              TEXT,
  raw_user_meta_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at         Timestamptz NOT NULL DEFAULT now()
);

-- auth.uid(): mirrors Supabase's built-in. It reads the PostgREST-set GUC
-- `request.jwt.claims` (a JSON string) and returns the JWT `sub`. In the test
-- we emulate a signed-in request with:
--   SET LOCAL request.jwt.claims = '{"sub":"<uuid>","role":"authenticated"}'
CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID
LANGUAGE sql STABLE
AS $$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub',
    NULL
  )::uuid
$$;

-- Supabase role set. service_role MUST have BYPASSRLS (see migration 0008's
-- note "service_role retains full table privileges and BYPASSRLS"). ------
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon')           THEN CREATE ROLE anon;            END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated;     END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'service_role')  THEN CREATE ROLE service_role;     END IF;
END
$$;
ALTER ROLE service_role   BYPASSRLS;
GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO PUBLIC;

-- Mirror Supabase's default GRANTs so that migration 0008's
--   REVOKE ALL ... FROM PUBLIC, anon, authenticated
-- removes the same table-level privileges it removes on a real branch.
-- Supabase auto-grants new public-schema tables to anon/authenticated/
-- service_role; ALTER DEFAULT PRIVILEGES reproduces that for every table the
-- 0001..0008 migrations create AFTER this script runs (applied as the same
-- role). The selective column-level GRANTs in 0005/0006/0008 are what actually
-- control access for anon / authenticated after the revokes.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES     TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES  TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES   TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA storage GRANT ALL ON TABLES    TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA storage GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;

-- Explicit grant for objects that already exist right now (the storage tables
-- created below). The public app tables don't exist until the migrations run
-- and are covered by the default privileges above. Note: auth.users was
-- created earlier in this script, BEFORE the defaults take effect, so it
-- intentionally has NO anon/authenticated grants — the write tests never
-- exercise anon/authenticated access to the auth schema.
GRANT ALL ON ALL TABLES IN SCHEMA storage TO anon, authenticated, service_role;

-- storage.buckets / storage.objects (referenced by migration 0006 policies)
CREATE TABLE IF NOT EXISTS storage.buckets (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL UNIQUE,
  public       BOOLEAN NOT NULL DEFAULT false,
  file_size_limit BIGINT,
  allowed_mime_types TEXT[]
);

CREATE TABLE IF NOT EXISTS storage.objects (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id  TEXT NOT NULL REFERENCES storage.buckets(id),
  name       TEXT NOT NULL,
  owner      UUID,
  created_at Timestamptz NOT NULL DEFAULT now(),
  updated_at Timestamptz NOT NULL DEFAULT now(),
  metadata   JSONB NOT NULL DEFAULT '{}'::jsonb
);

COMMIT;

-- ============================================================
-- Server Settings: Bans, Member Roles, Categories, Description/Banner
-- Run this in Supabase Dashboard SQL Editor
-- ============================================================

-- 0. Re-add description and banner to servers (dropped by minimal_storage.sql)
DO $$ BEGIN
    ALTER TABLE servers ADD COLUMN IF NOT EXISTS description VARCHAR(4096);
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE servers ADD COLUMN IF NOT EXISTS banner TEXT;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- 1. Add roles column to server_members (if not exists)
DO $$ BEGIN
    ALTER TABLE server_members ADD COLUMN IF NOT EXISTS roles TEXT[] DEFAULT '{}';
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- 2. Create server_bans table
DROP TABLE IF EXISTS server_bans CASCADE;
CREATE TABLE server_bans (
    server_id UUID NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    reason TEXT DEFAULT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    PRIMARY KEY (server_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_sb_server ON server_bans(server_id);
ALTER TABLE server_bans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sb_select" ON server_bans;
CREATE POLICY "sb_select" ON server_bans FOR SELECT USING (true);
DROP POLICY IF EXISTS "sb_insert" ON server_bans;
CREATE POLICY "sb_insert" ON server_bans FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "sb_delete" ON server_bans;
CREATE POLICY "sb_delete" ON server_bans FOR DELETE USING (true);

-- 3. Create server_categories table
DROP TABLE IF EXISTS server_categories CASCADE;
CREATE TABLE server_categories (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    server_id UUID NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    title VARCHAR(100) NOT NULL,
    channels UUID[] DEFAULT '{}',
    rank INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sc_server ON server_categories(server_id);
ALTER TABLE server_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sc_select" ON server_categories;
CREATE POLICY "sc_select" ON server_categories FOR SELECT USING (true);
DROP POLICY IF EXISTS "sc_insert" ON server_categories;
CREATE POLICY "sc_insert" ON server_categories FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "sc_update" ON server_categories;
CREATE POLICY "sc_update" ON server_categories FOR UPDATE USING (true);
DROP POLICY IF EXISTS "sc_delete" ON server_categories;
CREATE POLICY "sc_delete" ON server_categories FOR DELETE USING (true);

-- 4. Add default_permissions to servers (for role system)
DO $$ BEGIN
    ALTER TABLE servers ADD COLUMN IF NOT EXISTS default_permissions BIGINT DEFAULT 0;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

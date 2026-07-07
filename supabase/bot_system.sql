-- ============================================================
-- BOT SYSTEM
-- Run this in Supabase SQL Editor
-- ============================================================

-- 1. Bots table
DROP TABLE IF EXISTS bot_invites CASCADE;
DROP TABLE IF EXISTS bots CASCADE;

CREATE TABLE bots (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'base64'),
    public BOOLEAN DEFAULT FALSE,
    interactions_url TEXT,
    avatar TEXT,
    description TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bots_owner_id ON bots(owner_id);

ALTER TABLE bots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bots_select_public" ON bots;
CREATE POLICY "bots_select_public" ON bots FOR SELECT USING (public = TRUE);

DROP POLICY IF EXISTS "bots_select_owner" ON bots;
CREATE POLICY "bots_select_owner" ON bots FOR SELECT USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "bots_insert" ON bots;
CREATE POLICY "bots_insert" ON bots FOR INSERT WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "bots_update_owner" ON bots;
CREATE POLICY "bots_update_owner" ON bots FOR UPDATE USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "bots_delete_owner" ON bots;
CREATE POLICY "bots_delete_owner" ON bots FOR DELETE USING (owner_id = auth.uid());

-- 2. Bot invites (servers a bot is added to)
CREATE TABLE bot_invites (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    bot_id UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    server_id UUID NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(bot_id, server_id)
);

ALTER TABLE bot_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bot_invites_select" ON bot_invites;
CREATE POLICY "bot_invites_select" ON bot_invites FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "bot_invites_insert" ON bot_invites;
CREATE POLICY "bot_invites_insert" ON bot_invites FOR INSERT WITH CHECK (
    EXISTS (
        SELECT 1 FROM servers
        WHERE servers.id = bot_invites.server_id
        AND servers.owner_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "bot_invites_delete" ON bot_invites;
CREATE POLICY "bot_invites_delete" ON bot_invites FOR DELETE USING (
    EXISTS (
        SELECT 1 FROM servers
        WHERE servers.id = bot_invites.server_id
        AND servers.owner_id = auth.uid()
    )
);

-- 3. Trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_bots_updated_at ON bots;
CREATE TRIGGER update_bots_updated_at
    BEFORE UPDATE ON bots
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

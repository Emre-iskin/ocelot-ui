-- ============================================================
-- BOT INVITES TABLE — Run this in Supabase SQL Editor
-- ============================================================

-- 1. Bot Invites (servers a bot is added to)
CREATE TABLE IF NOT EXISTS bot_invites (
    bot_id UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    server_id UUID NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    PRIMARY KEY (bot_id, server_id)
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

CREATE INDEX IF NOT EXISTS idx_bot_invites_server ON bot_invites(server_id);

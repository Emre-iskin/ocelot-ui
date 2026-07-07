-- ============================================================
-- BOT COMMANDS SYSTEM (Discord-like Slash Commands)
-- Ultra-minimal: composite PK, no UUID overhead
-- ============================================================

CREATE TABLE IF NOT EXISTS bot_commands (
    bot_id UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    name VARCHAR(32) NOT NULL,
    description VARCHAR(100) DEFAULT '',
    options JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (bot_id, name)
);

-- RLS
ALTER TABLE bot_commands ENABLE ROW LEVEL SECURITY;

-- Public bots: anyone can read commands
DROP POLICY IF EXISTS "bc_select_public" ON bot_commands;
CREATE POLICY "bc_select_public" ON bot_commands
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM bots WHERE bots.id = bot_commands.bot_id AND bots.public = TRUE)
    );

-- Bot owners: full access to their commands
DROP POLICY IF EXISTS "bc_manage_owner" ON bot_commands;
CREATE POLICY "bc_manage_owner" ON bot_commands
    FOR ALL USING (
        EXISTS (SELECT 1 FROM bots WHERE bots.id = bot_commands.bot_id AND bots.owner_id = auth.uid())
    );

-- Server members: can read commands for bots invited to their server
DROP POLICY IF EXISTS "bc_select_server" ON bot_commands;
CREATE POLICY "bc_select_server" ON bot_commands
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM bot_invites bi
            JOIN server_members sm ON sm.server_id = bi.server_id
            WHERE bi.bot_id = bot_commands.bot_id
            AND sm.user_id = auth.uid()
        )
    );

-- ============================================================
-- RPC: Get all slash commands for a server's bots
-- ============================================================
CREATE OR REPLACE FUNCTION get_server_commands(p_server_id UUID)
RETURNS TABLE (
    bot_id UUID,
    bot_name TEXT,
    bot_avatar TEXT,
    command_name TEXT,
    command_description TEXT,
    command_options JSONB
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        b.id AS bot_id,
        b.name AS bot_name,
        b.avatar AS bot_avatar,
        bc.name AS command_name,
        bc.description AS command_description,
        bc.options AS command_options
    FROM bot_commands bc
    JOIN bots b ON b.id = bc.bot_id
    JOIN bot_invites bi ON bi.bot_id = b.id
    WHERE bi.server_id = p_server_id
    AND b.public = TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- RPC: Execute a slash command (returns interaction payload)
-- ============================================================
CREATE OR REPLACE FUNCTION execute_bot_command(
    p_channel_id UUID,
    p_user_id UUID,
    p_command_name TEXT,
    p_options JSONB DEFAULT '[]'
)
RETURNS JSONB AS $$
DECLARE
    v_bot_id UUID;
    v_bot_name TEXT;
    v_bot_token TEXT;
    v_interaction_url TEXT;
    v_server_id UUID;
    v_result JSONB;
BEGIN
    -- Find the command and its bot
    SELECT bc.bot_id, b.name, b.token, b.interaction_url, ch.server_id
    INTO v_bot_id, v_bot_name, v_bot_token, v_interaction_url, v_server_id
    FROM bot_commands bc
    JOIN bots b ON b.id = bc.bot_id
    JOIN channels ch ON ch.id = p_channel_id
    WHERE bc.name = p_command_name
    AND EXISTS (
        SELECT 1 FROM bot_invites bi
        WHERE bi.bot_id = b.id
        AND bi.server_id = ch.server_id
    )
    LIMIT 1;

    IF v_bot_id IS NULL THEN
        RETURN jsonb_build_object('error', 'Command not found');
    END IF;

    IF v_interaction_url IS NULL OR v_interaction_url = '' THEN
        RETURN jsonb_build_object('error', 'Bot has no interaction URL configured');
    END IF;

    -- Return the interaction payload for the client to dispatch
    RETURN jsonb_build_object(
        'type', 2,
        'token', v_bot_token,
        'bot_id', v_bot_id,
        'bot_name', v_bot_name,
        'interaction_url', v_interaction_url,
        'channel_id', p_channel_id,
        'guild_id', v_server_id,
        'member', jsonb_build_object(
            'user_id', p_user_id
        ),
        'data', jsonb_build_object(
            'name', p_command_name,
            'options', p_options
        )
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

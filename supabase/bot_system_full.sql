-- ============================================================
-- FULL BOT SYSTEM + ADMIN/MOD ROLES + PERMISSIONS
-- Discord-like capabilities, no limits
-- ============================================================

-- ============================================================
-- 1. PERMISSIONS SYSTEM (Bitfield like Discord)
-- ============================================================
CREATE TABLE IF NOT EXISTS permissions_config (
    id TEXT PRIMARY KEY,
    bit_value BIGINT NOT NULL,
    description TEXT NOT NULL
);

INSERT INTO permissions_config (id, bit_value, description) VALUES
    ('VIEW_CHANNELS', 1, 'Kanallari goruntuleme'),
    ('SEND_MESSAGES', 2, 'Mesaj gonderme'),
    ('SEND_MESSAGES_IN_THREADS', 4, 'Thread\'lerde mesaj gonderme'),
    ('CREATE_PUBLIC_THREADS', 8, 'Public thread olusturma'),
    ('CREATE_PRIVATE_THREADS', 16, 'Private thread olusturma'),
    ('EMBED_LINKS', 32, 'Embed linkleri gonderme'),
    ('ATTACH_FILES', 64, 'Dosya ekleme'),
    ('ADD_REACTIONS', 128, 'Tepki ekleme'),
    ('MENTION_EVERYONE', 256, 'Herkesi etiketleme'),
    ('MANAGE_MESSAGES', 512, 'Mesajlari yonetme'),
    ('MANAGE_CHANNELS', 1024, 'Kanallari yonetme'),
    ('MANAGE_SERVER', 2048, 'Sunucuyu yonetme'),
    ('MANAGE_ROLES', 4096, 'Rolleri yonetme'),
    ('MANAGE_NICKNAMES', 8192, 'Takma adlari yonetme'),
    ('KICK_MEMBERS', 16384, 'Uye atma'),
    ('BAN_MEMBERS', 32768, 'Uye banlama'),
    ('MUTE_MEMBERS', 65536, 'Uye susturma'),
    ('DEAFEN_MEMBERS', 131072, 'Uye sagir yapma'),
    ('MOVE_MEMBERS', 262144, 'Uyeleri tasima'),
    ('USE_VOICE_CHANNEL', 524288, 'Sesli kanali kullanma'),
    ('PRIORITY_SPEAKER', 1048576, 'Oncelikli konusmaci'),
    ('STREAM', 2097152, 'Ekran paylasma'),
    ('USE_APPLICATION_COMMANDS', 4194304, 'Bot komutlarini kullanma'),
    ('MANAGE_WEBHOOKS', 8388608, 'Webhook yonetme'),
    ('MANAGE_EMOJIS_AND_STICKERS', 16777216, 'Emoji/Sticker yonetme'),
    ('VIEW_AUDIT_LOG', 33554432, 'Denetim kaydi goruntuleme'),
    ('VIEW_SERVER_INSIGHTS', 67108864, 'Sunucu istatistikleri goruntuleme'),
    ('CHANGE_NICKNAME', 134217728, 'Takma ad degistirme'),
    ('MANAGE_THREADS', 268435456, 'Thread yonetme'),
    ('USE_EXTERNAL_EMOJIS', 536870912, 'Harici emoji kullanma'),
    ('VIEW_GUILD_ANALYTICS', 1073741824, 'Sunucu analitik goruntuleme');

-- ============================================================
-- 2. SERVER ROLES (enhanced)
-- ============================================================
DROP TABLE IF EXISTS server_roles_v2 CASCADE;
CREATE TABLE server_roles_v2 (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    server_id UUID NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    color TEXT DEFAULT '#99AAB5',
    permissions BIGINT DEFAULT 0,
    hoist BOOLEAN DEFAULT false,
    mentionable BOOLEAN DEFAULT false,
    rank INTEGER DEFAULT 0,
    is_admin_role BOOLEAN DEFAULT false,
    is_mod_role BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_srv2_server ON server_roles_v2(server_id);
ALTER TABLE server_roles_v2 ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "srv2_select" ON server_roles_v2;
CREATE POLICY "srv2_select" ON server_roles_v2 FOR SELECT USING (true);
DROP POLICY IF EXISTS "srv2_insert" ON server_roles_v2;
CREATE POLICY "srv2_insert" ON server_roles_v2 FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM servers WHERE servers.id = server_roles_v2.server_id AND servers.owner_id = auth.uid())
    OR
    EXISTS (
        SELECT 1 FROM server_members sm
        JOIN server_roles_v2 sr ON sr.server_id = sm.server_id
        WHERE sm.server_id = server_roles_v2.server_id
        AND sm.user_id = auth.uid()
        AND (sr.is_admin_role OR sm.roles @> ARRAY['admin']::TEXT[])
    )
);
DROP POLICY IF EXISTS "srv2_update" ON server_roles_v2;
CREATE POLICY "srv2_update" ON server_roles_v2 FOR UPDATE USING (
    EXISTS (SELECT 1 FROM servers WHERE servers.id = server_roles_v2.server_id AND servers.owner_id = auth.uid())
);
DROP POLICY IF EXISTS "srv2_delete" ON server_roles_v2;
CREATE POLICY "srv2_delete" ON server_roles_v2 FOR DELETE USING (
    EXISTS (SELECT 1 FROM servers WHERE servers.id = server_roles_v2.server_id AND servers.owner_id = auth.uid())
);

-- ============================================================
-- 3. MODERATOR ASSIGNMENTS
-- ============================================================
DROP TABLE IF EXISTS server_moderators CASCADE;
CREATE TABLE server_moderators (
    server_id UUID NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL DEFAULT 'moderator',
    permissions BIGINT DEFAULT 0,
    assigned_by UUID REFERENCES auth.users(id),
    assigned_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    PRIMARY KEY (server_id, user_id)
);
ALTER TABLE server_moderators ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sm_select" ON server_moderators;
CREATE POLICY "sm_select" ON server_moderators FOR SELECT USING (true);
DROP POLICY IF EXISTS "sm_insert" ON server_moderators;
CREATE POLICY "sm_insert" ON server_moderators FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM servers WHERE servers.id = server_moderators.server_id AND servers.owner_id = auth.uid())
);
DROP POLICY IF EXISTS "sm_delete" ON server_moderators;
CREATE POLICY "sm_delete" ON server_moderators FOR DELETE USING (
    EXISTS (SELECT 1 FROM servers WHERE servers.id = server_moderators.server_id AND servers.owner_id = auth.uid())
);

-- ============================================================
-- 4. MODERATION LOG (audit trail)
-- ============================================================
DROP TABLE IF EXISTS moderation_logs CASCADE;
CREATE TABLE moderation_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    server_id UUID NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    moderator_id UUID NOT NULL,
    target_id UUID,
    action VARCHAR(50) NOT NULL,
    reason TEXT,
    details JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_modlog_server ON moderation_logs(server_id);
CREATE INDEX IF NOT EXISTS idx_modlog_created ON moderation_logs(created_at DESC);
ALTER TABLE moderation_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "modlog_select" ON moderation_logs;
CREATE POLICY "modlog_select" ON moderation_logs FOR SELECT USING (true);
DROP POLICY IF EXISTS "modlog_insert" ON moderation_logs;
CREATE POLICY "modlog_insert" ON moderation_logs FOR INSERT WITH CHECK (true);

-- ============================================================
-- 5. BOT GATEWAY EVENTS (real-time event queue)
-- ============================================================
DROP TABLE IF EXISTS bot_gateway_events CASCADE;
CREATE TABLE bot_gateway_events (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    bot_id UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}',
    processed BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bge_bot ON bot_gateway_events(bot_id);
CREATE INDEX IF NOT EXISTS idx_bge_processed ON bot_gateway_events(processed, created_at);
ALTER TABLE bot_gateway_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bge_select" ON bot_gateway_events;
CREATE POLICY "bge_select" ON bot_gateway_events FOR SELECT USING (
    EXISTS (SELECT 1 FROM bots WHERE bots.id = bot_gateway_events.bot_id AND bots.owner_id = auth.uid())
);
DROP POLICY IF EXISTS "bge_insert" ON bot_gateway_events;
CREATE POLICY "bge_insert" ON bot_gateway_events FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "bge_update" ON bot_gateway_events;
CREATE POLICY "bge_update" ON bot_gateway_events FOR UPDATE USING (
    EXISTS (SELECT 1 FROM bots WHERE bots.id = bot_gateway_events.bot_id AND bots.owner_id = auth.uid())
);

-- ============================================================
-- 6. BOT API TOKENS (for REST API auth)
-- ============================================================
DROP TABLE IF EXISTS bot_api_tokens CASCADE;
CREATE TABLE bot_api_tokens (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    bot_id UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    scopes TEXT[] DEFAULT '{bot}',
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
ALTER TABLE bot_api_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bat_select" ON bot_api_tokens;
CREATE POLICY "bat_select" ON bot_api_tokens FOR SELECT USING (
    EXISTS (SELECT 1 FROM bots WHERE bots.id = bot_api_tokens.bot_id AND bots.owner_id = auth.uid())
);
DROP POLICY IF EXISTS "bat_insert" ON bot_api_tokens;
CREATE POLICY "bat_insert" ON bot_api_tokens FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM bots WHERE bots.id = bot_api_tokens.bot_id AND bots.owner_id = auth.uid())
);
DROP POLICY IF EXISTS "bat_delete" ON bot_api_tokens;
CREATE POLICY "bat_delete" ON bot_api_tokens FOR DELETE USING (
    EXISTS (SELECT 1 FROM bots WHERE bots.id = bot_api_tokens.bot_id AND bots.owner_id = auth.uid())
);

-- ============================================================
-- 7. BOT RPC FUNCTIONS
-- ============================================================

-- Get all bots in a server
CREATE OR REPLACE FUNCTION get_server_bots(p_server_id UUID)
RETURNS TABLE (
    bot_id UUID,
    bot_name TEXT,
    bot_avatar TEXT,
    bot_description TEXT,
    bot_status VARCHAR(20),
    bot_total_commands INTEGER,
    invited_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT b.id, b.name, b.avatar, b.description, b.status, b.total_commands, bi.created_at
    FROM bot_invites bi
    JOIN bots b ON b.id = bi.bot_id
    WHERE bi.server_id = p_server_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get bot's channels (for bot to list channels it can see)
CREATE OR REPLACE FUNCTION get_bot_channels(p_bot_id UUID)
RETURNS TABLE (
    channel_id UUID,
    channel_name TEXT,
    channel_type TEXT,
    server_id UUID
) AS $$
BEGIN
    RETURN QUERY
    SELECT DISTINCT ch.id, ch.name, ch.type, ch.server_id
    FROM channels ch
    JOIN bot_invites bi ON bi.server_id = ch.server_id
    WHERE bi.bot_id = p_bot_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get bot's members (for bot to list members in servers it's in)
CREATE OR REPLACE FUNCTION get_bot_members(p_bot_id UUID, p_server_id UUID)
RETURNS TABLE (
    user_id UUID,
    username TEXT,
    discriminator TEXT,
    avatar TEXT,
    roles TEXT[],
    online BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT p.user_id, p.username, p.discriminator, p.avatar, sm.roles,
           COALESCE(up.online, false)
    FROM server_members sm
    JOIN profiles p ON p.user_id = sm.user_id
    LEFT JOIN user_presence up ON up.user_id = sm.user_id
    WHERE sm.server_id = p_server_id
    AND EXISTS (SELECT 1 FROM bot_invites bi WHERE bi.bot_id = p_bot_id AND bi.server_id = p_server_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bot sends a message
CREATE OR REPLACE FUNCTION bot_send_message(
    p_bot_id UUID,
    p_channel_id UUID,
    p_content TEXT,
    p_embed JSONB DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_msg_id TEXT;
    v_bot_name TEXT;
    v_bot_avatar TEXT;
BEGIN
    -- Check bot has permission
    IF NOT EXISTS (
        SELECT 1 FROM bot_invites bi
        JOIN channels ch ON ch.server_id = bi.server_id
        WHERE bi.bot_id = p_bot_id AND ch.id = p_channel_id
    ) THEN
        RETURN jsonb_build_object('error', 'Bot not in this server');
    END IF;

    SELECT name, avatar INTO v_bot_name, v_bot_avatar FROM bots WHERE id = p_bot_id;
    v_msg_id := encode(gen_random_bytes(12), 'hex');

    INSERT INTO messages (id, channel_id, author_id, content, created_at)
    VALUES (v_msg_id, p_channel_id, p_bot_id::text, p_content, NOW());

    RETURN jsonb_build_object(
        'id', v_msg_id,
        'bot_name', v_bot_name,
        'content', p_content,
        'channel_id', p_channel_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bot edits a message
CREATE OR REPLACE FUNCTION bot_edit_message(
    p_bot_id UUID,
    p_message_id TEXT,
    p_content TEXT
)
RETURNS JSONB AS $$
BEGIN
    UPDATE messages SET content = p_content
    WHERE id = p_message_id AND author_id = p_bot_id::text;

    IF FOUND THEN
        RETURN jsonb_build_object('success', true);
    ELSE
        RETURN jsonb_build_object('error', 'Message not found or not owned by bot');
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bot deletes a message
CREATE OR REPLACE FUNCTION bot_delete_message(
    p_bot_id UUID,
    p_message_id TEXT
)
RETURNS JSONB AS $$
BEGIN
    DELETE FROM messages WHERE id = p_message_id AND author_id = p_bot_id::text;
    IF FOUND THEN
        RETURN jsonb_build_object('success', true);
    ELSE
        RETURN jsonb_build_object('error', 'Message not found or not owned by bot');
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bot kicks a member
CREATE OR REPLACE FUNCTION bot_kick_member(
    p_bot_id UUID,
    p_server_id UUID,
    p_user_id UUID,
    p_reason TEXT DEFAULT ''
)
RETURNS JSONB AS $$
DECLARE
    v_has_perm BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM bot_permissions bp
        WHERE bp.bot_id = p_bot_id
        AND bp.server_id = p_server_id
        AND (bp.permissions & 16384) > 0
    ) INTO v_has_perm;

    IF NOT v_has_perm THEN
        RETURN jsonb_build_object('error', 'Bot lacks KICK_MEMBERS permission');
    END IF;

    DELETE FROM server_members WHERE server_id = p_server_id AND user_id = p_user_id;

    INSERT INTO moderation_logs (server_id, moderator_id, target_id, action, reason)
    VALUES (p_server_id, p_bot_id::uuid, p_user_id, 'kick', p_reason);

    RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bot bans a member
CREATE OR REPLACE FUNCTION bot_ban_member(
    p_bot_id UUID,
    p_server_id UUID,
    p_user_id UUID,
    p_reason TEXT DEFAULT '',
    p_delete_days INTEGER DEFAULT 0
)
RETURNS JSONB AS $$
DECLARE
    v_has_perm BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM bot_permissions bp
        WHERE bp.bot_id = p_bot_id
        AND bp.server_id = p_server_id
        AND (bp.permissions & 32768) > 0
    ) INTO v_has_perm;

    IF NOT v_has_perm THEN
        RETURN jsonb_build_object('error', 'Bot lacks BAN_MEMBERS permission');
    END IF;

    INSERT INTO server_bans (server_id, user_id, reason)
    VALUES (p_server_id, p_user_id, p_reason)
    ON CONFLICT (server_id, user_id) DO UPDATE SET reason = p_reason;

    DELETE FROM server_members WHERE server_id = p_server_id AND user_id = p_user_id;

    INSERT INTO moderation_logs (server_id, moderator_id, target_id, action, reason)
    VALUES (p_server_id, p_bot_id::uuid, p_user_id, 'ban', p_reason);

    RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bot creates a channel
CREATE OR REPLACE FUNCTION bot_create_channel(
    p_bot_id UUID,
    p_server_id UUID,
    p_name TEXT,
    p_type TEXT DEFAULT 'TextChannel'
)
RETURNS JSONB AS $$
DECLARE
    v_has_perm BOOLEAN;
    v_channel_id UUID;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM bot_permissions bp
        WHERE bp.bot_id = p_bot_id
        AND bp.server_id = p_server_id
        AND (bp.permissions & 1024) > 0
    ) INTO v_has_perm;

    IF NOT v_has_perm THEN
        RETURN jsonb_build_object('error', 'Bot lacks MANAGE_CHANNELS permission');
    END IF;

    v_channel_id := gen_random_uuid();
    INSERT INTO channels (id, server_id, name, type)
    VALUES (v_channel_id, p_server_id, p_name, p_type);

    INSERT INTO moderation_logs (server_id, moderator_id, action, details)
    VALUES (p_server_id, p_bot_id::uuid, 'channel_create', jsonb_build_object('channel_name', p_name));

    RETURN jsonb_build_object('success', true, 'channel_id', v_channel_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bot deletes a channel
CREATE OR REPLACE FUNCTION bot_delete_channel(
    p_bot_id UUID,
    p_channel_id UUID
)
RETURNS JSONB AS $$
DECLARE
    v_has_perm BOOLEAN;
    v_server_id UUID;
BEGIN
    SELECT ch.server_id INTO v_server_id FROM channels ch WHERE ch.id = p_channel_id;

    SELECT EXISTS (
        SELECT 1 FROM bot_permissions bp
        WHERE bp.bot_id = p_bot_id
        AND bp.server_id = v_server_id
        AND (bp.permissions & 1024) > 0
    ) INTO v_has_perm;

    IF NOT v_has_perm THEN
        RETURN jsonb_build_object('error', 'Bot lacks MANAGE_CHANNELS permission');
    END IF;

    DELETE FROM channels WHERE id = p_channel_id;

    INSERT INTO moderation_logs (server_id, moderator_id, action, details)
    VALUES (v_server_id, p_bot_id::uuid, 'channel_delete', jsonb_build_object('channel_id', p_channel_id));

    RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bot assigns a role to a member
CREATE OR REPLACE FUNCTION bot_assign_role(
    p_bot_id UUID,
    p_server_id UUID,
    p_user_id UUID,
    p_role TEXT
)
RETURNS JSONB AS $$
DECLARE
    v_has_perm BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM bot_permissions bp
        WHERE bp.bot_id = p_bot_id
        AND bp.server_id = p_server_id
        AND (bp.permissions & 4096) > 0
    ) INTO v_has_perm;

    IF NOT v_has_perm THEN
        RETURN jsonb_build_object('error', 'Bot lacks MANAGE_ROLES permission');
    END IF;

    UPDATE server_members
    SET roles = array_append(roles, p_role)
    WHERE server_id = p_server_id AND user_id = p_user_id
    AND NOT (roles @> ARRAY[p_role]::TEXT[]);

    RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bot removes a role from a member
CREATE OR REPLACE FUNCTION bot_remove_role(
    p_bot_id UUID,
    p_server_id UUID,
    p_user_id UUID,
    p_role TEXT
)
RETURNS JSONB AS $$
DECLARE
    v_has_perm BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM bot_permissions bp
        WHERE bp.bot_id = p_bot_id
        AND bp.server_id = p_server_id
        AND (bp.permissions & 4096) > 0
    ) INTO v_has_perm;

    IF NOT v_has_perm THEN
        RETURN jsonb_build_object('error', 'Bot lacks MANAGE_ROLES permission');
    END IF;

    UPDATE server_members
    SET roles = array_remove(roles, p_role)
    WHERE server_id = p_server_id AND user_id = p_user_id;

    RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bot gets server info
CREATE OR REPLACE FUNCTION bot_get_server(p_bot_id UUID, p_server_id UUID)
RETURNS JSONB AS $$
DECLARE
    v_server RECORD;
    v_member_count INTEGER;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM bot_invites WHERE bot_id = p_bot_id AND server_id = p_server_id) THEN
        RETURN jsonb_build_object('error', 'Bot not in server');
    END IF;

    SELECT * INTO v_server FROM servers WHERE id = p_server_id;
    SELECT COUNT(*) INTO v_member_count FROM server_members WHERE server_id = p_server_id;

    RETURN jsonb_build_object(
        'id', v_server.id,
        'name', v_server.name,
        'owner_id', v_server.owner_id,
        'member_count', v_member_count,
        'description', v_server.description,
        'banner', v_server.banner
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bot gets online members
CREATE OR REPLACE FUNCTION bot_get_online_members(p_bot_id UUID, p_server_id UUID)
RETURNS JSONB AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM bot_invites WHERE bot_id = p_bot_id AND server_id = p_server_id) THEN
        RETURN jsonb_build_object('error', 'Bot not in server');
    END IF;

    RETURN (
        SELECT jsonb_agg(jsonb_build_object(
            'user_id', p.user_id,
            'username', p.username,
            'discriminator', p.discriminator,
            'online', COALESCE(up.online, false)
        ))
        FROM server_members sm
        JOIN profiles p ON p.user_id = sm.user_id
        LEFT JOIN user_presence up ON up.user_id = sm.user_id
        WHERE sm.server_id = p_server_id
        AND COALESCE(up.online, false) = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bot gets messages from a channel
CREATE OR REPLACE FUNCTION bot_get_messages(
    p_bot_id UUID,
    p_channel_id UUID,
    p_limit INTEGER DEFAULT 50
)
RETURNS JSONB AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM bot_invites bi
        JOIN channels ch ON ch.server_id = bi.server_id
        WHERE bi.bot_id = p_bot_id AND ch.id = p_channel_id
    ) THEN
        RETURN jsonb_build_object('error', 'Bot not in this server');
    END IF;

    RETURN (
        SELECT jsonb_agg(jsonb_build_object(
            'id', m.id,
            'content', m.content,
            'author_id', m.author_id,
            'channel_id', m.channel_id,
            'created_at', m.created_at
        ))
        FROM messages m
        WHERE m.channel_id = p_channel_id
        ORDER BY m.created_at DESC
        LIMIT p_limit
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- 8. BOT PERMISSIONS TABLE
-- ============================================================
DROP TABLE IF EXISTS bot_permissions CASCADE;
CREATE TABLE bot_permissions (
    bot_id UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    server_id UUID NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    permissions BIGINT DEFAULT 0,
    PRIMARY KEY (bot_id, server_id)
);
ALTER TABLE bot_permissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bp_select" ON bot_permissions;
CREATE POLICY "bp_select" ON bot_permissions FOR SELECT USING (true);
DROP POLICY IF EXISTS "bp_insert" ON bot_permissions;
CREATE POLICY "bp_insert" ON bot_permissions FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "bp_update" ON bot_permissions;
CREATE POLICY "bp_update" ON bot_permissions FOR UPDATE USING (
    EXISTS (SELECT 1 FROM bots WHERE bots.id = bot_permissions.bot_id AND bots.owner_id = auth.uid())
);
DROP POLICY IF EXISTS "bp_delete" ON bot_permissions;
CREATE POLICY "bp_delete" ON bot_permissions FOR DELETE USING (
    EXISTS (SELECT 1 FROM bots WHERE bots.id = bot_permissions.bot_id AND bots.owner_id = auth.uid())
);

-- ============================================================
-- 9. HELPER: Check if user is admin/mod of a server
-- ============================================================
CREATE OR REPLACE FUNCTION is_server_admin(p_server_id UUID, p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM servers WHERE id = p_server_id AND owner_id = p_user_id
    ) OR EXISTS (
        SELECT 1 FROM server_moderators WHERE server_id = p_server_id AND user_id = p_user_id AND role = 'admin'
    ) OR EXISTS (
        SELECT 1 FROM server_roles_v2 sr
        JOIN server_members sm ON sm.server_id = sr.server_id AND sm.user_id = p_user_id
        WHERE sr.server_id = p_server_id AND sr.is_admin_role = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION is_server_moderator(p_server_id UUID, p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN is_server_admin(p_server_id, p_user_id) OR EXISTS (
        SELECT 1 FROM server_moderators WHERE server_id = p_server_id AND user_id = p_user_id
    ) OR EXISTS (
        SELECT 1 FROM server_roles_v2 sr
        JOIN server_members sm ON sm.server_id = sr.server_id AND sm.user_id = p_user_id
        WHERE sr.server_id = p_server_id AND sr.is_mod_role = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- 10. TRIGGER: Auto-mark stale bots offline
-- ============================================================
CREATE OR REPLACE FUNCTION check_bot_heartbeats()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE bots SET status = 'offline'
    WHERE status = 'online'
    AND last_heartbeat < NOW() - INTERVAL '2 minutes';
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_check_heartbeats ON bot_gateway_events;
CREATE TRIGGER trigger_check_heartbeats
    AFTER INSERT ON bot_gateway_events
    FOR EACH ROW EXECUTE FUNCTION check_bot_heartbeats();

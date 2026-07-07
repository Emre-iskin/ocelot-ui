-- ============================================================
-- REMAINING SQL — Run this single file in Supabase Dashboard
-- ============================================================

-- 1. Voice Channel Sessions
CREATE TABLE IF NOT EXISTS voice_sessions (
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    channel_id UUID NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    is_muted BOOLEAN DEFAULT FALSE NOT NULL,
    is_deafened BOOLEAN DEFAULT FALSE NOT NULL,
    PRIMARY KEY (user_id, channel_id)
);
CREATE INDEX IF NOT EXISTS idx_vs_channel ON voice_sessions(channel_id);
ALTER TABLE voice_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "vs_select" ON voice_sessions;
CREATE POLICY "vs_select" ON voice_sessions FOR SELECT USING (true);
DROP POLICY IF EXISTS "vs_insert" ON voice_sessions;
CREATE POLICY "vs_insert" ON voice_sessions FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "vs_update" ON voice_sessions;
CREATE POLICY "vs_update" ON voice_sessions FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "vs_delete" ON voice_sessions;
CREATE POLICY "vs_delete" ON voice_sessions FOR DELETE USING (auth.uid() = user_id);

-- 2. Profile Columns (about_me, banner, status)
DO $$ BEGIN
    ALTER TABLE profiles ADD COLUMN IF NOT EXISTS about_me VARCHAR(4096);
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE profiles ADD COLUMN IF NOT EXISTS banner TEXT;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE profiles ADD COLUMN IF NOT EXISTS status VARCHAR(1024);
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- 3. Bot Invites (servers a bot is added to)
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
    EXISTS (SELECT 1 FROM servers WHERE servers.id = bot_invites.server_id AND servers.owner_id = auth.uid())
);
DROP POLICY IF EXISTS "bot_invites_delete" ON bot_invites;
CREATE POLICY "bot_invites_delete" ON bot_invites FOR DELETE USING (
    EXISTS (SELECT 1 FROM servers WHERE servers.id = bot_invites.server_id AND servers.owner_id = auth.uid())
);
CREATE INDEX IF NOT EXISTS idx_bot_invites_server ON bot_invites(server_id);

-- 4. Bot Commands (slash commands)
CREATE TABLE IF NOT EXISTS bot_commands (
    bot_id UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    name VARCHAR(32) NOT NULL,
    description VARCHAR(100) DEFAULT '',
    options JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (bot_id, name)
);
ALTER TABLE bot_commands ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "bc_select_public" ON bot_commands;
CREATE POLICY "bc_select_public" ON bot_commands
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM bots WHERE bots.id = bot_commands.bot_id AND bots.public = TRUE)
    );
DROP POLICY IF EXISTS "bc_manage_owner" ON bot_commands;
CREATE POLICY "bc_manage_owner" ON bot_commands
    FOR ALL USING (
        EXISTS (SELECT 1 FROM bots WHERE bots.id = bot_commands.bot_id AND bots.owner_id = auth.uid())
    );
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

-- 4. Server Settings: Bans, Categories, Roles, Description/Banner
DO $$ BEGIN
    ALTER TABLE servers ADD COLUMN IF NOT EXISTS description VARCHAR(4096);
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE servers ADD COLUMN IF NOT EXISTS banner TEXT;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE servers ADD COLUMN IF NOT EXISTS default_permissions BIGINT DEFAULT 0;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE server_members ADD COLUMN IF NOT EXISTS roles TEXT[] DEFAULT '{}';
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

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

-- 5. Attachments column on messages + typing_indicators RLS fix
ALTER TABLE messages ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]';
DROP POLICY IF EXISTS "ti_insert" ON typing_indicators;
CREATE POLICY "ti_insert" ON typing_indicators FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "ti_update" ON typing_indicators;
CREATE POLICY "ti_update" ON typing_indicators FOR UPDATE USING (true);

-- 6. Community Themes (Discover Themes feature)
DROP TABLE IF EXISTS community_themes CASCADE;
CREATE TABLE community_themes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    creator_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    creator_name TEXT NOT NULL,
    description TEXT,
    version TEXT DEFAULT '1.0.0',
    tags TEXT[] DEFAULT '{}',
    is_dark BOOLEAN DEFAULT true,
    primary_color TEXT,
    accent_color TEXT,
    background_color TEXT,
    surface_color TEXT,
    text_color TEXT,
    theme_data JSONB NOT NULL,
    downloads INTEGER DEFAULT 0,
    likes INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ct_creator ON community_themes(creator_id);
CREATE INDEX IF NOT EXISTS idx_ct_slug ON community_themes(slug);
CREATE INDEX IF NOT EXISTS idx_ct_tags ON community_themes USING GIN(tags);
CREATE INDEX IF NOT EXISTS idx_ct_downloads ON community_themes(downloads DESC);
ALTER TABLE community_themes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ct_select" ON community_themes;
CREATE POLICY "ct_select" ON community_themes FOR SELECT USING (true);
DROP POLICY IF EXISTS "ct_insert" ON community_themes;
CREATE POLICY "ct_insert" ON community_themes FOR INSERT WITH CHECK (auth.uid() = creator_id);
DROP POLICY IF EXISTS "ct_update" ON community_themes;
CREATE POLICY "ct_update" ON community_themes FOR UPDATE USING (auth.uid() = creator_id);
DROP POLICY IF EXISTS "ct_delete" ON community_themes;
CREATE POLICY "ct_delete" ON community_themes FOR DELETE USING (auth.uid() = creator_id);

CREATE OR REPLACE FUNCTION increment_theme_downloads(theme_id UUID)
RETURNS void AS $$
BEGIN
    UPDATE community_themes SET downloads = downloads + 1 WHERE id = theme_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION increment_theme_likes(theme_id UUID)
RETURNS void AS $$
BEGIN
    UPDATE community_themes SET likes = likes + 1 WHERE id = theme_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION decrement_theme_likes(theme_id UUID)
RETURNS void AS $$
BEGIN
    UPDATE community_themes SET likes = GREATEST(0, likes - 1) WHERE id = theme_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION update_community_themes_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_community_themes_updated_at ON community_themes;
CREATE TRIGGER set_community_themes_updated_at
    BEFORE UPDATE ON community_themes
    FOR EACH ROW EXECUTE FUNCTION update_community_themes_updated_at();

-- 7. Custom Emojis
DROP TABLE IF EXISTS emojis CASCADE;
CREATE TABLE emojis (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(32) NOT NULL,
    creator_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    animated BOOLEAN DEFAULT false,
    available BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_emojis_creator ON emojis(creator_id);
CREATE INDEX IF NOT EXISTS idx_emojis_name ON emojis(name);
CREATE INDEX IF NOT EXISTS idx_emojis_available ON emojis(available);
ALTER TABLE emojis ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "emojis_select" ON emojis;
CREATE POLICY "emojis_select" ON emojis FOR SELECT USING (available = true);
DROP POLICY IF EXISTS "emojis_insert" ON emojis;
CREATE POLICY "emojis_insert" ON emojis FOR INSERT WITH CHECK (auth.uid() = creator_id);
DROP POLICY IF EXISTS "emojis_update" ON emojis;
CREATE POLICY "emojis_update" ON emojis FOR UPDATE USING (auth.uid() = creator_id);
DROP POLICY IF EXISTS "emojis_delete" ON emojis;
CREATE POLICY "emojis_delete" ON emojis FOR DELETE USING (auth.uid() = creator_id);

CREATE OR REPLACE FUNCTION update_emojis_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_emojis_updated_at ON emojis;
CREATE TRIGGER set_emojis_updated_at
    BEFORE UPDATE ON emojis
    FOR EACH ROW EXECUTE FUNCTION update_emojis_updated_at();

-- 8. Avatar Frames (image-based with scale)
DROP TABLE IF EXISTS avatar_frames CASCADE;
CREATE TABLE avatar_frames (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    image_url TEXT NOT NULL,
    scale NUMERIC DEFAULT 1.0,
    created_by UUID REFERENCES profiles(user_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
DO $$ BEGIN
    ALTER TABLE profiles ADD COLUMN avatar_frame_id UUID REFERENCES avatar_frames(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_column THEN null;
END $$;
ALTER TABLE avatar_frames ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "af_select" ON avatar_frames;
CREATE POLICY "af_select" ON avatar_frames FOR SELECT USING (true);
DROP POLICY IF EXISTS "af_insert" ON avatar_frames;
CREATE POLICY "af_insert" ON avatar_frames FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.user_id = auth.uid() AND profiles.username = 'EmreZenzei' AND profiles.discriminator = '0001')
);
DROP POLICY IF EXISTS "af_update" ON avatar_frames;
CREATE POLICY "af_update" ON avatar_frames FOR UPDATE USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.user_id = auth.uid() AND profiles.username = 'EmreZenzei' AND profiles.discriminator = '0001')
);
DROP POLICY IF EXISTS "af_delete" ON avatar_frames;
CREATE POLICY "af_delete" ON avatar_frames FOR DELETE USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.user_id = auth.uid() AND profiles.username = 'EmreZenzei' AND profiles.discriminator = '0001')
);

-- 9. User Titles (admin assigns badges)
DROP TABLE IF EXISTS user_titles CASCADE;
CREATE TABLE user_titles (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    emoji TEXT DEFAULT '',
    color TEXT DEFAULT '#FFD700',
    assigned_by UUID REFERENCES profiles(user_id) ON DELETE SET NULL,
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, title)
);
CREATE INDEX IF NOT EXISTS idx_user_titles_user_id ON user_titles(user_id);
ALTER TABLE user_titles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ut_select" ON user_titles;
CREATE POLICY "ut_select" ON user_titles FOR SELECT USING (true);
DROP POLICY IF EXISTS "ut_insert" ON user_titles;
CREATE POLICY "ut_insert" ON user_titles FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.user_id = auth.uid() AND profiles.username = 'EmreZenzei' AND profiles.discriminator = '0001')
);
DROP POLICY IF EXISTS "ut_delete" ON user_titles;
CREATE POLICY "ut_delete" ON user_titles FOR DELETE USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.user_id = auth.uid() AND profiles.username = 'EmreZenzei' AND profiles.discriminator = '0001')
);

-- 10. Reports (Şikayet / Rapor)
DROP TABLE IF EXISTS reports CASCADE;
CREATE TABLE reports (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES profiles(user_id) ON DELETE SET NULL,
    category VARCHAR(32) NOT NULL,
    title VARCHAR(256) NOT NULL,
    description TEXT NOT NULL,
    contact VARCHAR(512),
    status VARCHAR(32) DEFAULT 'pending' NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reports_category ON reports(category);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_created ON reports(created_at DESC);
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "reports_insert" ON reports;
CREATE POLICY "reports_insert" ON reports FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "reports_select_admin" ON reports;
CREATE POLICY "reports_select_admin" ON reports FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.user_id = auth.uid() AND profiles.username = 'EmreZenzei' AND profiles.discriminator = '0001')
);
DROP POLICY IF EXISTS "reports_update_admin" ON reports;
CREATE POLICY "reports_update_admin" ON reports FOR UPDATE USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.user_id = auth.uid() AND profiles.username = 'EmreZenzei' AND profiles.discriminator = '0001')
);
DROP POLICY IF EXISTS "reports_delete_admin" ON reports;
CREATE POLICY "reports_delete_admin" ON reports FOR DELETE USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.user_id = auth.uid() AND profiles.username = 'EmreZenzei' AND profiles.discriminator = '0001')
);

-- 11. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_messages_channel_id ON messages(channel_id);
CREATE INDEX IF NOT EXISTS idx_messages_author_id ON messages(author_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_channel_created ON messages(channel_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_channel_id_desc ON messages(channel_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_server_members_user_id ON server_members(user_id);
CREATE INDEX IF NOT EXISTS idx_server_members_server_id ON server_members(server_id);
CREATE INDEX IF NOT EXISTS idx_channels_server_id ON channels(server_id);
CREATE INDEX IF NOT EXISTS idx_channels_type ON channels(type);
CREATE INDEX IF NOT EXISTS idx_user_presence_user_id ON user_presence(user_id);
CREATE INDEX IF NOT EXISTS idx_user_settings_user_id ON user_settings(user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_username ON profiles(username);
CREATE INDEX IF NOT EXISTS idx_server_invites_code ON server_invites(code);
CREATE INDEX IF NOT EXISTS idx_server_invites_server_id ON server_invites(server_id);
CREATE INDEX IF NOT EXISTS idx_channel_members_user_id ON channel_members(user_id);
CREATE INDEX IF NOT EXISTS idx_channel_members_channel_id ON channel_members(channel_id);
CREATE INDEX IF NOT EXISTS idx_server_roles_server ON server_roles(server_id);
CREATE INDEX IF NOT EXISTS idx_typing_channel ON typing_indicators(channel_id);
CREATE INDEX IF NOT EXISTS idx_calls_channel ON calls(channel_id);

-- 12. Performance Views
CREATE OR REPLACE VIEW channel_unread_counts AS
SELECT channel_id, MAX(id) as last_message_id
FROM messages GROUP BY channel_id;

CREATE OR REPLACE VIEW online_user_count AS
SELECT COUNT(*) as count FROM user_presence
WHERE online = true AND last_seen > NOW() - INTERVAL '2 minutes';

CREATE OR REPLACE VIEW server_member_counts AS
SELECT server_id, COUNT(*) as member_count
FROM server_members GROUP BY server_id;

-- 13. Bot System Enhancement (code editor, events, stats)
DROP TABLE IF EXISTS bot_events CASCADE;
DROP TABLE IF EXISTS bot_code CASCADE;
DROP TABLE IF EXISTS bot_stats CASCADE;

CREATE TABLE bot_code (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    bot_id UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    event_type VARCHAR(32) NOT NULL DEFAULT 'message_create',
    code TEXT NOT NULL DEFAULT '// Write your bot code here',
    enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(bot_id, event_type)
);

CREATE TABLE bot_events (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    bot_id UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    event_type VARCHAR(32) NOT NULL,
    channel_id UUID,
    user_id UUID,
    payload JSONB DEFAULT '{}',
    result JSONB,
    error TEXT,
    execution_ms INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_bot_events_bot ON bot_events(bot_id);
CREATE INDEX IF NOT EXISTS idx_bot_events_created ON bot_events(created_at DESC);

CREATE TABLE bot_stats (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    bot_id UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
    stat_date DATE NOT NULL DEFAULT CURRENT_DATE,
    commands_executed INTEGER DEFAULT 0,
    messages_processed INTEGER DEFAULT 0,
    errors_count INTEGER DEFAULT 0,
    avg_execution_ms NUMERIC DEFAULT 0,
    UNIQUE(bot_id, stat_date)
);
CREATE INDEX IF NOT EXISTS idx_bot_stats_bot ON bot_stats(bot_id);

DO $$ BEGIN ALTER TABLE bots ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'offline'; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE bots ADD COLUMN IF NOT EXISTS last_heartbeat TIMESTAMPTZ; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE bots ADD COLUMN IF NOT EXISTS uptime_seconds INTEGER DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE bots ADD COLUMN IF NOT EXISTS total_commands INTEGER DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE bots ADD COLUMN IF NOT EXISTS prefix VARCHAR(10) DEFAULT '!'; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE bots ADD COLUMN IF NOT EXISTS language VARCHAR(20) DEFAULT 'javascript'; EXCEPTION WHEN duplicate_column THEN NULL; END $$;

ALTER TABLE bot_code ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "bot_code_owner" ON bot_code;
CREATE POLICY "bot_code_owner" ON bot_code FOR ALL USING (
    EXISTS (SELECT 1 FROM bots WHERE bots.id = bot_code.bot_id AND bots.owner_id = auth.uid())
);

ALTER TABLE bot_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "bot_events_owner" ON bot_events;
CREATE POLICY "bot_events_owner" ON bot_events FOR SELECT USING (
    EXISTS (SELECT 1 FROM bots WHERE bots.id = bot_events.bot_id AND bots.owner_id = auth.uid())
);
DROP POLICY IF EXISTS "bot_events_insert" ON bot_events;
CREATE POLICY "bot_events_insert" ON bot_events FOR INSERT WITH CHECK (true);

ALTER TABLE bot_stats ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "bot_stats_owner" ON bot_stats;
CREATE POLICY "bot_stats_owner" ON bot_stats FOR ALL USING (
    EXISTS (SELECT 1 FROM bots WHERE bots.id = bot_stats.bot_id AND bots.owner_id = auth.uid())
);

DROP TRIGGER IF EXISTS update_bot_code_updated_at ON bot_code;
CREATE TRIGGER update_bot_code_updated_at BEFORE UPDATE ON bot_code FOR EACH ROW EXECUTE FUNCTION update_updated_at();

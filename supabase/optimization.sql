-- SUPABASE OPTIMIZATION - Safe version
-- Only indexes tables that definitely exist

-- Messages (her zaman var)
CREATE INDEX IF NOT EXISTS idx_messages_channel_id ON messages(channel_id);
CREATE INDEX IF NOT EXISTS idx_messages_author_id ON messages(author_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_channel_created ON messages(channel_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_channel_id_desc ON messages(channel_id, id DESC);

-- Server members (her zaman var)
CREATE INDEX IF NOT EXISTS idx_server_members_user_id ON server_members(user_id);
CREATE INDEX IF NOT EXISTS idx_server_members_server_id ON server_members(server_id);

-- Channels (her zaman var)
CREATE INDEX IF NOT EXISTS idx_channels_server_id ON channels(server_id);
CREATE INDEX IF NOT EXISTS idx_channels_type ON channels(type);

-- Presence (her zaman var)
CREATE INDEX IF NOT EXISTS idx_user_presence_user_id ON user_presence(user_id);

-- User settings (her zaman var)
CREATE INDEX IF NOT EXISTS idx_user_settings_user_id ON user_settings(user_id);

-- Profiles (her zaman var)
CREATE INDEX IF NOT EXISTS idx_profiles_username ON profiles(username);

-- Server invites (her zaman var)
CREATE INDEX IF NOT EXISTS idx_server_invites_code ON server_invites(code);
CREATE INDEX IF NOT EXISTS idx_server_invites_server_id ON server_invites(server_id);

-- Channel members (her zaman var)
CREATE INDEX IF NOT EXISTS idx_channel_members_user_id ON channel_members(user_id);
CREATE INDEX IF NOT EXISTS idx_channel_members_channel_id ON channel_members(channel_id);



-- Server roles (her zaman var)
CREATE INDEX IF NOT EXISTS idx_server_roles_server ON server_roles(server_id);



-- Typing indicators (her zaman var)
CREATE INDEX IF NOT EXISTS idx_typing_channel ON typing_indicators(channel_id);

-- Calls (her zaman var)
CREATE INDEX IF NOT EXISTS idx_calls_channel ON calls(channel_id);

-- Views
CREATE OR REPLACE VIEW channel_unread_counts AS
SELECT channel_id, MAX(id) as last_message_id
FROM messages GROUP BY channel_id;

CREATE OR REPLACE VIEW online_user_count AS
SELECT COUNT(*) as count FROM user_presence
WHERE online = true AND last_seen > NOW() - INTERVAL '2 minutes';

CREATE OR REPLACE VIEW server_member_counts AS
SELECT server_id, COUNT(*) as member_count
FROM server_members GROUP BY server_id;

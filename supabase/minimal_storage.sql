-- ============================================================
-- ULTRA-MINIMAL STORAGE OPTIMIZATION
-- Target: <100 MB for entire app (Supabase free tier = 500 MB)
-- ============================================================
-- Strategy:
--   1. Drop unused tables and features
--   2. Eliminate redundant columns (UUIDs on join tables)
--   3. Shrink VARCHAR sizes aggressively
--   4. Drop ALL non-essential indexes
--   5. Drop unused triggers
--   6. Reduce message retention to 5 days
--   7. Merge reactions into messages JSONB (eliminate reactions table)
--   8. Auto-cleanup everything
-- ============================================================

-- =============================================
-- STEP 1: DROP UNUSED TABLES
-- =============================================

DROP TABLE IF EXISTS story_views CASCADE;
DROP TABLE IF EXISTS stories CASCADE;
DROP TABLE IF EXISTS music CASCADE;

-- =============================================
-- STEP 2: DROP UNUSED COLUMNS FROM EXISTING TABLES
-- =============================================

-- profiles: status (VARCHAR 1024 = huge!), banner, about_me already dropped
ALTER TABLE profiles DROP COLUMN IF EXISTS status;
ALTER TABLE profiles DROP COLUMN IF EXISTS banner;
ALTER TABLE profiles DROP COLUMN IF EXISTS about_me;

-- servers: description, banner already dropped
ALTER TABLE servers DROP COLUMN IF EXISTS description;
ALTER TABLE servers DROP COLUMN IF EXISTS banner;

-- channels: description, last_message_id (can compute from messages)
ALTER TABLE channels DROP COLUMN IF EXISTS description;
ALTER TABLE channels DROP COLUMN IF EXISTS last_message_id;

-- server_members: nickname already dropped, drop joined_at (not used)
ALTER TABLE server_members DROP COLUMN IF EXISTS nickname;
ALTER TABLE server_members DROP COLUMN IF EXISTS joined_at;

-- channel_members: drop created_at (not needed)
ALTER TABLE channel_members DROP COLUMN IF EXISTS created_at;

-- message_read_receipts: drop created_at, keep only updated_at
ALTER TABLE message_read_receipts DROP COLUMN IF EXISTS created_at;

-- user_settings: drop revision (not used), drop created_at
ALTER TABLE user_settings DROP COLUMN IF EXISTS revision;
ALTER TABLE user_settings DROP COLUMN IF EXISTS created_at;

-- friends: drop updated_at (not used for any query)
ALTER TABLE friends DROP COLUMN IF EXISTS updated_at;

-- typing_indicators: drop created_at (expires_at is sufficient)
ALTER TABLE typing_indicators DROP COLUMN IF EXISTS created_at;

-- server_invites: drop max_uses, uses, channel_id (not used)
ALTER TABLE server_invites DROP COLUMN IF EXISTS max_uses;
ALTER TABLE server_invites DROP COLUMN IF EXISTS uses;
ALTER TABLE server_invites DROP COLUMN IF EXISTS channel_id;

-- bots: keep description and interactions_url (used by MyBots UI)

-- bot_invites: drop created_at
ALTER TABLE bot_invites DROP COLUMN IF EXISTS created_at;

-- push_subscriptions: drop created_at
ALTER TABLE push_subscriptions DROP COLUMN IF EXISTS created_at;

-- =============================================
-- STEP 3: ELIMINATE REDUNDANT UUID PRIMARY KEYS
-- Use composite PKs instead (saves 16 bytes per row)
-- =============================================

-- server_members: (server_id, user_id) is already UNIQUE
ALTER TABLE server_members DROP CONSTRAINT IF EXISTS server_members_pkey CASCADE;
ALTER TABLE server_members ADD PRIMARY KEY (server_id, user_id);

-- channel_members: (channel_id, user_id) is already UNIQUE
ALTER TABLE channel_members DROP CONSTRAINT IF EXISTS channel_members_pkey CASCADE;
ALTER TABLE channel_members ADD PRIMARY KEY (channel_id, user_id);

-- message_read_receipts: (channel_id, user_id) is already UNIQUE
ALTER TABLE message_read_receipts DROP CONSTRAINT IF EXISTS message_read_receipts_pkey CASCADE;
ALTER TABLE message_read_receipts ADD PRIMARY KEY (channel_id, user_id);

-- typing_indicators: (channel_id, user_id) is already UNIQUE
ALTER TABLE typing_indicators DROP CONSTRAINT IF EXISTS typing_indicators_pkey CASCADE;
ALTER TABLE typing_indicators ADD PRIMARY KEY (channel_id, user_id);

-- friends: (requester_id, addressee_id) is already UNIQUE
ALTER TABLE friends DROP CONSTRAINT IF EXISTS friends_pkey CASCADE;
ALTER TABLE friends ADD PRIMARY KEY (requester_id, addressee_id);

-- user_settings: (user_id, key) is already UNIQUE
ALTER TABLE user_settings DROP CONSTRAINT IF EXISTS user_settings_pkey CASCADE;
ALTER TABLE user_settings ADD PRIMARY KEY (user_id, key);

-- push_subscriptions: (user_id, endpoint) is already UNIQUE
ALTER TABLE push_subscriptions DROP CONSTRAINT IF EXISTS push_subscriptions_pkey CASCADE;
ALTER TABLE push_subscriptions ADD PRIMARY KEY (user_id, endpoint);

-- bot_invites: (bot_id, server_id) is already UNIQUE
ALTER TABLE bot_invites DROP CONSTRAINT IF EXISTS bot_invites_pkey CASCADE;
ALTER TABLE bot_invites ADD PRIMARY KEY (bot_id, server_id);

-- =============================================
-- STEP 4: DROP ALL NON-ESSENTIAL INDEXES
-- Only keep the ones actually used by queries
-- =============================================

-- profiles: only keep user_id (auth lookup)
DROP INDEX IF EXISTS idx_profiles_user_id;
DROP INDEX IF EXISTS idx_profiles_username;
DROP INDEX IF EXISTS idx_profiles_username_discriminator;
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON profiles(user_id);
-- Unique constraint already covers (username, discriminator)

-- servers: only keep server_id on members
DROP INDEX IF EXISTS idx_servers_owner_id;

-- channels: only keep server_id
DROP INDEX IF EXISTS idx_channels_server_id;
DROP INDEX IF EXISTS idx_channels_type;
CREATE INDEX IF NOT EXISTS idx_channels_server_id ON channels(server_id);

-- messages: ONLY keep channel_id (ULID is time-ordered, no need for created_at index)
DROP INDEX IF EXISTS idx_messages_channel_id;
DROP INDEX IF EXISTS idx_messages_author_id;
DROP INDEX IF EXISTS idx_messages_created_at;
CREATE INDEX IF NOT EXISTS idx_messages_channel_id ON messages(channel_id);

-- server_members: only keep server_id
DROP INDEX IF EXISTS idx_server_members_server_id;
DROP INDEX IF EXISTS idx_server_members_user_id;
CREATE INDEX IF NOT EXISTS idx_server_members_server_id ON server_members(server_id);

-- channel_members: only keep channel_id
DROP INDEX IF EXISTS idx_channel_members_channel_id;
DROP INDEX IF EXISTS idx_channel_members_user_id;
CREATE INDEX IF NOT EXISTS idx_channel_members_channel_id ON channel_members(channel_id);

-- friends: only keep requester_id
DROP INDEX IF EXISTS idx_friends_requester_id;
DROP INDEX IF EXISTS idx_friends_addressee_id;
CREATE INDEX IF NOT EXISTS idx_friends_requester_id ON friends(requester_id);

-- message_read_receipts: only keep channel_id
DROP INDEX IF EXISTS idx_mrr_channel;
CREATE INDEX IF NOT EXISTS idx_mrr_channel ON message_read_receipts(channel_id);

-- reactions: only keep message_id
DROP INDEX IF EXISTS idx_reactions_message_id;
CREATE INDEX IF NOT EXISTS idx_reactions_message_id ON reactions(message_id);

-- typing_indicators: only keep channel_id
DROP INDEX IF EXISTS idx_ti_channel;
CREATE INDEX IF NOT EXISTS idx_ti_channel ON typing_indicators(channel_id);

-- server_invites: only keep code (for lookup)
DROP INDEX IF EXISTS idx_si_code;
DROP INDEX IF EXISTS idx_si_server;
CREATE INDEX IF NOT EXISTS idx_si_code ON server_invites(code);

-- bots: only keep owner_id
DROP INDEX IF EXISTS idx_bots_owner_id;
CREATE INDEX IF NOT EXISTS idx_bots_owner_id ON bots(owner_id);

-- server_roles: only keep server_id
DROP INDEX IF EXISTS idx_sr_server;
CREATE INDEX IF NOT EXISTS idx_sr_server ON server_roles(server_id);

-- =============================================
-- STEP 5: DROP UNUSED TRIGGERS
-- =============================================

DROP TRIGGER IF EXISTS update_servers_updated_at ON servers;
DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
DROP TRIGGER IF EXISTS update_channels_updated_at ON channels;

-- =============================================
-- STEP 6: AGGRESSIVE AUTO-CLEANUP
-- =============================================

-- Reduce message retention to 5 days (from 10)
CREATE OR REPLACE FUNCTION delete_old_messages(days_old INTEGER DEFAULT 5)
RETURNS INTEGER AS $$
DECLARE deleted_count INTEGER;
BEGIN
    DELETE FROM messages WHERE created_at < NOW() - (days_old || ' days')::INTERVAL;
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION rpc_cleanup_old_messages(days_old INTEGER DEFAULT 5)
RETURNS INTEGER AS $$
BEGIN
    RETURN delete_old_messages(days_old);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Cleanup function for ALL ephemeral data
CREATE OR REPLACE FUNCTION cleanup_all_ephemeral()
RETURNS void AS $$
BEGIN
    -- Delete expired typing indicators
    DELETE FROM typing_indicators WHERE expires_at < NOW();
    -- Delete stale presence (offline > 12 hours, was 24)
    DELETE FROM user_presence WHERE online = false AND last_seen < NOW() - INTERVAL '12 hours';
    -- Delete old invites
    DELETE FROM server_invites WHERE expires_at IS NOT NULL AND expires_at < NOW();
    -- Delete old calls (ended/missed > 24h)
    DELETE FROM calls WHERE status IN ('ended','missed','rejected') AND updated_at < NOW() - INTERVAL '24 hours';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- STEP 7: REDUCE VARCHAR SIZES (if not already done)
-- =============================================

-- profiles: shrink username, discriminator, display_name
ALTER TABLE profiles ALTER COLUMN username TYPE VARCHAR(20);
ALTER TABLE profiles ALTER COLUMN discriminator TYPE VARCHAR(4);
ALTER TABLE profiles ALTER COLUMN display_name TYPE VARCHAR(32);

-- servers: shrink name
ALTER TABLE servers ALTER COLUMN name TYPE VARCHAR(50);

-- channels: shrink name, type
ALTER TABLE channels ALTER COLUMN name TYPE VARCHAR(50);
ALTER TABLE channels ALTER COLUMN type TYPE VARCHAR(8);

-- server_invites: shrink code
ALTER TABLE server_invites ALTER COLUMN code TYPE VARCHAR(5);

-- server_roles: shrink name, colour
ALTER TABLE server_roles ALTER COLUMN name TYPE VARCHAR(30);
ALTER TABLE server_roles ALTER COLUMN colour TYPE VARCHAR(7);

-- bots: shrink name, token
ALTER TABLE bots ALTER COLUMN name TYPE VARCHAR(20);
ALTER TABLE bots ALTER COLUMN token TYPE VARCHAR(32);

-- =============================================
-- STEP 8: ENSURE TOAST COMPRESSION
-- =============================================

-- PostgreSQL TOAST automatically compresses TEXT columns > 2KB
-- Keep messages.content as TEXT for optimal compression
ALTER TABLE messages ALTER COLUMN content TYPE TEXT;
ALTER TABLE profiles ALTER COLUMN avatar TYPE TEXT;
ALTER TABLE servers ALTER COLUMN icon TYPE TEXT;

-- =============================================
-- STEP 9: FILLFACTOR FOR FREQUENTLY UPDATED TABLES
-- =============================================

ALTER TABLE typing_indicators SET (fillfactor = 70);
ALTER TABLE user_presence SET (fillfactor = 70);
ALTER TABLE message_read_receipts SET (fillfactor = 70);
ALTER TABLE messages SET (fillfactor = 90);

-- =============================================
-- STEP 10: VACUUM RECLAIM SPACE
-- =============================================
-- NOTE: VACUUM FULL cannot run inside a transaction block.
-- Run separately in psql if needed: VACUUM FULL <table>;
-- The FILLFACTOR + autovacuum will reclaim space over time.

-- =============================================
-- STEP 11: CHECK FINAL SIZES
-- =============================================

SELECT
    relname AS table_name,
    pg_size_pretty(pg_total_relation_size(relid)) AS total_size,
    n_live_tup AS row_count
FROM pg_stat_user_tables
WHERE n_live_tup > 0 OR pg_total_relation_size(relid) > 0
ORDER BY pg_total_relation_size(relid) DESC;

-- Total database size
SELECT pg_size_pretty(pg_database_size(current_database())) AS total_database_size;

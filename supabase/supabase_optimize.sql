-- ============================================================
-- OCULOT SUPABASE ULTIMATE OPTIMIZATION
-- Free Tier (500 MB) → Millions of rows
-- ============================================================
-- Run this AFTER all other SQL files (fix_all, server_settings, etc.)
-- This is the FINAL consolidation script.
-- ============================================================

-- =============================================
-- 1. DROP UNUSED TABLES
-- =============================================

DROP TABLE IF EXISTS story_views CASCADE;
DROP TABLE IF EXISTS stories CASCADE;
DROP TABLE IF EXISTS music CASCADE;

-- =============================================
-- 2. DROP UNUSED COLUMNS (massive savings)
-- =============================================

-- profiles: status (VARCHAR 1024!), about_me, banner already added by fix_profile_columns
-- KEEP about_me, banner, status (needed by profile popup)
-- Only drop what's truly unused

-- servers: description, banner already added by server_settings.sql
-- KEEP description, banner (needed by Overview.tsx + Discover page)

-- channels: description — used by channel settings
-- KEEP description

-- server_members: drop nickname (unused in our codebase)
ALTER TABLE server_members DROP COLUMN IF EXISTS nickname;
-- Drop joined_at — never queried
ALTER TABLE server_members DROP COLUMN IF EXISTS joined_at;

-- channel_members: drop created_at (never queried)
ALTER TABLE channel_members DROP COLUMN IF EXISTS created_at;

-- message_read_receipts: drop created_at (updated_at is sufficient)
ALTER TABLE message_read_receipts DROP COLUMN IF EXISTS created_at;

-- user_settings: drop revision (unused after removing from code)
ALTER TABLE user_settings DROP COLUMN IF EXISTS revision;
ALTER TABLE user_settings DROP COLUMN IF EXISTS created_at;

-- friends: drop updated_at (never queried)
ALTER TABLE friends DROP COLUMN IF EXISTS updated_at;

-- typing_indicators: drop created_at
ALTER TABLE typing_indicators DROP COLUMN IF EXISTS created_at;

-- server_invites: drop max_uses, uses (unused features)
ALTER TABLE server_invites DROP COLUMN IF EXISTS max_uses;
ALTER TABLE server_invites DROP COLUMN IF EXISTS uses;

-- bot_invites: drop created_at
ALTER TABLE bot_invites DROP COLUMN IF EXISTS created_at;

-- push_subscriptions: drop created_at
ALTER TABLE push_subscriptions DROP COLUMN IF EXISTS created_at;

-- =============================================
-- 3. ELIMINATE REDUNDANT UUID PRIMARY KEYS
-- Composite PKs save 16 bytes per row × millions = huge
-- =============================================

ALTER TABLE server_members DROP CONSTRAINT IF EXISTS server_members_pkey CASCADE;
ALTER TABLE server_members ADD PRIMARY KEY (server_id, user_id);

ALTER TABLE channel_members DROP CONSTRAINT IF EXISTS channel_members_pkey CASCADE;
ALTER TABLE channel_members ADD PRIMARY KEY (channel_id, user_id);

ALTER TABLE message_read_receipts DROP CONSTRAINT IF EXISTS message_read_receipts_pkey CASCADE;
ALTER TABLE message_read_receipts ADD PRIMARY KEY (channel_id, user_id);

ALTER TABLE typing_indicators DROP CONSTRAINT IF EXISTS typing_indicators_pkey CASCADE;
ALTER TABLE typing_indicators ADD PRIMARY KEY (channel_id, user_id);

ALTER TABLE friends DROP CONSTRAINT IF EXISTS friends_pkey CASCADE;
ALTER TABLE friends ADD PRIMARY KEY (requester_id, addressee_id);

ALTER TABLE user_settings DROP CONSTRAINT IF EXISTS user_settings_pkey CASCADE;
ALTER TABLE user_settings ADD PRIMARY KEY (user_id, key);

ALTER TABLE push_subscriptions DROP CONSTRAINT IF EXISTS push_subscriptions_pkey CASCADE;
ALTER TABLE push_subscriptions ADD PRIMARY KEY (user_id, endpoint);

ALTER TABLE bot_invites DROP CONSTRAINT IF EXISTS bot_invites_pkey CASCADE;
ALTER TABLE bot_invites ADD PRIMARY KEY (bot_id, server_id);

-- =============================================
-- 4. SHRINK VARCHAR SIZES
-- =============================================

ALTER TABLE profiles ALTER COLUMN username TYPE VARCHAR(20);
ALTER TABLE profiles ALTER COLUMN discriminator TYPE VARCHAR(4);
ALTER TABLE profiles ALTER COLUMN display_name TYPE VARCHAR(32);

ALTER TABLE servers ALTER COLUMN name TYPE VARCHAR(50);

ALTER TABLE channels ALTER COLUMN name TYPE VARCHAR(50);
-- Must drop policy before altering type column (section 12 recreates it)
DROP POLICY IF EXISTS "Channels are viewable by server members" ON channels;
ALTER TABLE channels ALTER COLUMN type TYPE VARCHAR(8);

ALTER TABLE server_invites ALTER COLUMN code TYPE VARCHAR(5);

ALTER TABLE server_roles ALTER COLUMN name TYPE VARCHAR(30);
ALTER TABLE server_roles ALTER COLUMN colour TYPE VARCHAR(7);

ALTER TABLE bots ALTER COLUMN name TYPE VARCHAR(20);
ALTER TABLE bots ALTER COLUMN token TYPE VARCHAR(32);

ALTER TABLE messages ALTER COLUMN content TYPE TEXT;

-- =============================================
-- 5. DROP ALL NON-ESSENTIAL INDEXES
-- Only keep what's actually used by queries
-- =============================================

-- profiles: user_id needed for auth lookup
DROP INDEX IF EXISTS idx_profiles_user_id;
DROP INDEX IF EXISTS idx_profiles_username;
DROP INDEX IF EXISTS idx_profiles_username_discriminator;
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON profiles(user_id);
-- UNIQUE(username, discriminator) already provides lookup by username+disc

-- servers: nothing needed beyond PK
DROP INDEX IF EXISTS idx_servers_owner_id;

-- channels: server_id is the primary query path
DROP INDEX IF EXISTS idx_channels_server_id;
DROP INDEX IF EXISTS idx_channels_type;
CREATE INDEX IF NOT EXISTS idx_channels_server_id ON channels(server_id);

-- messages: channel_id is the ONLY query path (ULID sort = no created_at needed)
DROP INDEX IF EXISTS idx_messages_channel_id;
DROP INDEX IF EXISTS idx_messages_author_id;
DROP INDEX IF EXISTS idx_messages_created_at;
CREATE INDEX IF NOT EXISTS idx_messages_channel_id ON messages(channel_id);

-- server_members: server_id for loadServerMembers; user_id for getUserServers
DROP INDEX IF EXISTS idx_server_members_server_id;
DROP INDEX IF EXISTS idx_server_members_user_id;
CREATE INDEX IF NOT EXISTS idx_server_members_server_id ON server_members(server_id);
CREATE INDEX IF NOT EXISTS idx_server_members_user_id ON server_members(user_id);

-- channel_members: channel_id for loadMembers; user_id for getOrCreateDMChannel
DROP INDEX IF EXISTS idx_channel_members_channel_id;
DROP INDEX IF EXISTS idx_channel_members_user_id;
CREATE INDEX IF NOT EXISTS idx_channel_members_channel_id ON channel_members(channel_id);
CREATE INDEX IF NOT EXISTS idx_channel_members_user_id ON channel_members(user_id);

-- friends: requester_id is primary query
DROP INDEX IF EXISTS idx_friends_requester_id;
DROP INDEX IF EXISTS idx_friends_addressee_id;
CREATE INDEX IF NOT EXISTS idx_friends_requester_id ON friends(requester_id);

-- reactions: message_id only
DROP INDEX IF EXISTS idx_reactions_message_id;
CREATE INDEX IF NOT EXISTS idx_reactions_message_id ON reactions(message_id);

-- message_read_receipts: channel_id only
DROP INDEX IF EXISTS idx_mrr_channel;
CREATE INDEX IF NOT EXISTS idx_mrr_channel ON message_read_receipts(channel_id);

-- typing_indicators: channel_id only
DROP INDEX IF EXISTS idx_ti_channel;
CREATE INDEX IF NOT EXISTS idx_ti_channel ON typing_indicators(channel_id);

-- server_invites: code only (for join by code)
DROP INDEX IF EXISTS idx_si_code;
DROP INDEX IF EXISTS idx_si_server;
CREATE INDEX IF NOT EXISTS idx_si_code ON server_invites(code);

-- bots: owner_id only
DROP INDEX IF EXISTS idx_bots_owner_id;
CREATE INDEX IF NOT EXISTS idx_bots_owner_id ON bots(owner_id);

-- server_roles: server_id only
DROP INDEX IF EXISTS idx_sr_server;
CREATE INDEX IF NOT EXISTS idx_sr_server ON server_roles(server_id);

-- user_presence: user_id is UNIQUE, covers lookup
-- No additional index needed

-- =============================================
-- 6. DROP UNUSED TRIGGERS
-- =============================================

-- These updated_at triggers waste CPU on every INSERT/UPDATE
-- We handle updated_at in code where needed
DROP TRIGGER IF EXISTS update_servers_updated_at ON servers;
DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
DROP TRIGGER IF EXISTS update_channels_updated_at ON channels;
DROP TRIGGER IF EXISTS update_friends_updated_at ON friends;
DROP TRIGGER IF EXISTS update_user_settings_updated_at ON user_settings;
DROP TRIGGER IF EXISTS update_servers_updated_at ON servers;
DROP TRIGGER IF EXISTS update_friends_updated_at ON friends;
DROP TRIGGER IF EXISTS update_user_settings_updated_at ON user_settings;

-- Keep calls trigger (needed for call state machine)
-- Keep message_read_receipts trigger if it exists

-- =============================================
-- 7. ENSURE TOAST COMPRESSION
-- TEXT columns get auto-TOAST compressed (>2KB)
-- =============================================

ALTER TABLE messages ALTER COLUMN content TYPE TEXT;
ALTER TABLE profiles ALTER COLUMN avatar TYPE TEXT;
ALTER TABLE servers ALTER COLUMN icon TYPE TEXT;

-- =============================================
-- 8. FILLFACTOR FOR HOT UPDATES
-- Frequent updates = lower fillfactor = less bloat
-- =============================================

ALTER TABLE typing_indicators SET (fillfactor = 70);
ALTER TABLE user_presence SET (fillfactor = 70);
ALTER TABLE message_read_receipts SET (fillfactor = 70);
ALTER TABLE messages SET (fillfactor = 90);
ALTER TABLE user_settings SET (fillfactor = 80);

-- =============================================
-- 9. AGGRESSIVE AUTO-CLEANUP FUNCTIONS
-- =============================================

-- Delete old messages (5 day retention)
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
BEGIN RETURN delete_old_messages(days_old); END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Master cleanup for ALL ephemeral data
CREATE OR REPLACE FUNCTION cleanup_all_ephemeral()
RETURNS void AS $$
BEGIN
    DELETE FROM typing_indicators WHERE expires_at < NOW();
    DELETE FROM user_presence WHERE online = false AND last_seen < NOW() - INTERVAL '12 hours';
    DELETE FROM server_invites WHERE expires_at IS NOT NULL AND expires_at < NOW();
    DELETE FROM calls WHERE status IN ('ended','missed','rejected') AND updated_at < NOW() - INTERVAL '24 hours';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 10. ENSURE REALTIME PUBLICATIONS
-- =============================================

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='messages') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE messages;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='typing_indicators') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE typing_indicators;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='user_presence') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE user_presence;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='message_read_receipts') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE message_read_receipts;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='calls') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE calls;
    END IF;
END $$;

-- =============================================
-- 11. CLEANUP EXISTING DATA
-- =============================================

DELETE FROM typing_indicators WHERE expires_at < NOW();
DELETE FROM user_presence WHERE online = false AND last_seen < NOW() - INTERVAL '24 hours';
DELETE FROM server_invites WHERE expires_at IS NOT NULL AND expires_at < NOW();
DELETE FROM calls WHERE status IN ('ended','missed','rejected') AND updated_at < NOW() - INTERVAL '24 hours';

-- =============================================
-- 12. RLS POLICY OPTIMIZATION
-- =============================================
-- RLS policies run on EVERY query. Optimize them:
--   - Use ( SELECT ... ) subqueries to prevent row-by-row evaluation
--   - Cache auth.uid() in a subquery

-- PROFILES: simple, already fast
-- (no change needed — SELECT true is instant)

-- CHANNELS: optimize member check
DROP POLICY IF EXISTS "Channels are viewable by server members" ON channels;
CREATE POLICY "Channels are viewable by server members" ON channels
    FOR SELECT USING (
        type IN ('dm', 'group')
        OR server_id IN (SELECT server_id FROM server_members WHERE user_id = (SELECT auth.uid()))
        OR (owner_id IS NOT NULL AND owner_id = (SELECT auth.uid()))
    );

-- MESSAGES: optimize member check (most critical — runs on every message load)
DROP POLICY IF EXISTS "Messages are viewable by channel members" ON messages;
CREATE POLICY "Messages are viewable by channel members" ON messages FOR SELECT USING (
    channel_id IN (
        SELECT cm.channel_id FROM channel_members cm WHERE cm.user_id = (SELECT auth.uid())
        UNION
        SELECT ch.id FROM channels ch
        JOIN server_members sm ON sm.server_id = ch.server_id
        WHERE ch.id = messages.channel_id AND sm.user_id = (SELECT auth.uid())
    )
);

-- SERVER_MEMBERS: any authenticated user can see member lists (not sensitive)
-- Self-referencing policies cause infinite recursion in PostgreSQL
DROP POLICY IF EXISTS "Server members are viewable by other members" ON server_members;
CREATE POLICY "Server members are viewable by other members" ON server_members FOR SELECT USING (
    auth.uid() IS NOT NULL
);

-- CHANNEL_MEMBERS: any authenticated user can see member lists
DROP POLICY IF EXISTS "Channel members are viewable by other members" ON channel_members;
CREATE POLICY "Channel members are viewable by other members" ON channel_members FOR SELECT USING (
    auth.uid() IS NOT NULL
);

-- TYPING_INDICATORS: optimize SELECT
DROP POLICY IF EXISTS "ti_select" ON typing_indicators;
CREATE POLICY "ti_select" ON typing_indicators FOR SELECT USING (
    auth.uid() IS NOT NULL
);

-- TYPING_INDICATORS: relax INSERT/UPDATE (ephemeral data, any auth user)
DROP POLICY IF EXISTS "ti_insert" ON typing_indicators;
CREATE POLICY "ti_insert" ON typing_indicators FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "ti_update" ON typing_indicators;
CREATE POLICY "ti_update" ON typing_indicators FOR UPDATE USING (auth.uid() IS NOT NULL);

-- =============================================
-- 13. STORAGE BUCKETS (ensure they exist)
-- =============================================

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='attachments') THEN
        INSERT INTO storage.buckets (id, name, public) VALUES ('attachments','attachments',true);
    END IF;
END $$;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='icons') THEN
        INSERT INTO storage.buckets (id, name, public) VALUES ('icons','icons',true);
    END IF;
END $$;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='banners') THEN
        INSERT INTO storage.buckets (id, name, public) VALUES ('banners','banners',true);
    END IF;
END $$;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='avatars') THEN
        INSERT INTO storage.buckets (id, name, public) VALUES ('avatars','avatars',true);
    END IF;
END $$;

-- =============================================
-- 14. FINAL SIZE REPORT
-- =============================================

SELECT
    relname AS table_name,
    pg_size_pretty(pg_total_relation_size(relid)) AS total_size,
    n_live_tup AS row_count
FROM pg_stat_user_tables
WHERE n_live_tup > 0 OR pg_total_relation_size(relid) > 0
ORDER BY pg_total_relation_size(relid) DESC;

SELECT pg_size_pretty(pg_database_size(current_database())) AS total_database_size;

-- ============================================================
-- STEP 1: Drop and recreate tables with correct types
-- (Run this block FIRST)
-- ============================================================

DROP TRIGGER IF EXISTS update_calls_updated_at ON calls;
DROP FUNCTION IF EXISTS update_calls_updated_at();
DROP TABLE IF EXISTS calls CASCADE;
DROP TABLE IF EXISTS typing_indicators CASCADE;

CREATE TABLE typing_indicators (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    channel_id UUID NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(channel_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_ti_channel ON typing_indicators(channel_id);
ALTER TABLE typing_indicators ENABLE ROW LEVEL SECURITY;

CREATE TABLE calls (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    channel_id UUID NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
    caller_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    callee_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'ringing' CHECK (status IN ('ringing','accepted','rejected','ended','missed')),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_calls_channel ON calls(channel_id);
CREATE INDEX IF NOT EXISTS idx_calls_caller ON calls(caller_id);
CREATE INDEX IF NOT EXISTS idx_calls_callee ON calls(callee_id);
ALTER TABLE calls ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- STEP 2: RLS policies for typing_indicators and calls
-- ============================================================

DROP POLICY IF EXISTS "ti_select" ON typing_indicators;
CREATE POLICY "ti_select" ON typing_indicators FOR SELECT USING (
    EXISTS (SELECT 1 FROM channel_members cm WHERE cm.channel_id = typing_indicators.channel_id AND cm.user_id = auth.uid())
);
DROP POLICY IF EXISTS "ti_insert" ON typing_indicators;
CREATE POLICY "ti_insert" ON typing_indicators FOR INSERT WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "ti_update" ON typing_indicators;
CREATE POLICY "ti_update" ON typing_indicators FOR UPDATE USING (user_id = auth.uid());
DROP POLICY IF EXISTS "ti_delete" ON typing_indicators;
CREATE POLICY "ti_delete" ON typing_indicators FOR DELETE USING (user_id = auth.uid());

DROP POLICY IF EXISTS "calls_select" ON calls;
CREATE POLICY "calls_select" ON calls FOR SELECT USING (caller_id = auth.uid() OR callee_id = auth.uid());
DROP POLICY IF EXISTS "calls_insert" ON calls;
CREATE POLICY "calls_insert" ON calls FOR INSERT WITH CHECK (caller_id = auth.uid());
DROP POLICY IF EXISTS "calls_update" ON calls;
CREATE POLICY "calls_update" ON calls FOR UPDATE USING (caller_id = auth.uid() OR callee_id = auth.uid());
DROP POLICY IF EXISTS "calls_delete" ON calls;
CREATE POLICY "calls_delete" ON calls FOR DELETE USING (caller_id = auth.uid() OR callee_id = auth.uid());

-- Calls trigger
CREATE OR REPLACE FUNCTION update_calls_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER update_calls_updated_at BEFORE UPDATE ON calls FOR EACH ROW EXECUTE FUNCTION update_calls_updated_at();

-- ============================================================
-- STEP 3: Server invites + roles tables
-- ============================================================

DROP TABLE IF EXISTS server_invites CASCADE;
CREATE TABLE server_invites (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    code VARCHAR(12) NOT NULL UNIQUE,
    server_id UUID NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    channel_id UUID NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
    creator_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    max_uses INTEGER DEFAULT 0,
    uses INTEGER DEFAULT 0,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_si_code ON server_invites(code);
CREATE INDEX IF NOT EXISTS idx_si_server ON server_invites(server_id);
ALTER TABLE server_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "si_select" ON server_invites;
CREATE POLICY "si_select" ON server_invites FOR SELECT USING (true);
DROP POLICY IF EXISTS "si_insert" ON server_invites;
CREATE POLICY "si_insert" ON server_invites FOR INSERT WITH CHECK (creator_id = auth.uid());
DROP POLICY IF EXISTS "si_delete" ON server_invites;
CREATE POLICY "si_delete" ON server_invites FOR DELETE USING (creator_id = auth.uid());

DROP TABLE IF EXISTS server_roles CASCADE;
CREATE TABLE server_roles (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    server_id UUID NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    colour VARCHAR(20) DEFAULT NULL,
    rank INTEGER DEFAULT 0,
    hoist BOOLEAN DEFAULT false,
    permissions BIGINT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sr_server ON server_roles(server_id);
ALTER TABLE server_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sr_select" ON server_roles;
CREATE POLICY "sr_select" ON server_roles FOR SELECT USING (true);
DROP POLICY IF EXISTS "sr_insert" ON server_roles;
CREATE POLICY "sr_insert" ON server_roles FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "sr_update" ON server_roles;
CREATE POLICY "sr_update" ON server_roles FOR UPDATE USING (true);
DROP POLICY IF EXISTS "sr_delete" ON server_roles;
CREATE POLICY "sr_delete" ON server_roles FOR DELETE USING (true);

-- ============================================================
-- STEP 4: Enable Realtime
-- ============================================================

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

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='stories') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE stories;
    END IF;
END $$;

-- ============================================================
-- STEP 5: Storage buckets + policies
-- ============================================================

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

-- Attachments policies
DROP POLICY IF EXISTS "att_select" ON storage.objects;
CREATE POLICY "att_select" ON storage.objects FOR SELECT USING (bucket_id='attachments');
DROP POLICY IF EXISTS "att_insert" ON storage.objects;
CREATE POLICY "att_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id='attachments');

-- Icons policies
DROP POLICY IF EXISTS "icon_select" ON storage.objects;
CREATE POLICY "icon_select" ON storage.objects FOR SELECT USING (bucket_id='icons');
DROP POLICY IF EXISTS "icon_insert" ON storage.objects;
CREATE POLICY "icon_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id='icons');

-- Banners policies
DROP POLICY IF EXISTS "banner_select" ON storage.objects;
CREATE POLICY "banner_select" ON storage.objects FOR SELECT USING (bucket_id='banners');
DROP POLICY IF EXISTS "banner_insert" ON storage.objects;
CREATE POLICY "banner_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id='banners');

-- ============================================================
-- STEP 6: Storage optimization
-- ============================================================

-- Add banner column back if missing
ALTER TABLE servers ADD COLUMN IF NOT EXISTS banner TEXT;

DROP INDEX IF EXISTS idx_messages_author_id;
DROP INDEX IF EXISTS idx_messages_created_at;
DROP INDEX IF EXISTS idx_profiles_username;
DROP INDEX IF EXISTS idx_server_members_user_id;
DROP INDEX IF EXISTS idx_channel_members_user_id;
DROP INDEX IF EXISTS idx_friends_status;
DROP INDEX IF EXISTS idx_user_settings_key;

ALTER TABLE servers DROP COLUMN IF EXISTS banner;
ALTER TABLE profiles DROP COLUMN IF EXISTS about_me;
ALTER TABLE server_members DROP COLUMN IF EXISTS nickname;

ALTER TABLE messages ALTER COLUMN content TYPE TEXT;

ALTER TABLE typing_indicators SET (fillfactor = 70);
ALTER TABLE user_presence SET (fillfactor = 70);
ALTER TABLE message_read_receipts SET (fillfactor = 70);
ALTER TABLE messages SET (fillfactor = 90);

DELETE FROM typing_indicators WHERE expires_at < NOW();
DELETE FROM user_presence WHERE online = false AND last_seen < NOW() - INTERVAL '24 hours';
DELETE FROM server_invites WHERE (expires_at IS NOT NULL AND expires_at < NOW()) OR (max_uses > 0 AND uses >= max_uses);

DROP TRIGGER IF EXISTS update_servers_updated_at ON servers;
DROP TRIGGER IF EXISTS update_friends_updated_at ON friends;
DROP TRIGGER IF EXISTS update_user_settings_updated_at ON user_settings;

-- ============================================================
-- STEP 7: Stories table + music table
-- ============================================================

DROP TABLE IF EXISTS story_views CASCADE;
DROP TABLE IF EXISTS stories CASCADE;

CREATE TABLE stories (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    music_url TEXT,
    music_title TEXT,
    music_artist TEXT,
    music_cover TEXT,
    caption TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours')
);
CREATE INDEX IF NOT EXISTS idx_stories_user ON stories(user_id);
CREATE INDEX IF NOT EXISTS idx_stories_expires ON stories(expires_at);
ALTER TABLE stories ENABLE ROW LEVEL SECURITY;

CREATE TABLE story_views (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    viewed_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(story_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_story_views_story ON story_views(story_id);
ALTER TABLE story_views ENABLE ROW LEVEL SECURITY;

-- Stories policies
DROP POLICY IF EXISTS "stories_select" ON stories;
CREATE POLICY "stories_select" ON stories FOR SELECT USING (expires_at > NOW());
DROP POLICY IF EXISTS "stories_insert" ON stories;
CREATE POLICY "stories_insert" ON stories FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "stories_delete" ON stories;
CREATE POLICY "stories_delete" ON stories FOR DELETE USING (auth.uid() = user_id);

-- Story views policies
DROP POLICY IF EXISTS "story_views_select" ON story_views;
CREATE POLICY "story_views_select" ON story_views FOR SELECT USING (true);
DROP POLICY IF EXISTS "story_views_insert" ON story_views;
CREATE POLICY "story_views_insert" ON story_views FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Cleanup expired stories
CREATE OR REPLACE FUNCTION cleanup_expired_stories()
RETURNS TRIGGER AS $$
BEGIN
    DELETE FROM stories WHERE expires_at < NOW();
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- STEP 7b: member_count on servers + auto-update trigger
-- ============================================================

ALTER TABLE servers ADD COLUMN IF NOT EXISTS member_count INTEGER DEFAULT 1;

-- Function to update member_count
CREATE OR REPLACE FUNCTION update_server_member_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE servers SET member_count = (
            SELECT COUNT(*)::INTEGER FROM server_members WHERE server_id = NEW.server_id
        ) WHERE id = NEW.server_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE servers SET member_count = (
            SELECT COUNT(*)::INTEGER FROM server_members WHERE server_id = OLD.server_id
        ) WHERE id = OLD.server_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_server_member_change ON server_members;
CREATE TRIGGER on_server_member_change
    AFTER INSERT OR DELETE ON server_members
    FOR EACH ROW EXECUTE FUNCTION update_server_member_count();

-- Backfill member counts
UPDATE servers SET member_count = (
    SELECT COUNT(*)::INTEGER FROM server_members WHERE server_id = servers.id
);

-- ============================================================
-- STEP 8: Public servers policy (for Discover page)
-- ============================================================

DROP POLICY IF EXISTS "Servers are viewable by members" ON servers;
DROP POLICY IF EXISTS "Servers are viewable by everyone" ON servers;

-- Only create if no SELECT policy exists on servers
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'servers'
        AND schemaname = 'public'
        AND cmd = 'SELECT'
        AND policyname NOT LIKE '%owner%'
    ) THEN
        CREATE POLICY "Servers are viewable by everyone"
            ON servers FOR SELECT
            USING (true);
    END IF;
END $$;

-- =============================================
-- FIX BROKEN RLS POLICIES (v3 - fully idempotent)
-- Run this in Supabase Dashboard > SQL Editor
-- =============================================

-- 1. Fix server_members: remove self-referencing policy that causes infinite recursion
DROP POLICY IF EXISTS "Server members are viewable by other members" ON server_members;
DROP POLICY IF EXISTS "Server members are viewable by authenticated users" ON server_members;
CREATE POLICY "Server members are viewable by authenticated users"
    ON server_members FOR SELECT
    USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can join servers" ON server_members;
CREATE POLICY "Users can join servers"
    ON server_members FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can leave servers" ON server_members;
CREATE POLICY "Users can leave servers"
    ON server_members FOR DELETE
    USING (auth.uid() = user_id);

-- 2. Fix channel_members: same issue
DROP POLICY IF EXISTS "Channel members are viewable by other members" ON channel_members;
DROP POLICY IF EXISTS "Channel members are viewable by authenticated users" ON channel_members;
CREATE POLICY "Channel members are viewable by authenticated users"
    ON channel_members FOR SELECT
    USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can add members to channels they belong to" ON channel_members;
DROP POLICY IF EXISTS "Authenticated users can insert channel members" ON channel_members;
CREATE POLICY "Authenticated users can insert channel members"
    ON channel_members FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can leave channels" ON channel_members;
CREATE POLICY "Users can leave channels"
    ON channel_members FOR DELETE
    USING (auth.uid() = user_id);

-- 3. Fix channels: drop and recreate all policies
DROP POLICY IF EXISTS "Channels are viewable by server members" ON channels;
DROP POLICY IF EXISTS "Channels are viewable by authenticated users" ON channels;
CREATE POLICY "Channels are viewable by authenticated users"
    ON channels FOR SELECT
    USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Server members can create channels" ON channels;
DROP POLICY IF EXISTS "Authenticated users can insert channels" ON channels;
CREATE POLICY "Authenticated users can insert channels"
    ON channels FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Channel owners can update their channels" ON channels;
DROP POLICY IF EXISTS "Authenticated users can update channels" ON channels;
CREATE POLICY "Authenticated users can update channels"
    ON channels FOR UPDATE
    USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Channel owners can delete their channels" ON channels;
DROP POLICY IF EXISTS "Authenticated users can delete channels" ON channels;
CREATE POLICY "Authenticated users can delete channels"
    ON channels FOR DELETE
    USING (auth.uid() IS NOT NULL);

-- 4. Fix profiles: make sure INSERT works for trigger
DROP POLICY IF EXISTS "Users can insert their own profile" ON profiles;
DROP POLICY IF EXISTS "Authenticated users can insert profiles" ON profiles;
CREATE POLICY "Authenticated users can insert profiles"
    ON profiles FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

-- 5. Make channels.name nullable (DMs have no name)
ALTER TABLE channels ALTER COLUMN name DROP NOT NULL;

-- 6. Add missing columns if they don't exist
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='channels' AND column_name='owner_id') THEN
        ALTER TABLE channels ADD COLUMN owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='channels' AND column_name='last_message_id') THEN
        ALTER TABLE channels ADD COLUMN last_message_id UUID;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='channels' AND column_name='description') THEN
        ALTER TABLE channels ADD COLUMN description VARCHAR(4096);
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='about_me') THEN
        ALTER TABLE profiles ADD COLUMN about_me VARCHAR(4096);
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='banner') THEN
        ALTER TABLE profiles ADD COLUMN banner TEXT;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='status') THEN
        ALTER TABLE profiles ADD COLUMN status VARCHAR(1024);
    END IF;
END $$;

-- 7. Fix messages RLS
DROP POLICY IF EXISTS "Messages are viewable by channel members" ON messages;
DROP POLICY IF EXISTS "Messages are viewable by authenticated users" ON messages;
CREATE POLICY "Messages are viewable by authenticated users"
    ON messages FOR SELECT
    USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated users can insert messages" ON messages;
DROP POLICY IF EXISTS "Authenticated users can insert their own messages" ON messages;
CREATE POLICY "Authenticated users can insert their own messages"
    ON messages FOR INSERT
    WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "Users can update their own messages" ON messages;
CREATE POLICY "Users can update their own messages"
    ON messages FOR UPDATE
    USING (auth.uid() = author_id);

DROP POLICY IF EXISTS "Users can delete their own messages" ON messages;
CREATE POLICY "Users can delete their own messages"
    ON messages FOR DELETE
    USING (auth.uid() = author_id);

-- 8. Fix friends RLS
DROP POLICY IF EXISTS "Users can view their own friend requests" ON friends;
CREATE POLICY "Users can view their own friend requests"
    ON friends FOR SELECT
    USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

DROP POLICY IF EXISTS "Users can send friend requests" ON friends;
CREATE POLICY "Users can send friend requests"
    ON friends FOR INSERT
    WITH CHECK (auth.uid() = requester_id);

DROP POLICY IF EXISTS "Users can update friend requests directed to them" ON friends;
DROP POLICY IF EXISTS "Users can update friend requests" ON friends;
CREATE POLICY "Users can update friend requests"
    ON friends FOR UPDATE
    USING (auth.uid() = addressee_id OR auth.uid() = requester_id);

DROP POLICY IF EXISTS "Users can remove their friends" ON friends;
CREATE POLICY "Users can remove their friends"
    ON friends FOR DELETE
    USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

-- 9. Create cleanup function
CREATE OR REPLACE FUNCTION rpc_cleanup_old_messages(days_old INTEGER DEFAULT 10)
RETURNS INTEGER AS $$
DECLARE deleted_count INTEGER;
BEGIN
    DELETE FROM messages WHERE created_at < NOW() - (days_old || ' days')::INTERVAL;
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

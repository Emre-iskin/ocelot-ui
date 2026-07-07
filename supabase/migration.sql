-- =============================================
-- REVITE SUPABASE MIGRATION
-- =============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- TABLES
-- =============================================

-- Profiles table
CREATE TABLE IF NOT EXISTS profiles (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
    username VARCHAR(32) NOT NULL,
    discriminator VARCHAR(4) NOT NULL,
    display_name VARCHAR(32),
    avatar TEXT,
    banner TEXT,
    status VARCHAR(1024),
    about_me VARCHAR(4096),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(username, discriminator)
);

-- Servers table
CREATE TABLE IF NOT EXISTS servers (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    icon TEXT,
    banner TEXT,
    description VARCHAR(4096),
    member_count INTEGER DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Channels table
CREATE TABLE IF NOT EXISTS channels (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    server_id UUID REFERENCES servers(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(10) NOT NULL CHECK (type IN ('text', 'voice', 'dm', 'group')),
    description VARCHAR(4096),
    owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    last_message_id TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    channel_id UUID REFERENCES channels(id) ON DELETE CASCADE NOT NULL,
    author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL NOT NULL,
    content VARCHAR(4096) NOT NULL,
    edited_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Server members table
CREATE TABLE IF NOT EXISTS server_members (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    server_id UUID REFERENCES servers(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    nickname VARCHAR(100),
    joined_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(server_id, user_id)
);

-- Channel members table (for DMs and groups)
CREATE TABLE IF NOT EXISTS channel_members (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    channel_id UUID REFERENCES channels(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(channel_id, user_id)
);

-- Friends table
CREATE TABLE IF NOT EXISTS friends (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    requester_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    addressee_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    status VARCHAR(10) DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'blocked')),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(requester_id, addressee_id),
    CHECK (requester_id != addressee_id)
);

-- User settings table
CREATE TABLE IF NOT EXISTS user_settings (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    key VARCHAR(255) NOT NULL,
    value JSONB,
    revision BIGINT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(user_id, key)
);

-- Message read receipts
CREATE TABLE IF NOT EXISTS message_read_receipts (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    channel_id UUID REFERENCES channels(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    last_read_message_id TEXT REFERENCES messages(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(channel_id, user_id)
);

-- User presence
CREATE TABLE IF NOT EXISTS user_presence (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
    online BOOLEAN DEFAULT false NOT NULL,
    last_seen TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- =============================================
-- INDEXES
-- =============================================

CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_username ON profiles(username);
CREATE INDEX IF NOT EXISTS idx_profiles_username_discriminator ON profiles(username, discriminator);

CREATE INDEX IF NOT EXISTS idx_servers_owner_id ON servers(owner_id);

CREATE INDEX IF NOT EXISTS idx_channels_server_id ON channels(server_id);
CREATE INDEX IF NOT EXISTS idx_channels_type ON channels(type);

CREATE INDEX IF NOT EXISTS idx_messages_channel_id ON messages(channel_id);
CREATE INDEX IF NOT EXISTS idx_messages_author_id ON messages(author_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);

CREATE INDEX IF NOT EXISTS idx_server_members_server_id ON server_members(server_id);
CREATE INDEX IF NOT EXISTS idx_server_members_user_id ON server_members(user_id);

CREATE INDEX IF NOT EXISTS idx_channel_members_channel_id ON channel_members(channel_id);
CREATE INDEX IF NOT EXISTS idx_channel_members_user_id ON channel_members(user_id);

CREATE INDEX IF NOT EXISTS idx_friends_requester_id ON friends(requester_id);
CREATE INDEX IF NOT EXISTS idx_friends_addressee_id ON friends(addressee_id);
CREATE INDEX IF NOT EXISTS idx_friends_status ON friends(status);

CREATE INDEX IF NOT EXISTS idx_user_settings_user_id ON user_settings(user_id);
CREATE INDEX IF NOT EXISTS idx_user_settings_key ON user_settings(key);

-- =============================================
-- FUNCTIONS
-- =============================================

-- Function to generate discriminator
CREATE OR REPLACE FUNCTION generate_discriminator(p_username TEXT)
RETURNS TEXT AS $$
DECLARE
    v_discriminator TEXT;
    v_exists BOOLEAN;
BEGIN
    FOR i IN 1..9999 LOOP
        v_discriminator := LPAD(i::TEXT, 4, '0');
        
        SELECT EXISTS(
            SELECT 1 FROM profiles 
            WHERE username = p_username 
            AND discriminator = v_discriminator
        ) INTO v_exists;
        
        IF NOT v_exists THEN
            RETURN v_discriminator;
        END IF;
    END LOOP;
    
    RAISE EXCEPTION 'No available discriminator for username: %', p_username;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to search users
CREATE OR REPLACE FUNCTION search_users(p_query TEXT, p_limit INT DEFAULT 10)
RETURNS TABLE(
    id UUID,
    username VARCHAR(32),
    discriminator VARCHAR(4),
    display_name VARCHAR(32),
    avatar TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.user_id,
        p.username,
        p.discriminator,
        p.display_name,
        p.avatar
    FROM profiles p
    WHERE 
        p.username ILIKE '%' || p_query || '%'
        OR p.display_name ILIKE '%' || p_query || '%'
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to handle new user registration
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    v_username TEXT;
    v_discriminator TEXT;
BEGIN
    -- Get username from metadata
    v_username := NEW.raw_user_meta_data->>'username';
    
    IF v_username IS NULL OR v_username = '' THEN
        v_username := 'User';
    END IF;
    
    -- Generate discriminator
    v_discriminator := generate_discriminator(v_username);
    
    -- Insert profile
    INSERT INTO profiles (user_id, username, discriminator, display_name)
    VALUES (NEW.id, v_username, v_discriminator, v_username);
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for new user registration
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE OR REPLACE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_servers_updated_at ON servers;
CREATE TRIGGER update_servers_updated_at
    BEFORE UPDATE ON servers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_channels_updated_at ON channels;
CREATE TRIGGER update_channels_updated_at
    BEFORE UPDATE ON channels
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_friends_updated_at ON friends;
CREATE TRIGGER update_friends_updated_at
    BEFORE UPDATE ON friends
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_user_settings_updated_at ON user_settings;
CREATE TRIGGER update_user_settings_updated_at
    BEFORE UPDATE ON user_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE servers ENABLE ROW LEVEL SECURITY;
ALTER TABLE channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE server_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE channel_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE friends ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON profiles;
CREATE POLICY "Public profiles are viewable by everyone"
    ON profiles FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Users can insert their own profile" ON profiles;
CREATE POLICY "Users can insert their own profile"
    ON profiles FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;
CREATE POLICY "Users can update their own profile"
    ON profiles FOR UPDATE
    USING (auth.uid() = user_id);

-- Servers policies (publicly readable for Discover page)
DROP POLICY IF EXISTS "Servers are viewable by everyone" ON servers;
CREATE POLICY "Servers are viewable by everyone"
    ON servers FOR SELECT
    USING (true);
CREATE POLICY "Servers are viewable by members"
    ON servers FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM server_members
            WHERE server_members.server_id = servers.id
            AND server_members.user_id = auth.uid()
        )
        OR owner_id = auth.uid()
    );

DROP POLICY IF EXISTS "Authenticated users can create servers" ON servers;
CREATE POLICY "Authenticated users can create servers"
    ON servers FOR INSERT
    WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Server owners can update their servers" ON servers;
CREATE POLICY "Server owners can update their servers"
    ON servers FOR UPDATE
    USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "Server owners can delete their servers" ON servers;
CREATE POLICY "Server owners can delete their servers"
    ON servers FOR DELETE
    USING (owner_id = auth.uid());

-- Channels policies
DROP POLICY IF EXISTS "Channels are viewable by server members" ON channels;
CREATE POLICY "Channels are viewable by server members" ON channels FOR SELECT USING (server_id IS NULL OR EXISTS (SELECT 1 FROM server_members WHERE server_members.server_id = channels.server_id AND server_members.user_id = auth.uid()) OR owner_id = auth.uid());
DROP POLICY IF EXISTS "Server members can create channels" ON channels;
CREATE POLICY "Server members can create channels" ON channels FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM server_members WHERE server_members.server_id = channels.server_id AND server_members.user_id = auth.uid()));
DROP POLICY IF EXISTS "Channel owners can update their channels" ON channels;
CREATE POLICY "Channel owners can update their channels" ON channels FOR UPDATE USING (owner_id = auth.uid());
DROP POLICY IF EXISTS "Channel owners can delete their channels" ON channels;
CREATE POLICY "Channel owners can delete their channels" ON channels FOR DELETE USING (owner_id = auth.uid());

-- Messages policies
DROP POLICY IF EXISTS "Messages are viewable by channel members" ON messages;
CREATE POLICY "Messages are viewable by channel members" ON messages FOR SELECT USING (EXISTS (SELECT 1 FROM channel_members WHERE channel_members.channel_id = messages.channel_id AND channel_members.user_id = auth.uid()) OR EXISTS (SELECT 1 FROM channels JOIN server_members ON server_members.server_id = channels.server_id WHERE channels.id = messages.channel_id AND server_members.user_id = auth.uid()));
DROP POLICY IF EXISTS "Authenticated users can insert messages" ON messages;
CREATE POLICY "Authenticated users can insert messages" ON messages FOR INSERT WITH CHECK (auth.uid() = author_id);
DROP POLICY IF EXISTS "Users can update their own messages" ON messages;
CREATE POLICY "Users can update their own messages" ON messages FOR UPDATE USING (auth.uid() = author_id);
DROP POLICY IF EXISTS "Users can delete their own messages" ON messages;
CREATE POLICY "Users can delete their own messages" ON messages FOR DELETE USING (auth.uid() = author_id);

-- Server members policies
DROP POLICY IF EXISTS "Server members are viewable by other members" ON server_members;
CREATE POLICY "Server members are viewable by other members" ON server_members FOR SELECT USING (EXISTS (SELECT 1 FROM server_members sm WHERE sm.server_id = server_members.server_id AND sm.user_id = auth.uid()));
DROP POLICY IF EXISTS "Users can join servers" ON server_members;
CREATE POLICY "Users can join servers" ON server_members FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can leave servers" ON server_members;
CREATE POLICY "Users can leave servers" ON server_members FOR DELETE USING (auth.uid() = user_id);

-- Channel members policies
DROP POLICY IF EXISTS "Channel members are viewable by other members" ON channel_members;
CREATE POLICY "Channel members are viewable by other members" ON channel_members FOR SELECT USING (EXISTS (SELECT 1 FROM channel_members cm WHERE cm.channel_id = channel_members.channel_id AND cm.user_id = auth.uid()));
DROP POLICY IF EXISTS "Users can add members to channels they belong to" ON channel_members;
CREATE POLICY "Users can add members to channels they belong to" ON channel_members FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM channel_members cm WHERE cm.channel_id = channel_members.channel_id AND cm.user_id = auth.uid()));
DROP POLICY IF EXISTS "Users can leave channels" ON channel_members;
CREATE POLICY "Users can leave channels" ON channel_members FOR DELETE USING (auth.uid() = user_id);

-- Friends policies
DROP POLICY IF EXISTS "Users can view their own friend requests" ON friends;
CREATE POLICY "Users can view their own friend requests" ON friends FOR SELECT USING (auth.uid() = requester_id OR auth.uid() = addressee_id);
DROP POLICY IF EXISTS "Users can send friend requests" ON friends;
CREATE POLICY "Users can send friend requests" ON friends FOR INSERT WITH CHECK (auth.uid() = requester_id);
DROP POLICY IF EXISTS "Users can update friend requests directed to them" ON friends;
CREATE POLICY "Users can update friend requests directed to them" ON friends FOR UPDATE USING (auth.uid() = addressee_id);
DROP POLICY IF EXISTS "Users can remove their friends" ON friends;
CREATE POLICY "Users can remove their friends" ON friends FOR DELETE USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

-- User settings policies
DROP POLICY IF EXISTS "Users can view their own settings" ON user_settings;
CREATE POLICY "Users can view their own settings" ON user_settings FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert their own settings" ON user_settings;
CREATE POLICY "Users can insert their own settings" ON user_settings FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update their own settings" ON user_settings;
CREATE POLICY "Users can update their own settings" ON user_settings FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete their own settings" ON user_settings;
CREATE POLICY "Users can delete their own settings" ON user_settings FOR DELETE USING (auth.uid() = user_id);

-- Read receipts policies
DROP POLICY IF EXISTS "Users can view read receipts in their channels" ON message_read_receipts;
CREATE POLICY "Users can view read receipts in their channels" ON message_read_receipts FOR SELECT USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM channel_members WHERE channel_members.channel_id = message_read_receipts.channel_id AND channel_members.user_id = auth.uid()));
DROP POLICY IF EXISTS "Users can upsert their own read receipts" ON message_read_receipts;
CREATE POLICY "Users can upsert their own read receipts" ON message_read_receipts FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update their own read receipts" ON message_read_receipts;
CREATE POLICY "Users can update their own read receipts" ON message_read_receipts FOR UPDATE USING (auth.uid() = user_id);

-- Presence policies
DROP POLICY IF EXISTS "Authenticated users can view presence" ON user_presence;
CREATE POLICY "Authenticated users can view presence" ON user_presence FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Users can insert their own presence" ON user_presence;
CREATE POLICY "Users can insert their own presence" ON user_presence FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update their own presence" ON user_presence;
CREATE POLICY "Users can update their own presence" ON user_presence FOR UPDATE USING (auth.uid() = user_id);

-- =============================================
-- REALTIME
-- =============================================

-- Enable realtime for messages
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
        AND tablename = 'messages'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE messages;
    END IF;
END
$$;

-- =============================================
-- STORAGE
-- =============================================

-- Create storage buckets
INSERT INTO storage.buckets (id, name, public)
VALUES 
    ('avatars', 'avatars', true),
    ('banners', 'banners', true),
    ('server-icons', 'server-icons', true),
    ('server-banners', 'server-banners', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies
DROP POLICY IF EXISTS "Avatar images are publicly accessible" ON storage.objects;
CREATE POLICY "Avatar images are publicly accessible" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
DROP POLICY IF EXISTS "Anyone can upload an avatar" ON storage.objects;
CREATE POLICY "Anyone can upload an avatar" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars');
DROP POLICY IF EXISTS "Banner images are publicly accessible" ON storage.objects;
CREATE POLICY "Banner images are publicly accessible" ON storage.objects FOR SELECT USING (bucket_id = 'banners');
DROP POLICY IF EXISTS "Anyone can upload a banner" ON storage.objects;
CREATE POLICY "Anyone can upload a banner" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'banners');
DROP POLICY IF EXISTS "Server icons are publicly accessible" ON storage.objects;
CREATE POLICY "Server icons are publicly accessible" ON storage.objects FOR SELECT USING (bucket_id = 'server-icons');
DROP POLICY IF EXISTS "Server owners can upload icons" ON storage.objects;
CREATE POLICY "Server owners can upload icons" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'server-icons');
DROP POLICY IF EXISTS "Server banners are publicly accessible" ON storage.objects;
CREATE POLICY "Server banners are publicly accessible" ON storage.objects FOR SELECT USING (bucket_id = 'server-banners');
DROP POLICY IF EXISTS "Server owners can upload banners" ON storage.objects;
CREATE POLICY "Server owners can upload banners" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'server-banners');

-- =============================================
-- AUTO-DELETE OLD MESSAGES (10 days)
-- =============================================

-- Function to delete messages older than N days
CREATE OR REPLACE FUNCTION delete_old_messages(days_old INTEGER DEFAULT 10)
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM messages
    WHERE created_at < NOW() - (days_old || ' days')::INTERVAL;

    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC function to manually trigger cleanup
CREATE OR REPLACE FUNCTION rpc_cleanup_old_messages(days_old INTEGER DEFAULT 10)
RETURNS INTEGER AS $$
BEGIN
    RETURN delete_old_messages(days_old);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- IDEMPOTENT SCHEMA FIXES
-- Run this section if you already created tables
-- before the owner_id column was added to channels
-- =============================================

-- Make channels.name nullable (DMs don't have names)
ALTER TABLE channels ALTER COLUMN name DROP NOT NULL;

-- Add owner_id to channels if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'channels' AND column_name = 'owner_id'
    ) THEN
        ALTER TABLE channels ADD COLUMN owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
    END IF;
END
$$;

-- Add last_message_id to channels if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'channels' AND column_name = 'last_message_id'
    ) THEN
        ALTER TABLE channels ADD COLUMN last_message_id UUID;
    END IF;
END
$$;

-- Add description to channels if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'channels' AND column_name = 'description'
    ) THEN
        ALTER TABLE channels ADD COLUMN description VARCHAR(4096);
    END IF;
END
$$;

-- Add about_me to profiles if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'profiles' AND column_name = 'about_me'
    ) THEN
        ALTER TABLE profiles ADD COLUMN about_me VARCHAR(4096);
    END IF;
END
$$;

-- Add banner to profiles if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'profiles' AND column_name = 'banner'
    ) THEN
        ALTER TABLE profiles ADD COLUMN banner TEXT;
    END IF;
END
$$;

-- Add status to profiles if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'profiles' AND column_name = 'status'
    ) THEN
        ALTER TABLE profiles ADD COLUMN status VARCHAR(1024);
    END IF;
END
$$;

-- Add description to servers if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'servers' AND column_name = 'description'
    ) THEN
        ALTER TABLE servers ADD COLUMN description VARCHAR(4096);
    END IF;
END
$$;

-- Add banner to servers if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'servers' AND column_name = 'banner'
    ) THEN
        ALTER TABLE servers ADD COLUMN banner TEXT;
    END IF;
END
$$;

-- =============================================
-- RECREATE RLS POLICIES (drop + create)
-- This ensures policies match current table schema
-- =============================================

-- Drop and recreate channel policies to handle owner_id potentially being NULL
DROP POLICY IF EXISTS "Channels are viewable by server members" ON channels;
CREATE POLICY "Channels are viewable by server members" ON channels
    FOR SELECT USING (
        type IN ('dm', 'group')
        OR EXISTS (
            SELECT 1 FROM server_members
            WHERE server_members.server_id = channels.server_id
            AND server_members.user_id = auth.uid()
        )
        OR (owner_id IS NOT NULL AND owner_id = auth.uid())
    );

DROP POLICY IF EXISTS "Server members can create channels" ON channels;
CREATE POLICY "Server members can create channels" ON channels
    FOR INSERT WITH CHECK (
        server_id IS NOT NULL
        AND EXISTS (
            SELECT 1 FROM server_members
            WHERE server_members.server_id = channels.server_id
            AND server_members.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Channel owners can update their channels" ON channels;
CREATE POLICY "Channel owners can update their channels" ON channels
    FOR UPDATE USING (
        (owner_id IS NOT NULL AND owner_id = auth.uid())
        OR (
            server_id IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM server_members
                WHERE server_members.server_id = channels.server_id
                AND server_members.user_id = auth.uid()
            )
        )
    );

DROP POLICY IF EXISTS "Channel owners can delete their channels" ON channels;
CREATE POLICY "Channel owners can delete their channels" ON channels
    FOR DELETE USING (
        (owner_id IS NOT NULL AND owner_id = auth.uid())
        OR (
            server_id IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM server_members
                WHERE server_members.server_id = channels.server_id
                AND server_members.user_id = auth.uid()
            )
        )
    );

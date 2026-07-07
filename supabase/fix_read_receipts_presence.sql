-- Fix: Add read receipts and presence tables
-- Run this in Supabase SQL Editor

-- Message read receipts
CREATE TABLE IF NOT EXISTS message_read_receipts (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    channel_id UUID REFERENCES channels(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    last_read_message_id UUID,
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

-- RLS for read receipts
ALTER TABLE message_read_receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view read receipts" ON message_read_receipts;
CREATE POLICY "Users can view read receipts"
    ON message_read_receipts FOR SELECT
    USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert their own read receipts" ON message_read_receipts;
CREATE POLICY "Users can insert their own read receipts"
    ON message_read_receipts FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own read receipts" ON message_read_receipts;
CREATE POLICY "Users can update their own read receipts"
    ON message_read_receipts FOR UPDATE
    USING (auth.uid() = user_id);

-- RLS for presence
ALTER TABLE user_presence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view presence" ON user_presence;
CREATE POLICY "Authenticated users can view presence"
    ON user_presence FOR SELECT
    USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert their own presence" ON user_presence;
CREATE POLICY "Users can insert their own presence"
    ON user_presence FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own presence" ON user_presence;
CREATE POLICY "Users can update their own presence"
    ON user_presence FOR UPDATE
    USING (auth.uid() = user_id);

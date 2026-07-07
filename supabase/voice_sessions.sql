-- Voice Channel Sessions — tracks who is in which voice channel
-- Run in Supabase Dashboard SQL Editor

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

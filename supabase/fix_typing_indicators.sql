-- Typing indicators table
CREATE TABLE IF NOT EXISTS typing_indicators (
    channel_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (channel_id, user_id)
);

-- RLS policies
ALTER TABLE typing_indicators ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can see typing in their channels" ON typing_indicators;
CREATE POLICY "Users can see typing in their channels" ON typing_indicators
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can update own typing" ON typing_indicators;
CREATE POLICY "Users can update own typing" ON typing_indicators
FOR INSERT WITH CHECK (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can update own typing" ON typing_indicators
FOR UPDATE USING (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can delete own typing" ON typing_indicators;
CREATE POLICY "Users can delete own typing" ON typing_indicators
FOR DELETE USING (auth.uid()::text = user_id);

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE typing_indicators;

-- Cleanup expired typing indicators (run periodically)
CREATE OR REPLACE FUNCTION cleanup_typing_indicators()
RETURNS void AS $$
BEGIN
    DELETE FROM typing_indicators WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

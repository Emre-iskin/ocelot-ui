-- Device tokens table for FCM push notifications
CREATE TABLE IF NOT EXISTS device_tokens (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    token TEXT NOT NULL,
    platform TEXT DEFAULT 'android',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, token)
);

ALTER TABLE device_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own tokens" ON device_tokens
    FOR ALL USING (auth.uid() = user_id);

CREATE INDEX idx_device_tokens_user ON device_tokens(user_id);

-- User Titles system (admin assigns, visible on profiles)
CREATE TABLE IF NOT EXISTS user_titles (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    emoji TEXT DEFAULT '',
    color TEXT DEFAULT '#FFD700',
    assigned_by UUID REFERENCES profiles(user_id) ON DELETE SET NULL,
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, title)
);

ALTER TABLE user_titles ENABLE ROW LEVEL SECURITY;

-- Everyone can read titles
CREATE POLICY "Anyone can view titles" ON user_titles
    FOR SELECT USING (true);

-- Admin can manage all titles
CREATE POLICY "Admins can insert titles" ON user_titles
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.user_id = auth.uid()
            AND profiles.username = 'EmreZenzei'
            AND profiles.discriminator = '0001'
        )
    );

CREATE POLICY "Admins can delete titles" ON user_titles
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.user_id = auth.uid()
            AND profiles.username = 'EmreZenzei'
            AND profiles.discriminator = '0001'
        )
    );

-- Index for fast lookup
CREATE INDEX IF NOT EXISTS idx_user_titles_user_id ON user_titles(user_id);

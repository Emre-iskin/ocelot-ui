-- Avatar Frames table (image-based with scale)
DROP TABLE IF EXISTS avatar_frames CASCADE;

CREATE TABLE avatar_frames (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    image_url TEXT NOT NULL,
    scale NUMERIC DEFAULT 1.0,
    created_by UUID REFERENCES profiles(user_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

DO $$ BEGIN
    ALTER TABLE profiles ADD COLUMN avatar_frame_id UUID REFERENCES avatar_frames(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_column THEN null;
END $$;

ALTER TABLE avatar_frames ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view avatar frames" ON avatar_frames
    FOR SELECT USING (true);

CREATE POLICY "Admins can insert avatar frames" ON avatar_frames
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.user_id = auth.uid()
            AND profiles.username = 'EmreZenzei'
            AND profiles.discriminator = '0001'
        )
    );

CREATE POLICY "Admins can update avatar frames" ON avatar_frames
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.user_id = auth.uid()
            AND profiles.username = 'EmreZenzei'
            AND profiles.discriminator = '0001'
        )
    );

CREATE POLICY "Admins can delete avatar frames" ON avatar_frames
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.user_id = auth.uid()
            AND profiles.username = 'EmreZenzei'
            AND profiles.discriminator = '0001'
        )
    );

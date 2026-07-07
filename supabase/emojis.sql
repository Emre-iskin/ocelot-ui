-- Custom Emojis table
-- Allows users to upload and use custom emojis in messages

-- Drop existing table if it exists
DROP TABLE IF EXISTS emojis CASCADE;

-- Create emojis table
CREATE TABLE emojis (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(32) NOT NULL,
    creator_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    animated BOOLEAN DEFAULT false,
    available BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_emojis_creator ON emojis(creator_id);
CREATE INDEX IF NOT EXISTS idx_emojis_name ON emojis(name);
CREATE INDEX IF NOT EXISTS idx_emojis_available ON emojis(available);

-- Enable RLS
ALTER TABLE emojis ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "emojis_select" ON emojis
    FOR SELECT USING (available = true);

CREATE POLICY "emojis_insert" ON emojis
    FOR INSERT WITH CHECK (auth.uid() = creator_id);

CREATE POLICY "emojis_update" ON emojis
    FOR UPDATE USING (auth.uid() = creator_id);

CREATE POLICY "emojis_delete" ON emojis
    FOR DELETE USING (auth.uid() = creator_id);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_emojis_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_emojis_updated_at ON emojis;
CREATE TRIGGER set_emojis_updated_at
    BEFORE UPDATE ON emojis
    FOR EACH ROW EXECUTE FUNCTION update_emojis_updated_at();

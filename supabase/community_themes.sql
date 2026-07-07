-- Community Themes table for Discover Themes feature
-- Allows users to browse, share, and apply custom themes

-- Drop existing table if it exists
DROP TABLE IF EXISTS community_themes;

-- Create community_themes table
CREATE TABLE community_themes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    creator_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    creator_name TEXT NOT NULL,
    description TEXT,
    version TEXT DEFAULT '1.0.0',
    tags TEXT[] DEFAULT '{}',
    is_dark BOOLEAN DEFAULT true,
    primary_color TEXT,
    accent_color TEXT,
    background_color TEXT,
    surface_color TEXT,
    text_color TEXT,
    theme_data JSONB NOT NULL,
    downloads INTEGER DEFAULT 0,
    likes INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_community_themes_creator ON community_themes(creator_id);
CREATE INDEX idx_community_themes_slug ON community_themes(slug);
CREATE INDEX idx_community_themes_tags ON community_themes USING GIN(tags);
CREATE INDEX idx_community_themes_downloads ON community_themes(downloads DESC);

-- Enable RLS
ALTER TABLE community_themes ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Anyone can view themes" ON community_themes
    FOR SELECT USING (true);

CREATE POLICY "Authenticated users can create themes" ON community_themes
    FOR INSERT WITH CHECK (auth.uid() = creator_id);

CREATE POLICY "Users can update their own themes" ON community_themes
    FOR UPDATE USING (auth.uid() = creator_id);

CREATE POLICY "Users can delete their own themes" ON community_themes
    FOR DELETE USING (auth.uid() = creator_id);

-- Function to increment downloads
CREATE OR REPLACE FUNCTION increment_theme_downloads(theme_id UUID)
RETURNS void AS $$
BEGIN
    UPDATE community_themes 
    SET downloads = downloads + 1 
    WHERE id = theme_id;
END;
$$ LANGUAGE plpgsql;

-- Function to increment likes
CREATE OR REPLACE FUNCTION increment_theme_likes(theme_id UUID)
RETURNS void AS $$
BEGIN
    UPDATE community_themes 
    SET likes = likes + 1 
    WHERE id = theme_id;
END;
$$ LANGUAGE plpgsql;

-- Function to decrement likes
CREATE OR REPLACE FUNCTION decrement_theme_likes(theme_id UUID)
RETURNS void AS $$
BEGIN
    UPDATE community_themes 
    SET likes = GREATEST(0, likes - 1) 
    WHERE id = theme_id;
END;
$$ LANGUAGE plpgsql;

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_community_themes_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_community_themes_updated_at
    BEFORE UPDATE ON community_themes
    FOR EACH ROW EXECUTE FUNCTION update_community_themes_updated_at();

-- Add reactions support to messages
-- Run this in Supabase Dashboard > SQL Editor

-- Add reactions JSONB column to messages
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'messages' AND column_name = 'reactions'
    ) THEN
        ALTER TABLE messages ADD COLUMN reactions JSONB DEFAULT '{}'::jsonb;
    END IF;
END $$;

-- Index for fast reaction queries
CREATE INDEX IF NOT EXISTS idx_messages_reactions ON messages USING gin(reactions);

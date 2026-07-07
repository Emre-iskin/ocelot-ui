-- Add attachments column to messages table
-- Stores file URLs as JSONB array (e.g. ["https://..."])

ALTER TABLE messages ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]';

-- Fix RLS for typing_indicators: allow upsert (INSERT with ON CONFLICT)
-- The existing INSERT policy should work, but we need the UPDATE policy to cover the conflict case
DROP POLICY IF EXISTS "ti_insert" ON typing_indicators;
CREATE POLICY "ti_insert" ON typing_indicators FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "ti_update" ON typing_indicators;
CREATE POLICY "ti_update" ON typing_indicators FOR UPDATE USING (true);

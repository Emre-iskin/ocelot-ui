-- Change messages.id from UUID to TEXT to support ULID IDs
-- Run this in Supabase Dashboard > SQL Editor

-- 1. Change column types
ALTER TABLE messages ALTER COLUMN id TYPE TEXT;
ALTER TABLE messages ALTER COLUMN id DROP DEFAULT;
ALTER TABLE channels ALTER COLUMN last_message_id TYPE TEXT;
ALTER TABLE message_read_receipts ALTER COLUMN last_read_message_id TYPE TEXT;

SELECT 'Migration complete: messages.id changed from UUID to TEXT' as result;

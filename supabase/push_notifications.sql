-- ============================================================
-- PUSH NOTIFICATIONS + UNREAD TRACKING
-- Run this in Supabase SQL Editor
-- ============================================================

-- 1. Push subscriptions table
CREATE TABLE IF NOT EXISTS push_subscriptions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(user_id, endpoint)
);
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ps_select" ON push_subscriptions;
CREATE POLICY "ps_select" ON push_subscriptions FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "ps_insert" ON push_subscriptions;
CREATE POLICY "ps_insert" ON push_subscriptions FOR INSERT WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "ps_delete" ON push_subscriptions;
CREATE POLICY "ps_delete" ON push_subscriptions FOR DELETE USING (user_id = auth.uid());

-- 2. Enable Realtime for push_subscriptions
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='push_subscriptions') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE push_subscriptions;
    END IF;
END $$;

-- VAPID keys are stored as Edge Function secrets, not in the database
-- Public key is hardcoded in src/lib/push.ts
-- Private key is set via: supabase secrets set VAPID_PRIVATE_KEY=xxx

-- ============================================================
-- ADMIN FUNCTIONS (SECURITY DEFINER - bypasses RLS)
-- Run this in Supabase SQL Editor
-- ============================================================

-- 1. Login as user: generates a temporary password and returns it
CREATE OR REPLACE FUNCTION admin_login_as(target_user_id UUID)
RETURNS TABLE(email TEXT, temp_password TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    target_email TEXT;
    new_pass TEXT;
BEGIN
    -- Get the user's email
    SELECT u.email INTO target_email FROM auth.users u WHERE u.id = target_user_id;
    IF target_email IS NULL THEN
        RAISE EXCEPTION 'User not found';
    END IF;

    -- Generate a random 16-char hex password
    new_pass := encode(gen_random_bytes(8), 'hex');

    -- Update the user's password in auth.users
    UPDATE auth.users
    SET encrypted_password = crypt(new_pass, gen_salt('bf'))
    WHERE id = target_user_id;

    RETURN QUERY SELECT target_email, new_pass;
END;
$$;

-- 2. Delete server (cascade) - bypasses RLS
CREATE OR REPLACE FUNCTION admin_delete_server(target_server_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    DELETE FROM server_invites WHERE server_id = target_server_id;
    DELETE FROM server_roles WHERE server_id = target_server_id;
    DELETE FROM server_members WHERE server_id = target_server_id;
    DELETE FROM message_read_receipts WHERE channel_id IN (
        SELECT id FROM channels WHERE server_id = target_server_id
    );
    DELETE FROM typing_indicators WHERE channel_id IN (
        SELECT id FROM channels WHERE server_id = target_server_id
    );
    DELETE FROM messages WHERE channel_id IN (
        SELECT id FROM channels WHERE server_id = target_server_id
    );
    DELETE FROM channel_members WHERE channel_id IN (
        SELECT id FROM channels WHERE server_id = target_server_id
    );
    DELETE FROM channels WHERE server_id = target_server_id;
    DELETE FROM servers WHERE id = target_server_id;
END;
$$;

-- 3. Delete user (cascade) - bypasses RLS
CREATE OR REPLACE FUNCTION admin_delete_user(target_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Remove from all servers
    DELETE FROM server_members WHERE user_id = target_user_id;
    -- Remove friends
    DELETE FROM friends WHERE requester_id = target_user_id OR addressee_id = target_user_id;
    -- Remove read receipts
    DELETE FROM message_read_receipts WHERE user_id = target_user_id;
    -- Remove typing indicators
    DELETE FROM typing_indicators WHERE user_id = target_user_id;
    -- Remove presence
    DELETE FROM user_presence WHERE user_id = target_user_id;
    -- Remove settings
    DELETE FROM user_settings WHERE user_id = target_user_id;
    -- Remove profile
    DELETE FROM profiles WHERE user_id = target_user_id;
    -- Remove auth user
    DELETE FROM auth.users WHERE id = target_user_id;
END;
$$;

-- 4. Delete message - bypasses RLS
CREATE OR REPLACE FUNCTION admin_delete_message(target_message_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    DELETE FROM message_read_receipts WHERE message_id = target_message_id;
    DELETE FROM messages WHERE id = target_message_id;
END;
$$;

-- 5. Delete channel (cascade) - bypasses RLS
CREATE OR REPLACE FUNCTION admin_delete_channel(target_channel_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    DELETE FROM message_read_receipts WHERE channel_id = target_channel_id;
    DELETE FROM typing_indicators WHERE channel_id = target_channel_id;
    DELETE FROM messages WHERE channel_id = target_channel_id;
    DELETE FROM channel_members WHERE channel_id = target_channel_id;
    DELETE FROM channels WHERE id = target_channel_id;
END;
$$;

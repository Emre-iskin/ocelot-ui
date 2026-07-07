-- Quick fix: Run in Supabase SQL Editor

-- channel_members: allow authenticated users to insert/delete
DROP POLICY IF EXISTS "Users can add members to channels they belong to" ON channel_members;
DROP POLICY IF EXISTS "Users can leave channels" ON channel_members;
CREATE POLICY "Authenticated users can manage channel members"
    ON channel_members FOR ALL
    USING (auth.uid() IS NOT NULL)
    WITH CHECK (auth.uid() IS NOT NULL);

-- server_members: allow authenticated users to delete (leave server)
DROP POLICY IF EXISTS "Users can leave servers" ON server_members;
CREATE POLICY "Authenticated users can leave servers"
    ON server_members FOR DELETE
    USING (auth.uid() = user_id);

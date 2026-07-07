-- Enable Realtime for user_presence table
ALTER PUBLICATION supabase_realtime ADD TABLE user_presence;

-- Enable Realtime for message_read_receipts table
ALTER PUBLICATION supabase_realtime ADD TABLE message_read_receipts;

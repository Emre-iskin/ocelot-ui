-- FIX: Drop and recreate the trigger function cleanly
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS handle_new_user();

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    v_username TEXT;
    v_discriminator TEXT;
BEGIN
    v_username := NEW.raw_user_meta_data->>'username';
    
    IF v_username IS NULL OR v_username = '' THEN
        v_username := 'User';
    END IF;
    
    v_discriminator := generate_discriminator(v_username);
    
    INSERT INTO profiles (user_id, username, discriminator, display_name)
    VALUES (NEW.id, v_username, v_discriminator, v_username);
    
    RETURN NEW;
EXCEPTION WHEN OTHERS THEN
    RAISE LOG 'handle_new_user error: %', SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION handle_new_user();

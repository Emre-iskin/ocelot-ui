-- Re-add profile columns needed for Profile settings page
-- Run this in Supabase Dashboard > SQL Editor

-- about_me: Hakkımda / bio text
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='about_me') THEN
        ALTER TABLE profiles ADD COLUMN about_me VARCHAR(4096);
    END IF;
END $$;

-- banner: Özel arka plan / custom background image
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='banner') THEN
        ALTER TABLE profiles ADD COLUMN banner TEXT;
    END IF;
END $$;

-- status: Durum mesajı
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='status') THEN
        ALTER TABLE profiles ADD COLUMN status VARCHAR(1024);
    END IF;
END $$;

-- ============================================================
-- APP CONFIG + RECOVERY EMAIL — Run in Supabase SQL Editor
-- ============================================================

-- 1. App config tablosu (versiyon kontrolu, guncelleme zorunlulugu)
CREATE TABLE IF NOT EXISTS app_config (
    key VARCHAR(64) PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE app_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "app_config_public" ON app_config;
CREATE POLICY "app_config_public" ON app_config FOR SELECT USING (TRUE);

-- Baslangic degerleri
INSERT INTO app_config (key, value) VALUES
('min_app_version', '1.0.0'),
('latest_app_version', '1.0.0'),
('update_url', 'https://ocelot.chat/download'),
('update_title', 'Guncelleme Gerekli'),
('update_message', 'Ocelot''un yeni bir versiyonu mevcut. Devam etmek icin lutfen uygulamayi guncelleyin.'),
('force_update', 'true')
ON CONFLICT (key) DO NOTHING;

-- 2. Recovery email kolonu (profiles tablosuna)
DO $$ BEGIN
    ALTER TABLE profiles ADD COLUMN IF NOT EXISTS recovery_email VARCHAR(255);
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- 3. Email verification tablosu (sifre sifirlama icin)
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    token VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE password_reset_tokens ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "prt_owner" ON password_reset_tokens;
CREATE POLICY "prt_owner" ON password_reset_tokens FOR ALL USING (user_id = auth.uid());

-- Index
CREATE INDEX IF NOT EXISTS idx_prt_user ON password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_prt_token ON password_reset_tokens(token);

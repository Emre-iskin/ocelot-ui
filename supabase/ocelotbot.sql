-- ============================================================
-- OCELOT BOT — Run this in Supabase SQL Editor
-- Creates the official Ocelot bot for the Ocelot server
-- ============================================================

-- 1. Create the bot
INSERT INTO bots (id, owner_id, name, token, public, description, status, prefix)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    (SELECT id FROM auth.users LIMIT 1),
    'OcelotBot',
    'ocelotbot_secret_token_xK9mP2vL',
    true,
    'Ocelot sunucusu resmi botu. /ping, /help, /info, /avatar komutlari.',
    'online',
    '/'
)
ON CONFLICT (id) DO NOTHING;

-- 2. Add to Ocelot server (replace server_id with your actual server ID)
-- First check if your server exists and add the bot
DO $$
DECLARE
    v_server_id UUID;
BEGIN
    SELECT id INTO v_server_id FROM servers LIMIT 1;
    IF v_server_id IS NOT NULL THEN
        INSERT INTO bot_invites (bot_id, server_id)
        VALUES ('00000000-0000-0000-0000-000000000001', v_server_id)
        ON CONFLICT (bot_id, server_id) DO NOTHING;
    END IF;
END $$;

-- 3. Bot slash commands
INSERT INTO bot_commands (bot_id, name, description) VALUES
('00000000-0000-0000-0000-000000000001', 'ping', 'Botun gecikme suresini gosterir'),
('00000000-0000-0000-0000-000000000001', 'help', 'Tum komutlari listeler'),
('00000000-0000-0000-0000-000000000001', 'info', 'Sunucu hakkinda bilgi verir'),
('00000000-0000-0000-0000-000000000001', 'avatar', 'Bir kullanicinin avatarini gosterir'),
('00000000-0000-0000-0000-000000000001', 'say', 'Bot soyle dediginiz mesaji gonderir'),
('00000000-0000-0000-0000-000000000001', 'kullanici', 'Kullanici hakkinda bilgi gosterir'),
('00000000-0000-0000-0000-000000000001', 'sunucu', 'Sunucu istatistiklerini gosterir'),
('00000000-0000-0000-0000-000000000001', 'saat', 'Guncel saati gosterir'),
('00000000-0000-0000-0000-000000000001', 'rastgele', 'Rastgele bir sayi uretir')
ON CONFLICT (bot_id, name) DO NOTHING;

-- 4. message_create handler (main bot logic)
INSERT INTO bot_code (bot_id, event_type, code)
VALUES ('00000000-0000-0000-0000-000000000001', 'message_create', $$
// OcelotBot — message_create handler
// Works with the execute_bot_event Edge Function
const { content, channel_id, user_id } = payload;

if (!content || !content.startsWith('/')) return;

const args = content.slice(1).trim().split(/\s+/);
const cmd = args.shift()?.toLowerCase();

const username = payload.username || 'Kullanici';
const server_name = payload.server_name || 'Sunucu';

switch (cmd) {
    case 'ping': {
        const start = Date.now();
        return {
            reply: `Pong! Gecikme: ${Date.now() - start}ms`,
            channel_id
        };
    }
    case 'help': {
        return {
            reply: [
                '**OcelotBot Komutlari:**',
                '',
                '`/ping` — Gecikme suresini gosterir',
                '`/help` — Bu mesaji gosterir',
                '`/info` — Sunucu hakkinda bilgi',
                '`/avatar [kullanici]` — Avatar gosterir',
                '`/say [mesaj]` — Mesaj tekrarlar',
                '`/kullanici [kullanici]` — Kullanici bilgisi',
                '`/sunucu` — Sunucu istatistikleri',
                '`/saat` — Guncel saat',
                '`/rastgele [min] [max]` — Rastgele sayi',
            ].join('\n'),
            channel_id
        };
    }
    case 'info': {
        return {
            reply: [
                '**Ocelot Hakkinda**',
                '',
                'Ocelot, modern ve hizli bir sohbet uygulamasidir.',
                'Discord benzeri ozellikler, bot sistemi, sesli kanallar ve daha fazlasi.',
                '',
                'Gelistirici: **EmreZenzei#0001**',
                'Versiyon: Beta',
            ].join('\n'),
            channel_id
        };
    }
    case 'avatar': {
        return {
            reply: `${username} adli kullanicinin avatarini goruntuluyorsunuz.`,
            channel_id
        };
    }
    case 'say': {
        const msg = args.join(' ');
        if (!msg) return { reply: 'Bir mesaj girmelisiniz.', channel_id };
        return { reply: msg, channel_id };
    }
    case 'kullanici': {
        return {
            reply: [
                `**${username}**`,
                '',
                `Kullanici ID: ${user_id || 'Bilinmiyor'}`,
                `Sunucu: ${server_name}`,
            ].join('\n'),
            channel_id
        };
    }
    case 'sunucu': {
        return {
            reply: [
                `**${server_name} Istatistikleri**`,
                '',
                'Sunucu hakkinda detayli bilgi yakinda eklenecek.',
            ].join('\n'),
            channel_id
        };
    }
    case 'saat': {
        const now = new Date();
        const timeStr = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const dateStr = now.toLocaleDateString('tr-TR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        return {
            reply: `**Saat:** ${timeStr}\n**Tarih:** ${dateStr}`,
            channel_id
        };
    }
    case 'rastgele': {
        const min = parseInt(args[0]) || 1;
        const max = parseInt(args[1]) || 100;
        const num = Math.floor(Math.random() * (max - min + 1)) + min;
        return {
            reply: `Rastgele sayi: **${num}** (${min}-${max} arasi)`,
            channel_id
        };
    }
    default:
        return null;
}
$$)
ON CONFLICT (bot_id, event_type) DO UPDATE SET code = EXCLUDED.code;

-- 5. guild_member_add handler (welcome message)
INSERT INTO bot_code (bot_id, event_type, code)
VALUES ('00000000-0000-0000-0000-000000000001', 'guild_member_add', $$
// OcelotBot — guild_member_add handler (Welcome)
const { username, server_name } = payload;

return {
    reply: [
        `Hos geldin **${username}**! :tada:`,
        '',
        `**${server_name}** sunucusuna katildin.`,
        'Seni aramizda gordugumuz icin mutluyuz!',
        '',
        'Komutlari icin `/help` yazabilirsin.',
    ].join('\n'),
    channel_id: payload.channel_id
};
$$)
ON CONFLICT (bot_id, event_type) DO UPDATE SET code = EXCLUDED.code;

-- 6. ready handler (bot startup log)
INSERT INTO bot_code (bot_id, event_type, code)
VALUES ('00000000-0000-0000-0000-000000000001', 'ready', $$
// OcelotBot — ready handler
console.log('OcelotBot is online!');
return { status: 'online' };
$$)
ON CONFLICT (bot_id, event_type) DO UPDATE SET code = EXCLUDED.code;

-- Done!
-- Token: ocelotbot_secret_token_xK9mP2vL
-- Use this token in Server Settings > Bots > Bot Ekle

-- 7. increment_bot_stats RPC function
CREATE OR REPLACE FUNCTION increment_bot_stats(
    p_bot_id UUID,
    p_commands INTEGER DEFAULT 0,
    p_messages INTEGER DEFAULT 0,
    p_errors INTEGER DEFAULT 0,
    p_ms NUMERIC DEFAULT 0
)
RETURNS void AS $$
BEGIN
    INSERT INTO bot_stats (bot_id, stat_date, commands_executed, messages_processed, errors_count, avg_execution_ms)
    VALUES (p_bot_id, CURRENT_DATE, p_commands, p_messages, p_errors, p_ms)
    ON CONFLICT (bot_id, stat_date) DO UPDATE SET
        commands_executed = bot_stats.commands_executed + EXCLUDED.commands_executed,
        messages_processed = bot_stats.messages_processed + EXCLUDED.messages_processed,
        errors_count = bot_stats.errors_count + EXCLUDED.errors_count,
        avg_execution_ms = (bot_stats.avg_execution_ms + EXCLUDED.avg_execution_ms) / 2;
END;
$$ LANGUAGE plpgsql;

import { Key, Clipboard, Globe, Plus, Hash, Trash, Play, Square, RotateRight, Terminal, BarChart, Show, Bot, Refresh, Code } from "@styled-icons/boxicons-regular";
import { HelpCircle } from "@styled-icons/boxicons-solid";
import { observer } from "mobx-react-lite";
import styled, { css } from "styled-components/macro";

import styles from "./Panes.module.scss";
import { Text } from "preact-i18n";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";

import { internalEmit } from "../../../lib/eventEmitter";
import { supabase, db } from "../../../lib/supabase";

import UserIcon from "../../../components/common/user/UserIcon";
import { useClient } from "../../../controllers/client/ClientController";
import { modalController } from "../../../controllers/modals/ModalController";

interface BotData {
    id: string;
    token: string;
    name: string;
    public: boolean;
    interactions_url?: string;
    description?: string;
    avatar?: string;
    owner_id: string;
    created_at: string;
    status?: string;
    prefix?: string;
    language?: string;
    total_commands?: number;
    last_heartbeat?: string;
}

interface BotCommand {
    bot_id: string;
    name: string;
    description: string;
    options: any[];
}

interface BotCode {
    id: string;
    bot_id: string;
    event_type: string;
    code: string;
    enabled: boolean;
}

interface BotEvent {
    id: string;
    bot_id: string;
    event_type: string;
    channel_id: string;
    user_id: string;
    payload: any;
    result: any;
    error: string;
    execution_ms: number;
    created_at: string;
}

const Container = styled.div`
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding-bottom: 32px;
`;

const Section = styled.div`
    background: var(--secondary-background);
    border-radius: 12px;
    padding: 16px;
`;

const SectionTitle = styled.h3`
    margin: 0 0 12px;
    font-size: 14px;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.5px;
`;

const BotBadge = styled.div`
    display: inline-block;
    flex-shrink: 0;
    height: 1.3em;
    padding: 0px 4px;
    font-size: 0.7em;
    user-select: none;
    margin-inline-start: 2px;
    text-transform: uppercase;
    color: var(--accent-contrast);
    background: var(--accent);
    border-radius: calc(var(--border-radius) / 2);
`;

const StatusDot = styled.span<{ $status?: string }>`
    width: 8px;
    height: 8px;
    border-radius: 50%;
    display: inline-block;
    flex-shrink: 0;
    ${(p) => css`
        background: ${p.$status === "online" ? "#23a55a" : p.$status === "idle" ? "#F1C40F" : "#80848e"};
    `}
`;

const Card = styled.div`
    background: var(--tertiary-background);
    border-radius: 10px;
    padding: 16px;
    margin-bottom: 10px;
`;

const InputRow = styled.div`
    display: flex;
    gap: 8px;
    margin-bottom: 12px;
`;

const Input = styled.input`
    flex: 1;
    padding: 8px 12px;
    border-radius: 8px;
    border: 1px solid rgba(var(--primary-header-rgb), 0.15);
    background: var(--tertiary-background);
    color: var(--foreground);
    font-size: 14px;
    outline: none;
    &:focus { border-color: var(--accent); }
`;

const TextArea = styled.textarea`
    width: 100%;
    min-height: 300px;
    padding: 12px;
    border-radius: 8px;
    border: 1px solid rgba(var(--primary-header-rgb), 0.15);
    background: #1e1e1e;
    color: #d4d4d4;
    font-family: "Fira Code", "Consolas", "Monaco", monospace;
    font-size: 13px;
    line-height: 1.6;
    resize: vertical;
    outline: none;
    tab-size: 4;
    &:focus { border-color: var(--accent); }
`;

const Btn = styled.button<{ $primary?: boolean; $danger?: boolean; $small?: boolean }>`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: ${(p) => p.$small ? "4px 10px" : "8px 16px"};
    border-radius: 8px;
    border: none;
    font-size: ${(p) => p.$small ? "12px" : "13px"};
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.15s;
    font-family: inherit;
    ${(p) => p.$primary ? css`
        background: var(--accent);
        color: white;
    ` : p.$danger ? css`
        background: rgba(237, 66, 69, 0.15);
        color: #ed4245;
    ` : css`
        background: var(--tertiary-background);
        color: var(--foreground);
    `}
    &:hover { opacity: 0.85; }
    &:disabled { opacity: 0.4; cursor: not-allowed; }
`;

const TabBar = styled.div`
    display: flex;
    gap: 4px;
    margin-bottom: 12px;
    flex-wrap: wrap;
`;

const Tab = styled.button<{ active?: boolean }>`
    padding: 6px 14px;
    border-radius: 8px;
    border: none;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.15s;
    ${(p) => p.active ? css`
        background: var(--accent);
        color: white;
    ` : css`
        background: var(--tertiary-background);
        color: var(--text-secondary);
        &:hover { background: rgba(var(--primary-header-rgb), 0.15); }
    `}
`;

const CodeEditorWrapper = styled.div`
    position: relative;
    border-radius: 8px;
    overflow: hidden;
    border: 1px solid rgba(var(--primary-header-rgb), 0.15);
`;

const CodeEditorToolbar = styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    background: #252526;
    border-bottom: 1px solid rgba(var(--primary-header-rgb), 0.15);
`;

const EventLog = styled.div`
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-height: 300px;
    overflow-y: auto;
`;

const EventItem = styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    background: var(--tertiary-background);
    border-radius: 8px;
    font-size: 12px;
`;

const EmptyState = styled.div`
    text-align: center;
    padding: 32px;
    color: var(--text-secondary);
    font-size: 14px;
`;

const EventTypes = [
    { value: "message_create", label: "message_create", desc: "Mesaj geldiğinde" },
    { value: "message_delete", label: "message_delete", desc: "Mesaj silindiğinde" },
    { value: "interaction_create", label: "interaction_create", desc: "Slash komut çağrıldığında" },
    { value: "guild_member_add", label: "guild_member_add", desc: "Sunucuya biri katıldığında" },
    { value: "guild_member_remove", label: "guild_member_remove", desc: "Sunucudan biri ayrıldığında" },
    { value: "ready", label: "ready", desc: "Bot başlatıldığında" },
];

const SAMPLE_CODES: Record<string, string> = {
    message_create: `// message_create: Her yeni mesajda çalışır
// Mevcut değişkenler:
//   message.content  - Mesaj içeriği
//   message.author   - Mesajı gönderen kullanıcı
//   message.channel  - Kanal bilgisi
//   bot              - Bot instance
//   reply(text)      - Mesaja cevap ver

if (message.content === "!merhaba") {
    reply("Merhaba " + message.author.username + "! 👋");
}

if (message.content === "!saat") {
    reply("Şu anki saat: " + new Date().toLocaleTimeString("tr-TR"));
}

if (message.content === "!help") {
    reply("Komutlar: !merhaba, !saat, !help, !sunucu");
}

if (message.content === "!sunucu") {
    reply("Bu sunucu: " + (message.guild?.name || "Bilinmiyor"));
}`,
    interaction_create: `// interaction_create: Slash komut çağrıldığında çalışır
// Mevcut değişkenler:
//   interaction.command  - Komut adı
//   interaction.options  - Seçenekler
//   interaction.user     - Kullanıcı
//   interaction.guild    - Sunucu
//   reply(text)          - Yanıt gönder
//   defer()              - Yanıtı ertele (uzun işlemler için)
//   followUp(text)       - Ertelenmiş yanıtı tamamla

switch (interaction.command) {
    case "ping":
        reply("Pong! 🏓 Gecikme: " + Math.floor(Math.random() * 50) + "ms");
        break;
    case "hello":
        reply("Merhaba, " + interaction.user.username + "! 👋");
        break;
    case "info":
        reply("Bot: " + bot.name + "\\nSunucu: " + (interaction.guild?.name || "DM"));
        break;
}`,
    ready: `// ready: Bot başlatıldığında çalışır
// Bot 7/24 çalışmaya hazır!

console.log(bot.name + " botu çevrimiçi! 🟢");
console.log("Prefix:", bot.prefix);
console.log("Dil:", bot.language);`,
    guild_member_add: `// guild_member_add: Yeni üye katıldığında
// member: Katılan kullanıcı

if (member && member.username) {
    reply("Hoş geldin, " + member.username + "! 🎉");
}`,
};

function CommandManager({ bot }: { bot: BotData }) {
    const [commands, setCommands] = useState<BotCommand[]>([]);
    const [cmdName, setCmdName] = useState("");
    const [cmdDesc, setCmdDesc] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        db.getBotCommands(bot.id).then(setCommands).catch(() => {});
    }, [bot.id]);

    async function addCommand() {
        if (!cmdName.trim()) return;
        const name = cmdName.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
        if (name.length < 1 || name.length > 32) {
            setError("Komut adi 1-32 karakter olmali (kucuk harf, sayi, underscore)");
            return;
        }
        if (commands.some((c) => c.name === name)) {
            setError("Bu komut zaten var");
            return;
        }
        setLoading(true);
        setError("");
        try {
            await db.createBotCommand(bot.id, name, cmdDesc.trim());
            setCommands([...commands, { bot_id: bot.id, name, description: cmdDesc.trim(), options: [] }]);
            setCmdName("");
            setCmdDesc("");
        } catch (e: any) {
            setError(e?.message || String(e));
        }
        setLoading(false);
    }

    async function removeCommand(name: string) {
        setLoading(true);
        try {
            await db.deleteBotCommand(bot.id, name);
            setCommands(commands.filter((c) => c.name !== name));
        } catch (e: any) {
            setError(e?.message || String(e));
        }
        setLoading(false);
    }

    return (
        <Section>
            <SectionTitle><Terminal size={16} /> Slash Commands ({commands.length})</SectionTitle>
            <InputRow>
                <Input placeholder="/komut_adi" value={cmdName} disabled={loading}
                    onInput={(e: any) => setCmdName(e.target.value)} />
                <Input placeholder="Aciklama (opsiyonel)" value={cmdDesc} disabled={loading}
                    onInput={(e: any) => setCmdDesc(e.target.value)} />
                <Btn $primary onClick={addCommand} disabled={loading || !cmdName.trim()}>
                    <Plus size={16} />
                </Btn>
            </InputRow>
            {error && <div style={{ color: "#ed4245", fontSize: 12, marginBottom: 8 }}>{error}</div>}
            {commands.map((cmd) => (
                <div key={cmd.name} style={{
                    display: "flex", alignItems: "center", gap: 8,
                    padding: "8px 12px", background: "var(--tertiary-background)",
                    borderRadius: 8, marginBottom: 4,
                }}>
                    <span style={{ fontFamily: "monospace", fontSize: 13, fontWeight: 600 }}>/{cmd.name}</span>
                    <span style={{ flex: 1, fontSize: 12, color: "var(--text-secondary)" }}>{cmd.description || "Aciklama yok"}</span>
                    <Btn $danger $small onClick={() => removeCommand(cmd.name)}>
                        <Trash size={12} />
                    </Btn>
                </div>
            ))}
            {commands.length === 0 && (
                <EmptyState>Henuz komut yok. / ile baslayan komutlar olusturun.</EmptyState>
            )}
        </Section>
    );
}

function CodeEditor({ bot }: { bot: BotData }) {
    const [code, setCode] = useState("");
    const [eventType, setEventType] = useState("message_create");
    const [saving, setSaving] = useState(false);
    const [events, setEvents] = useState<BotEvent[]>([]);
    const [activeTab, setActiveTab] = useState<"code" | "events" | "stats">("code");
    const [stats, setStats] = useState<any>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        loadCode();
        loadEvents();
        loadStats();
    }, [bot.id, eventType]);

    async function loadCode() {
        try {
            const { data } = await supabase.from("bot_code").select("*").eq("bot_id", bot.id).eq("event_type", eventType).single();
            if (data) {
                setCode(data.code);
            } else {
                setCode(SAMPLE_CODES[eventType] || "// Write your bot code here\n");
            }
        } catch {
            setCode(SAMPLE_CODES[eventType] || "// Write your bot code here\n");
        }
    }

    async function saveCode() {
        setSaving(true);
        try {
            const { error } = await supabase.from("bot_code").upsert({
                bot_id: bot.id,
                event_type: eventType,
                code,
            }, { onConflict: "bot_id,event_type" });
            if (error) throw error;
        } catch (e: any) {
            console.error("Save code error:", e);
        }
        setSaving(false);
    }

    async function loadEvents() {
        try {
            const { data } = await supabase.from("bot_events").select("*").eq("bot_id", bot.id).order("created_at", { ascending: false }).limit(50);
            setEvents(data || []);
        } catch { setEvents([]); }
    }

    async function loadStats() {
        try {
            const { data } = await supabase.from("bot_stats").select("*").eq("bot_id", bot.id).order("stat_date", { ascending: false }).limit(7);
            if (data && data.length > 0) {
                setStats({
                    total_commands: data.reduce((s: number, d: any) => s + d.commands_executed, 0),
                    total_errors: data.reduce((s: number, d: any) => s + d.errors_count, 0),
                    avg_ms: Math.round(data.reduce((s: number, d: any) => s + d.avg_execution_ms, 0) / data.length),
                    days: data.length,
                });
            }
        } catch {}
    }

    function handleKeyDown(e: KeyboardEvent) {
        if (e.key === "Tab") {
            e.preventDefault();
            const ta = textareaRef.current;
            if (ta) {
                const start = ta.selectionStart;
                const end = ta.selectionEnd;
                setCode(code.substring(0, start) + "    " + code.substring(end));
                setTimeout(() => {
                    ta.selectionStart = ta.selectionEnd = start + 4;
                }, 0);
            }
        }
        if ((e.ctrlKey || e.metaKey) && e.key === "s") {
            e.preventDefault();
            saveCode();
        }
    }

    return (
        <Section>
            <TabBar>
                <Tab active={activeTab === "code"} onClick={() => setActiveTab("code")}>
                    <Code size={14} /> Kod Editoru
                </Tab>
                <Tab active={activeTab === "events"} onClick={() => { setActiveTab("events"); loadEvents(); }}>
                    <Terminal size={14} /> Event Log ({events.length})
                </Tab>
                <Tab active={activeTab === "stats"} onClick={() => { setActiveTab("stats"); loadStats(); }}>
                    <BarChart size={14} /> Istatistikler
                </Tab>
            </TabBar>

            {activeTab === "code" && (
                <>
                    <div style={{ display: "flex", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
                        {EventTypes.map((et) => (
                            <Btn key={et.value} $small
                                $primary={eventType === et.value}
                                onClick={() => setEventType(et.value)}>
                                {et.label}
                            </Btn>
                        ))}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 8 }}>
                        {EventTypes.find((e) => e.value === eventType)?.desc} | Ctrl+S ile kaydet
                    </div>
                    <CodeEditorWrapper>
                        <CodeEditorToolbar>
                            <span style={{ fontSize: 12, color: "#80848e", fontFamily: "monospace" }}>
                                {bot.language || "javascript"} | {eventType}
                            </span>
                            <div style={{ flex: 1 }} />
                            <Btn $small onClick={loadCode}><Refresh size={12} /> Yenile</Btn>
                            <Btn $primary $small onClick={saveCode} disabled={saving}>
                                {saving ? "Kaydediliyor..." : "Kaydet"}
                            </Btn>
                        </CodeEditorToolbar>
                        <TextArea
                            ref={textareaRef}
                            value={code}
                            onInput={(e: any) => setCode(e.target.value)}
                            onKeyDown={handleKeyDown}
                            spellCheck={false}
                        />
                    </CodeEditorWrapper>
                </>
            )}

            {activeTab === "events" && (
                <EventLog>
                    {events.length === 0 ? (
                        <EmptyState>Henuz event logu yok. Bot bir komut calistirdiginda burada gorunecek.</EmptyState>
                    ) : events.map((ev) => (
                        <EventItem key={ev.id}>
                            <StatusDot $status={ev.error ? undefined : "online"} />
                            <span style={{ fontWeight: 600, fontFamily: "monospace", fontSize: 11 }}>{ev.event_type}</span>
                            <span style={{ flex: 1, color: "var(--text-secondary)" }}>
                                {ev.error ? `Hata: ${ev.error}` : `${ev.execution_ms}ms`}
                            </span>
                            <span style={{ color: "var(--text-secondary)", fontSize: 11 }}>
                                {new Date(ev.created_at).toLocaleTimeString("tr-TR")}
                            </span>
                        </EventItem>
                    ))}
                </EventLog>
            )}

            {activeTab === "stats" && (
                <div>
                    {stats ? (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                            <div style={{ textAlign: "center", padding: 12, background: "var(--tertiary-background)", borderRadius: 8 }}>
                                <div style={{ fontSize: 24, fontWeight: 700, color: "var(--accent)" }}>{stats.total_commands}</div>
                                <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>Toplam Komut</div>
                            </div>
                            <div style={{ textAlign: "center", padding: 12, background: "var(--tertiary-background)", borderRadius: 8 }}>
                                <div style={{ fontSize: 24, fontWeight: 700, color: "#23a55a" }}>{stats.avg_ms}ms</div>
                                <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>Ort. Calisma</div>
                            </div>
                            <div style={{ textAlign: "center", padding: 12, background: "var(--tertiary-background)", borderRadius: 8 }}>
                                <div style={{ fontSize: 24, fontWeight: 700, color: stats.total_errors > 0 ? "#ed4245" : "#23a55a" }}>{stats.total_errors}</div>
                                <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>Hata</div>
                            </div>
                        </div>
                    ) : (
                        <EmptyState>Istatistik bulunamadi. Bot kullanim basladiginda burada gorunecek.</EmptyState>
                    )}
                </div>
            )}
        </Section>
    );
}

interface Props {
    bot: BotData;
    onDelete(): void;
    onUpdate(changes: any): void;
}

function BotCard({ bot, onDelete, onUpdate }: Props) {
    const client = useClient();
    const [expanded, setExpanded] = useState(false);
    const [showToken, setShowToken] = useState(false);
    const [editingName, setEditingName] = useState(false);
    const [name, setName] = useState(bot.name);
    const [desc, setDesc] = useState(bot.description || "");
    const [pub, setPub] = useState(bot.public);
    const [activeSection, setActiveSection] = useState<"overview" | "commands" | "code" | "settings">("overview");

    const user = client.users.get(bot.owner_id);

    async function saveChanges() {
        try {
            await supabase.from("bots").update({ name, description: desc, public: pub }).eq("id", bot.id);
            onUpdate({ name, description: desc, public: pub });
            setEditingName(false);
        } catch (e) {
            console.error("Bot update error:", e);
        }
    }

    function copyToken() {
        navigator.clipboard.writeText(bot.token);
        internalEmit("Toast", "show", { type: "success", message: "Token kopyalandi!" });
    }

    return (
        <Card>
            <div style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }} onClick={() => setExpanded(!expanded)}>
                <div style={{
                    width: 48, height: 48, borderRadius: 12, background: "var(--accent)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 20, fontWeight: 700, color: "white", flexShrink: 0,
                }}>
                    {bot.avatar ? <img src={bot.avatar} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 12 }} /> : bot.name?.charAt(0)?.toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ fontWeight: 600, fontSize: 16 }}>{bot.name}</span>
                        <BotBadge>BOT</BotBadge>
                        <StatusDot $status={bot.status} />
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                        {bot.description || "Aciklama yok"} | {bot.total_commands || 0} komut calistirildi
                    </div>
                </div>
            </div>

            {expanded && (
                <div style={{ marginTop: 16 }}>
                    <TabBar>
                        <Tab active={activeSection === "overview"} onClick={() => setActiveSection("overview")}>Genel Bakis</Tab>
                        <Tab active={activeSection === "commands"} onClick={() => setActiveSection("commands")}>Komutlar</Tab>
                        <Tab active={activeSection === "code"} onClick={() => setActiveSection("code")}>Kod Editoru</Tab>
                        <Tab active={activeSection === "settings"} onClick={() => setActiveSection("settings")}>Ayarlar</Tab>
                    </TabBar>

                    {activeSection === "overview" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>
                                <div style={{ padding: 12, background: "var(--tertiary-background)", borderRadius: 8, textAlign: "center" }}>
                                    <div style={{ fontSize: 20, fontWeight: 700, color: "var(--accent)" }}>{bot.total_commands || 0}</div>
                                    <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>Komut Calistirma</div>
                                </div>
                                <div style={{ padding: 12, background: "var(--tertiary-background)", borderRadius: 8, textAlign: "center" }}>
                                    <div style={{ fontSize: 20, fontWeight: 700, color: bot.status === "online" ? "#23a55a" : "#80848e" }}>
                                        {bot.status === "online" ? "Online" : "Offline"}
                                    </div>
                                    <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>Durum</div>
                                </div>
                            </div>

                            <div>
                                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 4 }}>Bot Kodu (Token)</div>
                                <div style={{ fontSize: 11, color: "var(--text-secondary)", marginBottom: 6 }}>
                                    Bu kodu sunucu sahibine gonderin. Sunucu Ayarlari &gt; Botlar &gt; "Bot Ekle" bolumune girerek botu sunucuya ekleyebilirler.
                                </div>
                                <div style={{ display: "flex", gap: 6 }}>
                                    <Input
                                        type={showToken ? "text" : "password"}
                                        value={showToken ? bot.token : "••••••••••••••••••••••••"}
                                        readOnly
                                        style={{ fontFamily: "monospace", fontSize: 12 }}
                                    />
                                    <Btn $small onClick={() => setShowToken(!showToken)}>
                                        <Show size={14} />
                                    </Btn>
                                    <Btn $small onClick={copyToken}>
                                        <Clipboard size={14} />
                                    </Btn>
                                </div>
                            </div>

                            <div>
                                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 4 }}>Webhook URL (Interaction)</div>
                                <Input
                                    placeholder="https://your-server.com/webhook"
                                    value={bot.interactions_url || ""}
                                    onInput={(e: any) => {
                                        const val = e.target.value;
                                        supabase.from("bots").update({ interactions_url: val || null }).eq("id", bot.id);
                                    }}
                                />
                                <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 4 }}>
                                    Bot komut calistirildiginda POST istegi gonderilecek URL
                                </div>
                            </div>
                        </div>
                    )}

                    {activeSection === "commands" && <CommandManager bot={bot} />}
                    {activeSection === "code" && <CodeEditor bot={bot} />}

                    {activeSection === "settings" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            <div>
                                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 4 }}>Bot Adi</div>
                                <div style={{ display: "flex", gap: 6 }}>
                                    <Input value={name} onInput={(e: any) => setName(e.target.value)} />
                                    <Btn $primary onClick={saveChanges}>Kaydet</Btn>
                                </div>
                            </div>
                            <div>
                                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 4 }}>Aciklama</div>
                                <Input value={desc} onInput={(e: any) => setDesc(e.target.value)} placeholder="Bot aciklamasi..." />
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <input
                                    type="checkbox"
                                    checked={pub}
                                    onChange={(e: any) => { setPub(e.target.checked); }}
                                    style={{ width: 18, height: 18, accentColor: "var(--accent)" }}
                                />
                                <span style={{ fontSize: 13 }}>Public (Herkes gorebilir ve token ile ekleyebilir)</span>
                            </div>
                            <Btn $primary onClick={saveChanges}>Degisiklikleri Kaydet</Btn>
                            <div style={{ borderTop: "1px solid rgba(var(--primary-header-rgb), 0.1)", paddingTop: 12 }}>
                                <Btn $danger onClick={onDelete}>
                                    <Trash size={14} /> Botu Sil
                                </Btn>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </Card>
    );
}

export const MyBots = observer(() => {
    const client = useClient();
    const [bots, setBots] = useState<BotData[]>([]);
    const [loading, setLoading] = useState(true);
    const [newBotName, setNewBotName] = useState("");
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        loadBots();
    }, []);

    async function loadBots() {
        setLoading(true);
        try {
            const { data } = await supabase.from("bots").select("*").eq("owner_id", client.user?._id).order("created_at", { ascending: false });
            setBots(data || []);
        } catch (e) {
            console.error("Load bots error:", e);
        }
        setLoading(false);
    }

    async function createBot() {
        if (!newBotName.trim() || creating) return;
        setCreating(true);
        try {
            const { data, error } = await supabase.from("bots").insert({
                name: newBotName.trim(),
                owner_id: client.user?._id,
                public: false,
            }).select().single();
            if (error) throw error;
            setBots([data, ...bots]);
            setNewBotName("");
        } catch (e: any) {
            console.error("Create bot error:", e);
            internalEmit("Toast", "show", { type: "error", message: e?.message || "Bot olusturulamadi" });
        }
        setCreating(false);
    }

    async function deleteBot(botId: string) {
        if (!confirm("Bu botu silmek istediginize emin misiniz? Bu islem geri alinamaz.")) return;
        try {
            await supabase.from("bots").delete().eq("id", botId);
            setBots(bots.filter((b) => b.id !== botId));
        } catch (e) {
            console.error("Delete bot error:", e);
        }
    }

    function updateBot(botId: string, changes: any) {
        setBots(bots.map((b) => b.id === botId ? { ...b, ...changes } : b));
    }

    return (
        <Container>
            <Section>
                <SectionTitle><Bot size={16} /> Botlarim ({bots.length}) <span style={{ fontSize: 10, background: "var(--warning)", color: "#000", padding: "2px 6px", borderRadius: 4, marginLeft: 8, fontWeight: 700 }}>BETA</span></SectionTitle>
                <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 12 }}>
                    Bot sistemi henuz beta asamasindadir. Bazi ozellikler calismayabilir veya zamanla degisebilir.
                </div>

                <InputRow>
                    <Input
                        placeholder="Yeni bot adi..."
                        value={newBotName}
                        onInput={(e: any) => setNewBotName(e.target.value)}
                        onKeyDown={(e: any) => e.key === "Enter" && createBot()}
                    />
                    <Btn $primary onClick={createBot} disabled={creating || !newBotName.trim()}>
                        <Plus size={16} /> {creating ? "Olusturuluyor..." : "Bot Olustur"}
                    </Btn>
                </InputRow>
            </Section>

            {loading ? (
                <EmptyState>Yukleniyor...</EmptyState>
            ) : bots.length === 0 ? (
                <EmptyState>
                    <Bot size={48} style={{ opacity: 0.3, marginBottom: 12 }} />
                    <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>Henuz botunuz yok</div>
                    <div style={{ fontSize: 13 }}>Yukaridaki alandan ilk botunuzu olusturun!</div>
                </EmptyState>
            ) : (
                bots.map((bot) => (
                    <BotCard
                        key={bot.id}
                        bot={bot}
                        onDelete={() => deleteBot(bot.id)}
                        onUpdate={(changes) => updateBot(bot.id, changes)}
                    />
                ))
            )}

            <Section>
                <SectionTitle><HelpCircle size={16} /> Bot Sistemi Hakkinda</SectionTitle>
                <div style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.6 }}>
                    <p style={{ margin: "0 0 8px" }}><strong>Slash Commands:</strong> / ile baslayan komutlar olusturun. Kullanicilar bu komutlari kullanabilir.</p>
                    <p style={{ margin: "0 0 8px" }}><strong>Kod Editoru:</strong> JavaScript ile bot kodlarinizi yazin. message_create, interaction_create, ready gibi eventler icin handler yazabilirsiniz.</p>
                    <p style={{ margin: "0 0 8px" }}><strong>7/24 Calisma:</strong> Botlariniz Supabase Edge Functions uzerinde calisir. Heartbeat sistemi ile online durumu takip edilir.</p>
                    <p style={{ margin: "0 0 8px" }}><strong>Webhook URL:</strong> Bot komutlari calistirildiginda bu URL&apos;a POST istegi gonderilir. Kendi sunucunuzu buraya isaretleyebilirsiniz.</p>
                    <p style={{ margin: 0 }}><strong>Bot Ekleme:</strong> Bot kodunu (token) kopyalayin. Sunucu sahibi Ayarlar &gt; Botlar bolumunden bu kodu girerek botu sunucuya ekleyebilir.</p>
                </div>
            </Section>
        </Container>
    );
});

import { Shield, User, Group, Message, Server, Trash, Search, Crown, LeftArrow as ArrowBack, LogOut, LogIn } from "@styled-icons/boxicons-solid";
import { ChevronRight, Check, X as XIcon, Refresh, Hash, Flag, ShieldAlt } from "@styled-icons/boxicons-regular";
import { observer } from "mobx-react-lite";
import { useState, useEffect, useCallback } from "preact/hooks";
import styled, { css } from "styled-components/macro";

import { useClient } from "../../../controllers/client/ClientController";
import { isAdmin } from "../../../lib/admin";
import { supabase, setCachedSession } from "../../../lib/supabase";

const Container = styled.div`
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding-bottom: 32px;
`;

const Header = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 16px 0;
`;

const BackBtn = styled.button`
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    border: none;
    background: var(--secondary-background);
    color: var(--foreground);
    cursor: pointer;
    transition: background 0.15s;
    &:hover { background: var(--tertiary-background); }
`;

const Title = styled.h2`
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 8px;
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

const StatGrid = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
    gap: 10px;
`;

const StatCard = styled.div`
    background: var(--tertiary-background);
    border-radius: 10px;
    padding: 14px;
    text-align: center;
`;

const StatValue = styled.div`
    font-size: 24px;
    font-weight: 700;
    color: var(--accent);
`;

const StatLabel = styled.div`
    font-size: 11px;
    color: var(--text-secondary);
    margin-top: 4px;
`;

const SearchBar = styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    background: var(--tertiary-background);
    border-radius: 10px;
    margin-bottom: 12px;
`;

const SearchInput = styled.input`
    flex: 1;
    background: none;
    border: none;
    outline: none;
    color: var(--foreground);
    font-size: 14px;
    &::placeholder { color: var(--text-secondary); }
`;

const List = styled.div`
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-height: 400px;
    overflow-y: auto;
`;

const ListItem = styled.div<{ clickable?: boolean }>`
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    background: var(--tertiary-background);
    border-radius: 8px;
    cursor: ${(props) => (props.clickable ? "pointer" : "default")};
    transition: background 0.1s;
    ${(props) =>
        props.clickable &&
        css`
            &:hover { background: rgba(var(--primary-header-rgb), 0.15); }
        `}
`;

const Avatar = styled.div`
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    font-weight: 700;
    color: var(--accent-foreground);
    flex-shrink: 0;
`;

const ItemInfo = styled.div`
    flex: 1;
    min-width: 0;
`;

const ItemName = styled.div`
    font-size: 14px;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
`;

const ItemMeta = styled.div`
    font-size: 12px;
    color: var(--text-secondary);
`;

const ActionBtn = styled.button<{ danger?: boolean }>`
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 6px 10px;
    border-radius: 6px;
    border: none;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: opacity 0.15s;
    flex-shrink: 0;
    ${(props) =>
        props.danger
            ? css`
                  background: rgba(237, 66, 69, 0.15);
                  color: #ed4245;
                  &:hover { background: rgba(237, 66, 69, 0.25); }
              `
            : css`
                  background: rgba(var(--accent-rgb, 88, 101, 242), 0.15);
                  color: var(--accent);
                  &:hover { background: rgba(var(--accent-rgb, 88, 101, 242), 0.25); }
              `}
    &:disabled { opacity: 0.4; cursor: not-allowed; }
`;

const DetailPanel = styled.div`
    display: flex;
    flex-direction: column;
    gap: 12px;
`;

const DetailHeader = styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
`;

const DetailRow = styled.div`
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 0;
    border-bottom: 1px solid rgba(var(--primary-header-rgb), 0.08);
    font-size: 13px;
`;

const DetailLabel = styled.span`
    color: var(--text-secondary);
`;

const DetailValue = styled.span`
    font-weight: 500;
    word-break: break-all;
    max-width: 200px;
    text-align: right;
`;

const TabBar = styled.div`
    display: flex;
    gap: 4px;
    margin-bottom: 12px;
`;

const Tab = styled.button<{ active?: boolean }>`
    padding: 6px 14px;
    border-radius: 8px;
    border: none;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.15s;
    ${(props) =>
        props.active
            ? css`
                  background: var(--accent);
                  color: var(--accent-foreground);
              `
            : css`
                  background: var(--tertiary-background);
                  color: var(--text-secondary);
                  &:hover { background: rgba(var(--primary-header-rgb), 0.1); }
              `}
`;

const Badge = styled.span<{ color?: string }>`
    padding: 2px 8px;
    border-radius: 10px;
    font-size: 11px;
    font-weight: 600;
    ${(props) =>
        css`
            background: ${props.color || "var(--accent)"};
            color: white;
        `}
`;

const Empty = styled.div`
    text-align: center;
    padding: 32px;
    color: var(--text-secondary);
    font-size: 14px;
`;

type View = "home" | "users" | "servers" | "messages" | "frames" | "titles" | "reports" | "user_detail" | "server_detail";

const COLORS = ["#5865F2", "#57F287", "#FEE75C", "#EB459E", "#ED4245", "#FF6B6B", "#4ECDC4", "#45B7D1"];
function getColor(id: string) {
    let hash = 0;
    for (let i = 0; i < id.length; i++) hash = id.charCodeAt(i) + ((hash << 5) - hash);
    return COLORS[Math.abs(hash) % COLORS.length];
}

export const AdminPane = observer(() => {
    const client = useClient();
    const isUserAdmin = isAdmin(client.user);

    const [view, setView] = useState<View>("home");
    const [loading, setLoading] = useState(true);

    // Stats
    const [stats, setStats] = useState({ users: 0, servers: 0, channels: 0, messages: 0, online: 0 });

    // Lists
    const [users, setUsers] = useState<any[]>([]);
    const [servers, setServers] = useState<any[]>([]);
    const [messages, setMessages] = useState<any[]>([]);
    const [search, setSearch] = useState("");

    // Detail
    const [selectedUser, setSelectedUser] = useState<any>(null);
    const [selectedServer, setSelectedServer] = useState<any>(null);
    const [userMessages, setUserMessages] = useState<any[]>([]);
    const [serverChannels, setServerChannels] = useState<any[]>([]);
    const [serverMembers, setServerMembers] = useState<any[]>([]);

    const [messageTab, setMessageTab] = useState<"all" | "users" | "servers" | "channels">("all");

    // Frames
    const [frames, setFrames] = useState<any[]>([]);
    const [frameName, setFrameName] = useState("");
    const [frameUploading, setFrameUploading] = useState(false);
    const [frameError, setFrameError] = useState("");

    // Titles
    const [titles, setTitles] = useState<any[]>([]);
    const [titleUserSearch, setTitleUserSearch] = useState("");
    const [selectedTitleUser, setSelectedTitleUser] = useState<any>(null);
    const [userTitles, setUserTitles] = useState<any[]>([]);

    // Reports
    const [reports, setReports] = useState<any[]>([]);

    useEffect(() => {
        if (isUserAdmin) loadStats();
    }, [isUserAdmin]);

    async function loadStats() {
        setLoading(true);
        try {
            const [usersRes, serversRes, channelsRes, messagesRes, onlineRes] = await Promise.all([
                supabase.from("profiles").select("*", { count: "exact", head: true }),
                supabase.from("servers").select("*", { count: "exact", head: true }),
                supabase.from("channels").select("*", { count: "exact", head: true }),
                supabase.from("messages").select("*", { count: "exact", head: true }),
                supabase.from("user_presence").select("*", { count: "exact", head: true }).eq("online", true),
            ]);
            setStats({
                users: usersRes.count ?? 0,
                servers: serversRes.count ?? 0,
                channels: channelsRes.count ?? 0,
                messages: messagesRes.count ?? 0,
                online: onlineRes.count ?? 0,
            });
        } catch (e) {
            console.error("[Admin] loadStats error:", e);
        } finally {
            setLoading(false);
        }
    }

    async function loadUsers() {
        setLoading(true);
        try {
            const { data } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
            setUsers(data || []);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    async function loadServers() {
        setLoading(true);
        try {
            const { data } = await supabase.from("servers").select("*").order("created_at", { ascending: false });
            setServers(data || []);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    async function loadMessages() {
        setLoading(true);
        try {
            const { data: msgs } = await supabase.from("messages").select("id, content, author_id, channel_id, created_at").order("created_at", { ascending: false }).limit(100);
            if (!msgs) { setMessages([]); return; }
            const authorIds = [...new Set(msgs.map((m: any) => m.author_id))];
            const { data: profiles } = await supabase.from("profiles").select("user_id, username, discriminator").in("user_id", authorIds);
            const profileMap: Record<string, any> = {};
            if (profiles) for (const p of profiles) profileMap[p.user_id] = p;
            setMessages(msgs.map((m: any) => ({ ...m, profile: profileMap[m.author_id] })));
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    async function viewUser(userId: string) {
        const { data: profile } = await supabase.from("profiles").select("*").eq("user_id", userId).single();
        const { data: presence } = await supabase.from("user_presence").select("online, last_seen").eq("user_id", userId).single();
        const { data: serverMembers } = await supabase.from("server_members").select("server_id").eq("user_id", userId);
        const { data: msgData } = await supabase.from("messages").select("id, content, channel_id, created_at").eq("author_id", userId).order("created_at", { ascending: false }).limit(50);
        setSelectedUser({ ...profile, presence, serverCount: serverMembers?.length || 0, messageCount: msgData?.length || 0, recentMessages: msgData || [] });
        setView("user_detail");
    }

    async function viewServer(serverId: string) {
        const { data: server } = await supabase.from("servers").select("*").eq("id", serverId).single();
        const { data: channels } = await supabase.from("channels").select("*").eq("server_id", serverId);
        const { data: members } = await supabase.from("server_members").select("user_id").eq("server_id", serverId);
        let memberProfiles: any[] = [];
        if (members && members.length > 0) {
            const { data: profiles } = await supabase.from("profiles").select("user_id, username, discriminator, avatar").in("user_id", members.map((m: any) => m.user_id));
            memberProfiles = profiles || [];
        }
        setSelectedServer({ ...server, channels: channels || [], members: memberProfiles });
        setView("server_detail");
    }

    async function deleteUser(userId: string) {
        if (!confirm("Are you sure you want to delete this user? This cannot be undone.")) return;
        try {
            const { error } = await supabase.rpc("admin_delete_user", { target_user_id: userId });
            if (error) throw error;
            setUsers(users.filter((u) => u.user_id !== userId));
            if (view === "user_detail") setView("users");
        } catch (e) { console.error("[Admin] deleteUser error:", e); }
    }

    async function deleteServer(serverId: string) {
        if (!confirm("Are you sure you want to delete this entire server? This cannot be undone.")) return;
        try {
            const { error } = await supabase.rpc("admin_delete_server", { target_server_id: serverId });
            if (error) throw error;
            setServers(servers.filter((s) => s.id !== serverId));
            if (view === "server_detail") setView("servers");
        } catch (e) { console.error("[Admin] deleteServer error:", e); }
    }

    async function deleteMessage(msgId: string) {
        try {
            const { error } = await supabase.rpc("admin_delete_message", { target_message_id: msgId });
            if (error) throw error;
            setMessages(messages.filter((m) => m.id !== msgId));
        } catch (e) { console.error("[Admin] deleteMessage error:", e); }
    }

    async function deleteChannel(channelId: string) {
        if (!confirm("Delete this channel and all its messages?")) return;
        try {
            const { error } = await supabase.rpc("admin_delete_channel", { target_channel_id: channelId });
            if (error) throw error;
            if (selectedServer) {
                const newChannels = selectedServer.channels.filter((c: any) => c.id !== channelId);
                setServerChannels(newChannels);
                setSelectedServer({ ...selectedServer, channels: newChannels });
            }
        } catch (e) { console.error("[Admin] deleteChannel error:", e); }
    }

    async function loginAsUser(userId: string, username: string) {
        if (!confirm(`Login as ${username}? You will be signed out of your admin account.`)) return;
        try {
            // Get temp password from RPC
            const { data, error } = await supabase.rpc("admin_login_as", { target_user_id: userId });
            if (error) throw error;

            const { email, temp_password } = (data as any[])[0];

            // Sign out current admin
            await supabase.auth.signOut();

            // Sign in as target user
            const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
                email,
                password: temp_password,
            });

            if (signInError) throw signInError;

            if (authData.session) {
                setCachedSession(authData.session);
                // Reload the app to initialize as the new user
                window.location.href = "/";
            }
        } catch (e) {
            console.error("[Admin] loginAsUser error:", e);
            alert("Failed to login as user: " + (e as Error).message);
        }
    }

    if (!isUserAdmin) {
        return (
            <Container>
                <Section>
                    <SectionTitle><Shield size={20} /> Admin Panel</SectionTitle>
                    <p style={{ color: "var(--text-secondary)" }}>You don't have admin access.</p>
                </Section>
            </Container>
        );
    }

    function navigateTo(v: View) {
        setView(v);
        setSearch("");
        if (v === "users") loadUsers();
        if (v === "servers") loadServers();
        if (v === "messages") loadMessages();
        if (v === "frames") loadFrames();
        if (v === "titles") loadTitles();
        if (v === "reports") loadReports();
    }

    async function loadReports() {
        setLoading(true);
        try {
            const { data } = await supabase.from("reports").select("*").order("created_at", { ascending: false });
            setReports(data || []);
        } catch (e) { setReports([]); }
        finally { setLoading(false); }
    }

    async function updateReportStatus(reportId: string, status: string) {
        try {
            await supabase.from("reports").update({ status }).eq("id", reportId);
            setReports(reports.map((r) => r.id === reportId ? { ...r, status } : r));
        } catch {}
    }

    async function deleteReport(reportId: string) {
        try {
            await supabase.from("reports").delete().eq("id", reportId);
            setReports(reports.filter((r) => r.id !== reportId));
        } catch {}
    }

    async function loadFrames() {
        try {
            const { data } = await supabase.from("avatar_frames").select("*").order("created_at", { ascending: false });
            setFrames(data || []);
        } catch (e) {
            setFrames([]);
        }
    }

    const PRESET_TITLES = [
        { title: "Romantik", emoji: "💕", color: "#FF69B4" },
        { title: "Efsane", emoji: "🏆", color: "#FFD700" },
        { title: "Moderatör", emoji: "🛡️", color: "#5865F2" },
        { title: "Destekçi", emoji: "❤️", color: "#ED4245" },
        { title: "Guru", emoji: "🧙", color: "#9B59B6" },
        { title: "Veteran", emoji: "🎖️", color: "#E67E22" },
        { title: "Noob", emoji: "🐣", color: "#2ECC71" },
        { title: "Kaçak", emoji: "🦊", color: "#E74C3C" },
        { title: "Rich", emoji: "💎", color: "#3498DB" },
        { title: "Anime Aşığı", emoji: "🌸", color: "#FFB7C5" },
        { title: "Gece Kuşu", emoji: "🦉", color: "#2C3E50" },
        { title: "Mizah Ustası", emoji: "😂", color: "#F1C40F" },
    ];

    async function loadTitles() {
        try {
            const { data } = await supabase.from("user_titles").select("*, profiles:user_id(username, discriminator)").order("assigned_at", { ascending: false });
            setTitles(data || []);
        } catch (e) {
            setTitles([]);
        }
    }

    async function loadUserTitles(userId: string) {
        try {
            const { data } = await supabase.from("user_titles").select("*").eq("user_id", userId);
            setUserTitles(data || []);
        } catch (e) {
            setUserTitles([]);
        }
    }

    async function searchTitleUser() {
        if (!titleUserSearch.trim()) return;
        const parts = titleUserSearch.split("#");
        const username = parts[0].trim();
        const disc = parts[1]?.trim() || "0001";
        try {
            const { data } = await supabase.from("profiles").select("*").eq("username", username).eq("discriminator", disc).single();
            if (data) {
                setSelectedTitleUser(data);
                loadUserTitles(data.user_id);
            }
        } catch {}
    }

    async function assignTitle(preset: typeof PRESET_TITLES[0]) {
        if (!selectedTitleUser) return;
        try {
            await supabase.from("user_titles").insert({
                user_id: selectedTitleUser.user_id,
                title: preset.title,
                emoji: preset.emoji,
                color: preset.color,
                assigned_by: client.user?._id,
            });
            loadUserTitles(selectedTitleUser.user_id);
            loadTitles();
        } catch {}
    }

    async function removeTitle(titleId: string) {
        try {
            await supabase.from("user_titles").delete().eq("id", titleId);
            if (selectedTitleUser) loadUserTitles(selectedTitleUser.user_id);
            loadTitles();
        } catch {}
    }

    async function addFrame(e: Event) {
        const input = e.target as HTMLInputElement;
        const file = input?.files?.[0];
        if (!file || !frameName.trim()) return;

        setFrameUploading(true);
        setFrameError("");
        try {
            const formData = new FormData();
            formData.append("image", file);
            const res = await fetch(`https://api.imgbb.com/1/upload?key=${import.meta.env.VITE_IMGBB_API_KEY || "your-imgbb-api-key"}`, {
                method: "POST",
                body: formData,
            });
            const json = await res.json();
            if (json.data?.url) {
                const { error } = await supabase.from("avatar_frames").insert({
                    name: frameName.trim(),
                    image_url: json.data.url,
                    created_by: client.user?._id,
                });
                if (error) {
                    console.error("Insert error:", error);
                    setFrameError(`DB hatası: ${error.message}. Tabloyu Supabase SQL Editor'da çalıştırmayı deneyin.`);
                } else {
                    setFrameName("");
                    loadFrames();
                }
            } else {
                setFrameError("imgbb yükleme başarısız oldu");
            }
        } catch (err: any) {
            console.error("Frame upload error:", err);
            setFrameError(err?.message || "Bilinmeyen hata");
        }
        setFrameUploading(false);
        input.value = "";
    }

    async function deleteFrame(id: string) {
        try {
            await supabase.from("avatar_frames").delete().eq("id", id);
        } catch {}
        loadFrames();
    }

    function renderHome() {
        return (
            <>
                <Section>
                    <SectionTitle><Crown size={16} color="#FFD700" /> Platform Admin</SectionTitle>
                    <p style={{ color: "var(--text-secondary)", margin: 0, fontSize: 13 }}>
                        Full access. You can view, edit, and delete any account, server, channel, or message.
                    </p>
                </Section>

                <Section>
                    <SectionTitle><Refresh size={16} /> Statistics</SectionTitle>
                    {loading ? <Empty>Loading...</Empty> : (
                        <StatGrid>
                            <StatCard><StatValue>{stats.users}</StatValue><StatLabel>Users</StatLabel></StatCard>
                            <StatCard><StatValue>{stats.online}</StatValue><StatLabel>Online</StatLabel></StatCard>
                            <StatCard><StatValue>{stats.servers}</StatValue><StatLabel>Servers</StatLabel></StatCard>
                            <StatCard><StatValue>{stats.channels}</StatValue><StatLabel>Channels</StatLabel></StatCard>
                            <StatCard><StatValue>{stats.messages.toLocaleString()}</StatValue><StatLabel>Messages</StatLabel></StatCard>
                        </StatGrid>
                    )}
                </Section>

                <Section>
                    <SectionTitle><User size={16} /> Quick Access</SectionTitle>
                    <ListItem clickable onClick={() => navigateTo("users")}>
                        <User size={20} color="var(--accent)" />
                        <ItemInfo><ItemName>Manage Users</ItemName><ItemMeta>View, edit, delete all accounts</ItemMeta></ItemInfo>
                        <ChevronRight size={18} color="var(--text-secondary)" />
                    </ListItem>
                    <ListItem clickable onClick={() => navigateTo("servers")} style={{ marginTop: 4 }}>
                        <Group size={20} color="var(--accent)" />
                        <ItemInfo><ItemName>Manage Servers</ItemName><ItemMeta>View, delete all servers and channels</ItemMeta></ItemInfo>
                        <ChevronRight size={18} color="var(--text-secondary)" />
                    </ListItem>
                    <ListItem clickable onClick={() => navigateTo("messages")} style={{ marginTop: 4 }}>
                        <Message size={20} color="var(--accent)" />
                        <ItemInfo><ItemName>Manage Messages</ItemName><ItemMeta>View and delete any message</ItemMeta></ItemInfo>
                        <ChevronRight size={18} color="var(--text-secondary)" />
                    </ListItem>
                    <ListItem clickable onClick={() => navigateTo("frames")} style={{ marginTop: 4 }}>
                        <User size={20} color="var(--accent)" />
                        <ItemInfo><ItemName>Avatar Frames</ItemName><ItemMeta>Manage profile picture frames</ItemMeta></ItemInfo>
                        <ChevronRight size={18} color="var(--text-secondary)" />
                    </ListItem>
                    <ListItem clickable onClick={() => navigateTo("titles")} style={{ marginTop: 4 }}>
                        <Crown size={20} color="#FFD700" />
                        <ItemInfo><ItemName>User Titles</ItemName><ItemMeta>Assign special titles to users</ItemMeta></ItemInfo>
                        <ChevronRight size={18} color="var(--text-secondary)" />
                    </ListItem>
                    <ListItem clickable onClick={() => navigateTo("reports")} style={{ marginTop: 4 }}>
                        <Flag size={20} color="#ED4245" />
                        <ItemInfo><ItemName>Reports</ItemName><ItemMeta>View and manage user reports</ItemMeta></ItemInfo>
                        <ChevronRight size={18} color="var(--text-secondary)" />
                    </ListItem>
                </Section>
            </>
        );
    }

    function renderUsers() {
        const filtered = users.filter((u) =>
            !search || u.username?.toLowerCase().includes(search.toLowerCase()) || u.display_name?.toLowerCase().includes(search.toLowerCase())
        );
        return (
            <>
                <Section>
                    <SectionTitle><User size={16} /> All Users ({users.length})</SectionTitle>
                    <SearchBar>
                        <Search size={16} color="var(--text-secondary)" />
                        <SearchInput placeholder="Search users..." value={search} onInput={(e) => setSearch((e.target as HTMLInputElement).value)} />
                    </SearchBar>
                    <List>
                        {filtered.map((u) => (
                            <ListItem key={u.user_id} clickable onClick={() => viewUser(u.user_id)}>
                                <Avatar style={{ background: getColor(u.user_id) }}>
                                    {(u.username || "?").charAt(0).toUpperCase()}
                                </Avatar>
                                <ItemInfo>
                                    <ItemName>{u.display_name || u.username}#{u.discriminator}</ItemName>
                                    <ItemMeta>ID: {u.user_id.slice(0, 8)}...</ItemMeta>
                                </ItemInfo>
                                <ActionBtn danger onClick={(e) => { e.stopPropagation(); deleteUser(u.user_id); }}>
                                    <Trash size={14} />
                                </ActionBtn>
                            </ListItem>
                        ))}
                    </List>
                </Section>
            </>
        );
    }

    function renderUserDetail() {
        if (!selectedUser) return null;
        const u = selectedUser;
        return (
            <DetailPanel>
                <Section>
                    <DetailHeader>
                        <BackBtn onClick={() => navigateTo("users")}><ArrowBack size={18} /></BackBtn>
                        <Avatar style={{ background: getColor(u.user_id), width: 48, height: 48, fontSize: 20 }}>
                            {(u.username || "?").charAt(0).toUpperCase()}
                        </Avatar>
                        <div>
                            <ItemName style={{ fontSize: 18 }}>{u.display_name || u.username}#{u.discriminator}</ItemName>
                            <ItemMeta>{u.user_id}</ItemMeta>
                        </div>
                    </DetailHeader>
                </Section>

                <Section>
                    <SectionTitle>Profile Info</SectionTitle>
                    <DetailRow><DetailLabel>Username</DetailLabel><DetailValue>{u.username}#{u.discriminator}</DetailValue></DetailRow>
                    <DetailRow><DetailLabel>Display Name</DetailLabel><DetailValue>{u.display_name || "—"}</DetailValue></DetailRow>
                    <DetailRow><DetailLabel>User ID</DetailLabel><DetailValue style={{ fontSize: 11 }}>{u.user_id}</DetailValue></DetailRow>
                    <DetailRow><DetailLabel>Created</DetailLabel><DetailValue>{new Date(u.created_at).toLocaleString()}</DetailValue></DetailRow>
                    <DetailRow><DetailLabel>Status</DetailLabel><DetailValue>{u.status || "—"}</DetailValue></DetailRow>
                    <DetailRow><DetailLabel>Servers</DetailLabel><DetailValue>{u.serverCount}</DetailValue></DetailRow>
                    <DetailRow><DetailLabel>Recent Messages</DetailLabel><DetailValue>{u.messageCount}</DetailValue></DetailRow>
                    <DetailRow>
                        <DetailLabel>Online</DetailLabel>
                        <DetailValue>
                            <Badge color={u.presence?.online ? "#23a55a" : "#80848e"}>
                                {u.presence?.online ? "Online" : "Offline"}
                            </Badge>
                        </DetailValue>
                    </DetailRow>
                </Section>

                {u.recentMessages?.length > 0 && (
                    <Section>
                        <SectionTitle>Recent Messages</SectionTitle>
                        <List>
                            {u.recentMessages.map((m: any) => (
                                <ListItem key={m.id}>
                                    <ItemInfo>
                                        <ItemName style={{ fontSize: 13 }}>{m.content?.slice(0, 80) || "(empty)"}</ItemName>
                                        <ItemMeta>{new Date(m.created_at).toLocaleString()}</ItemMeta>
                                    </ItemInfo>
                                    <ActionBtn danger onClick={() => deleteMessage(m.id)}>
                                        <Trash size={12} />
                                    </ActionBtn>
                                </ListItem>
                            ))}
                        </List>
                    </Section>
                )}

                <Section>
                    <SectionTitle>Actions</SectionTitle>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <ActionBtn onClick={() => loginAsUser(u.user_id, u.username)}>
                            <LogIn size={14} /> Login as {u.username}
                        </ActionBtn>
                        <ActionBtn danger onClick={() => deleteUser(u.user_id)}>
                            <Trash size={14} /> Delete User
                        </ActionBtn>
                    </div>
                </Section>
            </DetailPanel>
        );
    }

    function renderServers() {
        const filtered = servers.filter((s) =>
            !search || s.name?.toLowerCase().includes(search.toLowerCase())
        );
        return (
            <Section>
                <SectionTitle><Group size={16} /> All Servers ({servers.length})</SectionTitle>
                <SearchBar>
                    <Search size={16} color="var(--text-secondary)" />
                    <SearchInput placeholder="Search servers..." value={search} onInput={(e) => setSearch((e.target as HTMLInputElement).value)} />
                </SearchBar>
                <List>
                    {filtered.map((s) => (
                        <ListItem key={s.id} clickable onClick={() => viewServer(s.id)}>
                            <Avatar style={{ background: getColor(s.id) }}>
                                {s.name?.charAt(0).toUpperCase()}
                            </Avatar>
                            <ItemInfo>
                                <ItemName>{s.name}</ItemName>
                                <ItemMeta>{s.member_count || 0} members • ID: {s.id.slice(0, 8)}...</ItemMeta>
                            </ItemInfo>
                            <ActionBtn danger onClick={(e) => { e.stopPropagation(); deleteServer(s.id); }}>
                                <Trash size={14} />
                            </ActionBtn>
                        </ListItem>
                    ))}
                </List>
            </Section>
        );
    }

    function renderServerDetail() {
        if (!selectedServer) return null;
        const s = selectedServer;
        return (
            <DetailPanel>
                <Section>
                    <DetailHeader>
                        <BackBtn onClick={() => navigateTo("servers")}><ArrowBack size={18} /></BackBtn>
                        <Avatar style={{ background: getColor(s.id), width: 48, height: 48, fontSize: 20 }}>
                            {s.name?.charAt(0).toUpperCase()}
                        </Avatar>
                        <div>
                            <ItemName style={{ fontSize: 18 }}>{s.name}</ItemName>
                            <ItemMeta>ID: {s.id}</ItemMeta>
                        </div>
                    </DetailHeader>
                </Section>

                <Section>
                    <SectionTitle>Server Info</SectionTitle>
                    <DetailRow><DetailLabel>Name</DetailLabel><DetailValue>{s.name}</DetailValue></DetailRow>
                    <DetailRow><DetailLabel>Owner ID</DetailLabel><DetailValue style={{ fontSize: 11 }}>{s.owner_id}</DetailValue></DetailRow>
                    <DetailRow><DetailLabel>Members</DetailLabel><DetailValue>{s.members.length}</DetailValue></DetailRow>
                    <DetailRow><DetailLabel>Channels</DetailLabel><DetailValue>{s.channels.length}</DetailValue></DetailRow>
                    <DetailRow><DetailLabel>Created</DetailLabel><DetailValue>{new Date(s.created_at).toLocaleString()}</DetailValue></DetailRow>
                </Section>

                <Section>
                    <SectionTitle><Hash size={16} /> Channels ({s.channels.length})</SectionTitle>
                    <List>
                        {s.channels.map((ch: any) => (
                            <ListItem key={ch.id}>
                                <Hash size={16} color="var(--text-secondary)" />
                                <ItemInfo>
                                    <ItemName>{ch.name}</ItemName>
                                    <ItemMeta>{ch.type}</ItemMeta>
                                </ItemInfo>
                                <ActionBtn danger onClick={() => deleteChannel(ch.id)}>
                                    <Trash size={12} />
                                </ActionBtn>
                            </ListItem>
                        ))}
                    </List>
                </Section>

                <Section>
                    <SectionTitle><User size={16} /> Members ({s.members.length})</SectionTitle>
                    <List>
                        {s.members.map((m: any) => (
                            <ListItem key={m.user_id} clickable onClick={() => viewUser(m.user_id)}>
                                <Avatar style={{ background: getColor(m.user_id), width: 30, height: 30, fontSize: 12 }}>
                                    {(m.username || "?").charAt(0).toUpperCase()}
                                </Avatar>
                                <ItemInfo>
                                    <ItemName style={{ fontSize: 13 }}>{m.username}#{m.discriminator}</ItemName>
                                </ItemInfo>
                                <ChevronRight size={14} color="var(--text-secondary)" />
                            </ListItem>
                        ))}
                    </List>
                </Section>

                <Section>
                    <SectionTitle>Danger Zone</SectionTitle>
                    <ActionBtn danger onClick={() => deleteServer(s.id)}>
                        <Trash size={14} /> Delete Server
                    </ActionBtn>
                </Section>
            </DetailPanel>
        );
    }

    function renderMessages() {
        const filtered = messages.filter((m) =>
            !search || m.content?.toLowerCase().includes(search.toLowerCase()) || m.profile?.username?.toLowerCase().includes(search.toLowerCase())
        );
        return (
            <Section>
                <SectionTitle><Message size={16} /> All Messages (last 100)</SectionTitle>
                <SearchBar>
                    <Search size={16} color="var(--text-secondary)" />
                    <SearchInput placeholder="Search messages..." value={search} onInput={(e) => setSearch((e.target as HTMLInputElement).value)} />
                </SearchBar>
                <List>
                    {filtered.map((m) => (
                        <ListItem key={m.id}>
                            <Avatar style={{ background: getColor(m.author_id), width: 30, height: 30, fontSize: 11 }}>
                                {(m.profile?.username || "?").charAt(0).toUpperCase()}
                            </Avatar>
                            <ItemInfo>
                                <ItemName style={{ fontSize: 13 }}>
                                    {m.profile?.username}#{m.profile?.discriminator}
                                    <span style={{ fontWeight: 400, color: "var(--text-secondary)", marginLeft: 8, fontSize: 11 }}>
                                        {new Date(m.created_at).toLocaleString()}
                                    </span>
                                </ItemName>
                                <ItemMeta>{m.content?.slice(0, 100) || "(empty)"}</ItemMeta>
                            </ItemInfo>
                            <ActionBtn danger onClick={() => deleteMessage(m.id)}>
                                <Trash size={12} />
                            </ActionBtn>
                        </ListItem>
                    ))}
                </List>
            </Section>
        );
    }

    function renderFrames() {
        return (
            <Section>
                <SectionTitle><User size={16} /> Avatar Frames</SectionTitle>
                <p style={{ color: "var(--text-secondary)", margin: "0 0 12px", fontSize: 13 }}>
                    Upload profile picture frames via imgbb. Users can select them in Settings &gt; Profile.
                </p>
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 16 }}>
                    <input
                        type="text"
                        placeholder="Çerçeve adı yazın..."
                        value={frameName}
                        onInput={(e) => setFrameName((e.target as HTMLInputElement).value)}
                        style={{ flex: 1, padding: "8px 12px", background: "var(--tertiary-background)", border: "none", borderRadius: 8, color: "var(--foreground)", fontSize: 14 }}
                    />
                    <label
                        onClick={(e) => {
                            if (!frameName.trim() || frameUploading) {
                                e.preventDefault();
                                return;
                            }
                        }}
                        style={{
                            padding: "8px 16px",
                            background: frameName.trim() && !frameUploading ? "var(--accent)" : "var(--tertiary-background)",
                            color: frameName.trim() && !frameUploading ? "#fff" : "var(--text-secondary)",
                            borderRadius: 8,
                            cursor: frameName.trim() && !frameUploading ? "pointer" : "not-allowed",
                            fontSize: 13,
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                        }}>
                        {frameUploading ? "Yükleniyor..." : "PNG Yükle"}
                        <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={addFrame} />
                    </label>
                </div>
                {frameError && (
                    <div style={{
                        padding: "8px 12px",
                        marginBottom: 12,
                        borderRadius: 8,
                        background: "rgba(231,76,60,0.15)",
                        color: "#e74c3c",
                        fontSize: 13,
                    }}>
                        {frameError}
                    </div>
                )}
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {frames.map((f) => (
                        <div key={f.id} style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 12,
                            padding: "10px 14px",
                            background: "var(--tertiary-background)",
                            borderRadius: 10,
                        }}>
                            <div style={{
                                width: 48,
                                height: 48,
                                borderRadius: "50%",
                                overflow: "hidden",
                                border: "2px solid var(--accent)",
                                flexShrink: 0,
                                background: "var(--secondary-background)",
                            }}>
                                <img src={f.image_url} alt={f.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{f.name}</div>
                                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                    <input
                                        type="range"
                                        min="0.3"
                                        max="2.0"
                                        step="0.05"
                                        value={f.scale ?? 1.0}
                                        onInput={async (e) => {
                                            const val = parseFloat((e.target as HTMLInputElement).value);
                                            setFrames((prev) => prev.map((x) => x.id === f.id ? { ...x, scale: val } : x));
                                            await supabase.from("avatar_frames").update({ scale: val }).eq("id", f.id);
                                        }}
                                        style={{ flex: 1, accentColor: "var(--accent)" }}
                                    />
                                    <span style={{ fontSize: 11, color: "var(--text-secondary)", minWidth: 32, textAlign: "right" }}>
                                        {(f.scale ?? 1.0).toFixed(2)}x
                                    </span>
                                </div>
                            </div>
                            <button
                                onClick={() => deleteFrame(f.id)}
                                style={{
                                    width: 28,
                                    height: 28,
                                    borderRadius: "50%",
                                    border: "none",
                                    background: "rgba(231,76,60,0.15)",
                                    color: "#e74c3c",
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    flexShrink: 0,
                                }}
                            >
                                <Trash size={14} />
                            </button>
                        </div>
                    ))}
                    {frames.length === 0 && (
                        <div style={{ color: "var(--text-secondary)", fontSize: 13, textAlign: "center", padding: 24 }}>
                            Henüz çerçeve yok. Yukarıdan yükleyin.
                        </div>
                    )}
                </div>
            </Section>
        );
    }

    function renderTitles() {
        return (
            <>
                <Section>
                    <SectionTitle><Crown size={16} color="#FFD700" /> Kullanıcı Unvanları</SectionTitle>
                    <p style={{ color: "var(--text-secondary)", margin: "0 0 12px", fontSize: 13 }}>
                        Kullanıcılara özel unvanlar atayın. Unvanları profilinde görünecek.
                    </p>
                    <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                        <input
                            type="text"
                            placeholder="Kullanıcı adı#0001"
                            value={titleUserSearch}
                            onInput={(e) => setTitleUserSearch((e.target as HTMLInputElement).value)}
                            onKeyDown={(e) => { if (e.key === "Enter") searchTitleUser(); }}
                            style={{ flex: 1, padding: "8px 12px", background: "var(--tertiary-background)", border: "none", borderRadius: 8, color: "var(--foreground)", fontSize: 14 }}
                        />
                        <button
                            onClick={searchTitleUser}
                            style={{
                                padding: "8px 16px",
                                background: "var(--accent)",
                                color: "#fff",
                                border: "none",
                                borderRadius: 8,
                                cursor: "pointer",
                                fontSize: 13,
                                fontWeight: 600,
                            }}
                        >
                            Ara
                        </button>
                    </div>

                    {selectedTitleUser && (
                        <>
                            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: "var(--tertiary-background)", borderRadius: 10, marginBottom: 12 }}>
                                <Avatar style={{ background: getColor(selectedTitleUser.user_id), width: 36, height: 36, fontSize: 14 }}>
                                    {(selectedTitleUser.username || "?").charAt(0).toUpperCase()}
                                </Avatar>
                                <div>
                                    <div style={{ fontWeight: 600, fontSize: 14 }}>{selectedTitleUser.username}#{selectedTitleUser.discriminator}</div>
                                    <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>Mevcut unvanlar: {userTitles.length}</div>
                                </div>
                            </div>

                            {/* Current titles */}
                            {userTitles.length > 0 && (
                                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                                    {userTitles.map((t) => (
                                        <div key={t.id} style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: 4,
                                            padding: "4px 10px",
                                            borderRadius: 20,
                                            background: t.color + "22",
                                            border: `1px solid ${t.color}44`,
                                            fontSize: 12,
                                        }}>
                                            <span>{t.emoji} {t.title}</span>
                                            <button
                                                onClick={() => removeTitle(t.id)}
                                                style={{
                                                    background: "none",
                                                    border: "none",
                                                    color: "#e74c3c",
                                                    cursor: "pointer",
                                                    fontSize: 14,
                                                    padding: 0,
                                                    lineHeight: 1,
                                                }}
                                            >
                                                ×
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Preset titles */}
                            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 }}>
                                Unvan Ekle
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 6 }}>
                                {PRESET_TITLES.map((preset) => {
                                    const alreadyHas = userTitles.some((t) => t.title === preset.title);
                                    return (
                                        <button
                                            key={preset.title}
                                            onClick={() => !alreadyHas && assignTitle(preset)}
                                            disabled={alreadyHas}
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: 6,
                                                padding: "6px 10px",
                                                borderRadius: 8,
                                                border: "none",
                                                background: alreadyHas ? "var(--tertiary-background)" : preset.color + "22",
                                                color: alreadyHas ? "var(--text-secondary)" : preset.color,
                                                cursor: alreadyHas ? "default" : "pointer",
                                                fontSize: 12,
                                                fontWeight: 600,
                                                textAlign: "left",
                                                opacity: alreadyHas ? 0.5 : 1,
                                            }}
                                        >
                                            <span>{preset.emoji}</span>
                                            <span>{preset.title}</span>
                                            {alreadyHas && <span style={{ marginLeft: "auto", fontSize: 10 }}>✓</span>}
                                        </button>
                                    );
                                })}
                            </div>
                        </>
                    )}

                    {!selectedTitleUser && (
                        <div style={{ color: "var(--text-secondary)", fontSize: 13, textAlign: "center", padding: 24 }}>
                            Yukarıya kullanıcı adı yazarak arama yapın.
                        </div>
                    )}
                </Section>

                {/* All assigned titles */}
                {titles.length > 0 && (
                    <Section>
                        <SectionTitle>Tüm Atanan Unvanlar ({titles.length})</SectionTitle>
                        <div style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 300, overflowY: "auto" }}>
                            {titles.map((t) => (
                                <div key={t.id} style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 8,
                                    padding: "6px 10px",
                                    borderRadius: 8,
                                    background: "var(--tertiary-background)",
                                    fontSize: 13,
                                }}>
                                    <span style={{ color: t.color }}>{t.emoji} {t.title}</span>
                                    <span style={{ color: "var(--text-secondary)", fontSize: 12 }}>
                                        → {t.profiles?.username}#{t.profiles?.discriminator}
                                    </span>
                                    <button
                                        onClick={() => removeTitle(t.id)}
                                        style={{
                                            marginLeft: "auto",
                                            background: "none",
                                            border: "none",
                                            color: "#e74c3c",
                                            cursor: "pointer",
                                            fontSize: 14,
                                        }}
                                    >
                                        ×
                                    </button>
                                </div>
                            ))}
                        </div>
                    </Section>
                )}
            </>
        );
    }

    function renderReports() {
        const STATUS_COLORS: Record<string, string> = {
            pending: "#F1C40F",
            reviewed: "#3498DB",
            resolved: "#23a55a",
            dismissed: "#80848e",
        };
        const CATEGORY_LABELS: Record<string, string> = {
            spam: "Spam",
            harassment: "Taciz",
            inappropriate: "Uygunsuz",
            account: "Hesap Ihlali",
            bug: "Hata",
            feature: "Ozellik Talebi",
            other: "Diger",
        };
        return (
            <Section>
                <SectionTitle><Flag size={16} /> Reports ({reports.length})</SectionTitle>
                {loading ? <Empty>Loading...</Empty> : reports.length === 0 ? (
                    <Empty>No reports yet.</Empty>
                ) : (
                    <List>
                        {reports.map((r) => (
                            <ListItem key={r.id}>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                                        <Badge color={STATUS_COLORS[r.status] || "#80848e"}>{r.status}</Badge>
                                        <Badge style={{ background: "var(--tertiary-background)", color: "var(--foreground)" }}>
                                            {CATEGORY_LABELS[r.category] || r.category}
                                        </Badge>
                                    </div>
                                    <ItemName>{r.title}</ItemName>
                                    <ItemMeta style={{ marginTop: 4, whiteSpace: "normal", lineHeight: 1.4 }}>
                                        {r.description?.slice(0, 200)}{r.description?.length > 200 ? "..." : ""}
                                    </ItemMeta>
                                    <ItemMeta style={{ marginTop: 4 }}>
                                        {r.contact && <span>Contact: {r.contact} · </span>}
                                        {new Date(r.created_at).toLocaleString()}
                                    </ItemMeta>
                                    <div style={{ display: "flex", gap: 4, marginTop: 8 }}>
                                        {["pending", "reviewed", "resolved", "dismissed"].map((s) => (
                                            <ActionBtn
                                                key={s}
                                                onClick={() => updateReportStatus(r.id, s)}
                                                style={{
                                                    background: r.status === s ? (STATUS_COLORS[s] || "#666") : "var(--tertiary-background)",
                                                    color: r.status === s ? "#fff" : "var(--text-secondary)",
                                                }}>
                                                {s}
                                            </ActionBtn>
                                        ))}
                                        <ActionBtn danger onClick={() => deleteReport(r.id)} style={{ marginLeft: "auto" }}>
                                            <Trash size={12} />
                                        </ActionBtn>
                                    </div>
                                </div>
                            </ListItem>
                        ))}
                    </List>
                )}
            </Section>
        );
    }

    return (
        <Container>
            {view !== "home" && (
                <Header>
                    <BackBtn onClick={() => navigateTo("home")}><ArrowBack size={18} /></BackBtn>
                    <Title>
                        <Crown size={20} color="#FFD700" />
                        Admin Panel
                    </Title>
                </Header>
            )}
            {view === "home" && renderHome()}
            {view === "users" && renderUsers()}
            {view === "servers" && renderServers()}
            {view === "messages" && renderMessages()}
            {view === "frames" && renderFrames()}
                {view === "titles" && renderTitles()}
                {view === "reports" && renderReports()}
                {view === "user_detail" && renderUserDetail()}
            {view === "server_detail" && renderServerDetail()}
        </Container>
    );
});

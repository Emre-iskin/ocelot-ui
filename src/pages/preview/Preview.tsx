import { observer } from "mobx-react-lite";
import { useState, useEffect } from "preact/hooks";
import { useParams, useHistory } from "react-router-dom";
import styled, { css } from "styled-components/macro";
import { Group, Compass } from "@styled-icons/boxicons-solid";
import { ArrowBack, Hash } from "@styled-icons/boxicons-regular";

import { supabase } from "../../lib/supabase";
import { decompressContent } from "../../lib/supabase/compress";
import { isTouchscreenDevice } from "../../lib/isTouchscreenDevice";
import { clientController } from "../../controllers/client/ClientController";

const Container = styled.div`
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--background);
`;

const PreviewBanner = styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 16px;
    background: var(--secondary-background);
    border-bottom: 1px solid rgba(var(--primary-header-rgb), 0.15);
    flex-shrink: 0;
`;

const BannerLeft = styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: var(--text-secondary);
`;

const BackButton = styled.button`
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    border: none;
    background: var(--tertiary-background);
    color: var(--foreground);
    cursor: pointer;
    transition: background 0.15s;

    &:hover {
        background: rgba(var(--primary-header-rgb), 0.15);
    }
`;

const JoinButton = styled.button`
    padding: 6px 16px;
    border-radius: 8px;
    border: none;
    background: var(--accent);
    color: var(--accent-foreground);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.15s;

    &:hover {
        opacity: 0.9;
    }

    &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }
`;

const Layout = styled.div`
    display: flex;
    flex: 1;
    min-height: 0;
`;

const Sidebar = styled.div`
    width: 220px;
    background: var(--secondary-background);
    display: flex;
    flex-direction: column;
    border-right: 1px solid rgba(var(--primary-header-rgb), 0.1);
    overflow-y: auto;
    flex-shrink: 0;

    ${isTouchscreenDevice
        ? css`
              display: none;
          `
        : ""}
`;

const SidebarHeader = styled.div`
    padding: 16px;
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-secondary);
`;

const ChannelItem = styled.div<{ active?: boolean }>`
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 12px;
    margin: 1px 8px;
    border-radius: 6px;
    font-size: 14px;
    cursor: default;
    color: ${(props) =>
        props.active
            ? "var(--foreground)"
            : "var(--text-secondary)"};
    background: ${(props) =>
        props.active
            ? "rgba(var(--primary-header-rgb), 0.1)"
            : "transparent"};
`;

const Main = styled.div`
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
`;

const ChannelHeader = styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 16px;
    border-bottom: 1px solid rgba(var(--primary-header-rgb), 0.1);
    font-weight: 600;
    flex-shrink: 0;
`;

const MessageList = styled.div`
    flex: 1;
    overflow-y: auto;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 4px;
`;

const MessageBubble = styled.div`
    display: flex;
    gap: 12px;
    padding: 4px 0;
`;

const Avatar = styled.div<{ color?: string }>`
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: ${(props) => props.color || "var(--tertiary-background)"};
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
    font-weight: 600;
    flex-shrink: 0;
`;

const MessageContent = styled.div`
    min-width: 0;
`;

const MessageAuthor = styled.span`
    font-weight: 600;
    font-size: 14px;
    margin-right: 8px;
`;

const MessageText = styled.span`
    font-size: 14px;
    color: var(--foreground);
    word-break: break-word;
`;

const MessageTime = styled.span`
    font-size: 11px;
    color: var(--text-secondary);
    margin-left: 8px;
`;

const EmptyState = styled.div`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding: 64px 0;
    color: var(--text-secondary);
    font-size: 14px;
`;

const COLORS = ["#5865F2", "#57F287", "#FEE75C", "#EB459E", "#ED4245", "#FF6B6B", "#4ECDC4", "#45B7D1"];

function getColor(id: string) {
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
        hash = id.charCodeAt(i) + ((hash << 5) - hash);
    }
    return COLORS[Math.abs(hash) % COLORS.length];
}

interface ServerInfo {
    id: string;
    name: string;
    description?: string;
    icon?: string;
    owner_id: string;
}

interface ChannelInfo {
    id: string;
    name: string;
    type: string;
    server_id: string;
}

interface MessageInfo {
    id: string;
    content: string;
    author_id: string;
    channel_id: string;
    created_at: string;
    author_name?: string;
}

export default observer(function Preview() {
    const { server } = useParams<{ server: string }>();
    const history = useHistory();

    const [serverData, setServerData] = useState<ServerInfo | null>(null);
    const [channels, setChannels] = useState<ChannelInfo[]>([]);
    const [activeChannel, setActiveChannel] = useState<string | null>(null);
    const [messages, setMessages] = useState<MessageInfo[]>([]);
    const [profiles, setProfiles] = useState<Record<string, any>>({});
    const [joining, setJoining] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        loadPreview();
    }, [server]);

    useEffect(() => {
        if (activeChannel) loadMessages(activeChannel);
    }, [activeChannel]);

    async function loadPreview() {
        if (!server) return;
        setLoading(true);
        setError(null);

        try {
            const { data: serverInfo, error: serverErr } = await supabase
                .from("servers")
                .select("id, name, description, icon, owner_id")
                .eq("id", server)
                .single();

            if (serverErr || !serverInfo) {
                setError("Server not found");
                setLoading(false);
                return;
            }

            setServerData(serverInfo);

            const { data: channelList } = await supabase
                .from("channels")
                .select("id, name, type, server_id")
                .eq("server_id", server)
                .order("name");

            if (channelList) {
                setChannels(channelList);
                const textChannel = channelList.find((c: ChannelInfo) => c.type === "TextChannel");
                if (textChannel) setActiveChannel(textChannel.id);
            }
        } catch (e) {
            setError("Failed to load server");
        } finally {
            setLoading(false);
        }
    }

    async function loadMessages(channelId: string) {
        setMessages([]);
        try {
            const { data: channelMembers } = await supabase
                .from("channel_members")
                .select("user_id")
                .eq("channel_id", channelId);

            if (!channelMembers || channelMembers.length === 0) {
                return;
            }

            const { data: msgData } = await supabase
                .from("messages")
                .select("id, content, author_id, channel_id, created_at")
                .eq("channel_id", channelId)
                .order("created_at", { ascending: false })
                .limit(50);

            if (!msgData || msgData.length === 0) return;

            const authorIds = [...new Set(msgData.map((m: any) => m.author_id))];

            const { data: profileData } = await supabase
                .from("profiles")
                .select("user_id, username, discriminator, avatar")
                .in("user_id", authorIds);

            const profileMap: Record<string, any> = {};
            if (profileData) {
                for (const p of profileData) {
                    profileMap[p.user_id] = p;
                }
            }

            setProfiles(profileMap);

            const decoded = msgData.reverse().map((m: any) => {
                const content = decompressContent(m.content);
                return { ...m, content };
            });

            setMessages(decoded);
        } catch (e) {
            console.error("[Preview] loadMessages error:", e);
        }
    }

    async function handleJoin() {
        setJoining(true);
        try {
            const client = clientController.getAvailableClient();
            if (!client?.currentUser) {
                history.push("/");
                return;
            }
            await client.joinServer(server!);
            history.push(`/server/${server}`);
        } catch (e) {
            console.error("[Preview] join failed:", e);
        } finally {
            setJoining(false);
        }
    }

    if (loading) {
        return (
            <Container>
                <PreviewBanner>
                    <BannerLeft>
                        <BackButton onClick={() => history.push("/discover")}>
                            <ArrowBack size={18} />
                        </BackButton>
                        Loading preview...
                    </BannerLeft>
                </PreviewBanner>
                <EmptyState>
                    <Compass size={48} className="spin" />
                    Loading server preview...
                </EmptyState>
            </Container>
        );
    }

    if (error || !serverData) {
        return (
            <Container>
                <PreviewBanner>
                    <BannerLeft>
                        <BackButton onClick={() => history.push("/discover")}>
                            <ArrowBack size={18} />
                        </BackButton>
                        Server not found
                    </BannerLeft>
                </PreviewBanner>
                <EmptyState>
                    <Compass size={64} style={{ opacity: 0.3 }} />
                    <h3 style={{ margin: 0 }}>{error || "Server not found"}</h3>
                    <JoinButton onClick={() => history.push("/discover")}>
                        Back to Discover
                    </JoinButton>
                </EmptyState>
            </Container>
        );
    }

    return (
        <Container>
            <PreviewBanner>
                <BannerLeft>
                    <BackButton onClick={() => history.push("/discover")}>
                        <ArrowBack size={18} />
                    </BackButton>
                    <span>You're previewing <b>{serverData.name}</b></span>
                </BannerLeft>
                <JoinButton onClick={handleJoin} disabled={joining}>
                    {joining ? "Joining..." : "Join Server"}
                </JoinButton>
            </PreviewBanner>
            <Layout>
                <Sidebar>
                    <SidebarHeader>Channels</SidebarHeader>
                    {channels.map((ch) => (
                        <ChannelItem
                            key={ch.id}
                            active={ch.id === activeChannel}
                            onClick={() => setActiveChannel(ch.id)}
                        >
                            <Hash size={16} />
                            {ch.name}
                        </ChannelItem>
                    ))}
                </Sidebar>
                <Main>
                    <ChannelHeader>
                        <Hash size={20} />
                        {channels.find((c) => c.id === activeChannel)?.name || "Select a channel"}
                    </ChannelHeader>
                    <MessageList>
                        {messages.length === 0 ? (
                            <EmptyState>
                                <Hash size={48} style={{ opacity: 0.3 }} />
                                No messages to preview
                            </EmptyState>
                        ) : (
                            messages.map((msg) => {
                                const profile = profiles[msg.author_id];
                                const name = profile?.username || "Unknown";
                                const disc = profile?.discriminator || "0000";
                                return (
                                    <MessageBubble key={msg.id}>
                                        <Avatar color={getColor(msg.author_id)}>
                                            {name.charAt(0).toUpperCase()}
                                        </Avatar>
                                        <MessageContent>
                                            <span>
                                                <MessageAuthor>{name}#{disc}</MessageAuthor>
                                                <MessageTime>
                                                    {new Date(msg.created_at).toLocaleTimeString()}
                                                </MessageTime>
                                            </span>
                                            <div>
                                                <MessageText>{msg.content}</MessageText>
                                            </div>
                                        </MessageContent>
                                    </MessageBubble>
                                );
                            })
                        )}
                    </MessageList>
                </Main>
            </Layout>
        </Container>
    );
});

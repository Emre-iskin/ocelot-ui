import { Compass, Search, Group, Heart, Palette } from "@styled-icons/boxicons-solid";
import { Globe, Hash, TrendingUp, Refresh, Link } from "@styled-icons/boxicons-regular";
import { observer } from "mobx-react-lite";
import { useHistory } from "react-router-dom";
import { useState, useEffect } from "preact/hooks";
import styled, { css } from "styled-components/macro";

import { Header } from "@revoltchat/ui";

import { isTouchscreenDevice } from "../../lib/isTouchscreenDevice";
import { useClient } from "../../controllers/client/ClientController";
import { modalController } from "../../controllers/modals/ModalController";

const Container = styled.div`
    flex-grow: 1;
    display: flex;
    flex-direction: column;

    ${() =>
        isTouchscreenDevice
            ? css`
                  top: 0;
                  left: 0;
                  width: 100%;
                  height: 100%;
                  position: fixed;
                  overflow-y: auto;
                  -webkit-overflow-scrolling: touch;
                  padding-bottom: calc(var(--bottom-navigation-height) + var(--safe-area-bottom));
                  background: var(--background);
              `
            : css`
                  background: var(--background);
              `}
`;

const Content = styled.div`
    padding: 24px;
    max-width: 960px;
    margin: 0 auto;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 24px;

    @media (max-width: 768px) {
        padding: 16px;
        gap: 16px;
    }
`;

const PageTitle = styled.h1`
    font-size: 1.8em;
    font-weight: 700;
    margin: 0;
    display: flex;
    align-items: center;
    gap: 12px;

    @media (max-width: 768px) {
        font-size: 1.4em;
    }
`;

const SearchBar = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;
    background: var(--secondary-background);
    border-radius: 12px;
    padding: 12px 16px;
    border: 1px solid rgba(var(--primary-header-rgb), 0.1);
    transition: border-color 0.2s;

    &:focus-within {
        border-color: var(--accent);
    }

    input {
        background: none;
        border: none;
        outline: none;
        color: var(--foreground);
        font-size: 15px;
        flex: 1;

        &::placeholder {
            color: var(--text-secondary);
        }
    }
`;

const Categories = styled.div`
    display: flex;
    gap: 8px;
    flex-wrap: wrap;

    @media (max-width: 768px) {
        gap: 8px;
        overflow-x: auto;
        flex-wrap: nowrap;
        padding-bottom: 4px;
        -webkit-overflow-scrolling: touch;
    }
`;

const CategoryChip = styled.button<{ active?: boolean }>`
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 16px;
    border-radius: 20px;
    border: none;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.15s;
    white-space: nowrap;
    min-height: 40px;

    @media (max-width: 768px) {
        padding: 8px 14px;
        font-size: 13px;
    }

    ${(props) =>
        props.active
            ? css`
                  background: var(--accent);
                  color: var(--accent-foreground);
              `
            : css`
                  background: var(--secondary-background);
                  color: var(--text-secondary);
                  &:hover {
                      background: var(--tertiary-background);
                  }
              `}
`;

const ServerGrid = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 16px;

    @media (max-width: 768px) {
        grid-template-columns: 1fr;
        gap: 12px;
    }
`;

const ServerCard = styled.div`
    background: var(--secondary-background);
    border-radius: 12px;
    overflow: hidden;
    cursor: pointer;
    transition: transform 0.15s, box-shadow 0.15s;
    border: 1px solid rgba(var(--primary-header-rgb), 0.05);

    &:active {
        transform: scale(0.98);
    }

    @media (min-width: 769px) {
        &:hover {
            transform: translateY(-2px);
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
        }
    }
`;

const ServerBanner = styled.div<{ color?: string }>`
    height: 80px;
    background: ${(props) => props.color || "var(--accent)"};
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;

    @media (max-width: 768px) {
        height: 72px;
    }

    &::after {
        content: "";
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 30px;
        background: linear-gradient(transparent, var(--secondary-background));
    }
`;

const ServerIcon = styled.div<{ url?: string }>`
    width: 56px;
    height: 56px;
    border-radius: 16px;
    background: ${(props) =>
        props.url ? `url(${props.url}) center/cover` : "var(--tertiary-background)"};
    border: 3px solid var(--secondary-background);
    margin-top: 20px;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 24px;
    font-weight: 700;
    color: var(--text-secondary);

    @media (max-width: 600px) {
        width: 48px;
        height: 48px;
        border-radius: 14px;
        margin-top: 16px;
        font-size: 20px;
    }
`;

const ServerInfo = styled.div`
    padding: 12px 16px;
`;

const ServerName = styled.h3`
    margin: 0 0 4px;
    font-size: 15px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
`;

const ServerDescription = styled.p`
    margin: 0 0 8px;
    font-size: 13px;
    color: var(--text-secondary);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
`;

const ServerMeta = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 12px;
    color: var(--text-secondary);
    opacity: 0.7;
`;

const ServerMetaItem = styled.span`
    display: flex;
    align-items: center;
    gap: 4px;
`;

const EmptyState = styled.div`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    padding: 64px 0;
    color: var(--text-secondary);
`;

const COLORS = ["#5865F2", "#57F287", "#FEE75C", "#EB459E", "#ED4245", "#FF6B6B", "#4ECDC4", "#45B7D1"];

const InviteSection = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;
    background: var(--secondary-background);
    border-radius: 12px;
    padding: 12px 16px;
    border: 1px solid rgba(var(--primary-header-rgb), 0.1);

    @media (max-width: 600px) {
        flex-wrap: wrap;
        padding: 10px 12px;
    }

    input {
        background: none;
        border: none;
        outline: none;
        color: var(--foreground);
        font-size: 15px;
        flex: 1;
        min-width: 0;

        @media (max-width: 600px) {
            font-size: 16px;
            width: 100%;
        }

        &::placeholder {
            color: var(--text-secondary);
        }
    }
`;

const JoinButton = styled.button`
    padding: 8px 16px;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    background: var(--accent);
    color: white;
    white-space: nowrap;
    transition: opacity 0.15s;

    @media (max-width: 600px) {
        width: 100%;
        padding: 12px;
        font-size: 15px;
    }

    &:hover {
        opacity: 0.85;
    }

    &:disabled {
        opacity: 0.4;
        cursor: not-allowed;
    }
`;

const ThemesButton = styled.button`
    padding: 10px 20px;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    background: var(--secondary-background);
    color: var(--foreground);
    display: flex;
    align-items: center;
    gap: 8px;
    transition: all 0.15s;
    border: 1px solid rgba(var(--primary-header-rgb), 0.1);

    &:hover {
        background: var(--tertiary-background);
        border-color: var(--accent);
    }
`;

const SectionLabel = styled.div`
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--text-secondary);
`;

function getColor(id: string) {
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
        hash = id.charCodeAt(i) + ((hash << 5) - hash);
    }
    return COLORS[Math.abs(hash) % COLORS.length];
}

const CATEGORIES = [
    { id: "all", label: "All", icon: Globe },
    { id: "gaming", label: "Gaming", icon: Hash },
    { id: "social", label: "Social", icon: Group },
    { id: "tech", label: "Tech", icon: TrendingUp },
    { id: "creative", label: "Creative", icon: Heart },
];

export default observer(function Discover() {
    const client = useClient();
    const history = useHistory();
    const [search, setSearch] = useState("");
    const [activeCategory, setActiveCategory] = useState("all");
    const [servers, setServers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [page, setPage] = useState(0);
    const PAGE_SIZE = 20;
    const [inviteCode, setInviteCode] = useState("");

    useEffect(() => {
        loadServers(true);
    }, []);

    async function loadServers(reset = false) {
        if (reset) {
            setLoading(true);
            setPage(0);
        } else {
            setLoadingMore(true);
        }
        try {
            const { supabase } = await import("../../lib/supabase");
            const currentPage = reset ? 0 : page;
            const from = currentPage * PAGE_SIZE;
            const to = from + PAGE_SIZE - 1;

            const { data, error } = await supabase
                .from("servers")
                .select("*")
                .order("name")
                .range(from, to);

            if (!error && data) {
                if (reset) {
                    setServers(data);
                    setPage(1);
                } else {
                    setServers((prev) => [...prev, ...data]);
                    setPage(currentPage + 1);
                }
                setHasMore(data.length === PAGE_SIZE);
            }
        } catch (e) {
            console.error("[Discover] Failed to load servers:", e);
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }

    const filtered = servers.filter((s) => {
        const matchesSearch = !search ||
            s.name?.toLowerCase().includes(search.toLowerCase()) ||
            s.description?.toLowerCase().includes(search.toLowerCase());
        return matchesSearch;
    });

    const userServers = new Set(client.servers.keys());

    return (
        <Container>
            {isTouchscreenDevice && (
                <div style={{ flexShrink: 0, position: "sticky", top: 0, zIndex: 10 }}>
                    <Header palette="primary" withTransparency>
                        <Compass size={27} />
                        Discover
                    </Header>
                </div>
            )}
            <Content>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <PageTitle>
                        <Compass size={32} />
                        Discover
                    </PageTitle>
                    <ThemesButton onClick={() => alert("Yakında gelecek!")}>
                        <Palette size={18} />
                        Themes
                    </ThemesButton>
                </div>

                <SearchBar>
                    <Search size={20} color="var(--text-secondary)" />
                    <input
                        type="text"
                        placeholder="Search servers..."
                        value={search}
                        onInput={(e) => setSearch((e.target as HTMLInputElement).value)}
                    />
                    <Refresh
                        size={18}
                        color="var(--text-secondary)"
                        style={{ cursor: "pointer" }}
                        onClick={loadServers}
                    />
                </SearchBar>

                <SectionLabel>Davet Kodu ile Katıl</SectionLabel>
                <InviteSection>
                    <Link size={20} color="var(--text-secondary)" />
                    <input
                        type="text"
                        placeholder="Davet kodunu buraya yapıştır..."
                        value={inviteCode}
                        onInput={(e) => setInviteCode((e.target as HTMLInputElement).value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && inviteCode.trim()) {
                                history.push(`/invite/${inviteCode.trim()}`);
                                setInviteCode("");
                            }
                        }}
                    />
                    <JoinButton
                        disabled={!inviteCode.trim()}
                        onClick={() => {
                            if (inviteCode.trim()) {
                                history.push(`/invite/${inviteCode.trim()}`);
                                setInviteCode("");
                            }
                        }}>
                        Katıl
                    </JoinButton>
                </InviteSection>

                <Categories>
                    {CATEGORIES.map((cat) => (
                        <CategoryChip
                            key={cat.id}
                            active={activeCategory === cat.id}
                            onClick={() => setActiveCategory(cat.id)}
                        >
                            <cat.icon size={16} />
                            {cat.label}
                        </CategoryChip>
                    ))}
                </Categories>

                {loading ? (
                    <EmptyState>
                        <Refresh size={48} className="spin" />
                        Loading servers...
                    </EmptyState>
                ) : filtered.length === 0 ? (
                    <EmptyState>
                        <Compass size={64} style={{ opacity: 0.3 }} />
                        <h3 style={{ margin: 0 }}>No servers found</h3>
                        <p style={{ margin: 0, fontSize: 14 }}>
                            {search ? `No results for "${search}"` : "No public servers available yet."}
                        </p>
                    </EmptyState>
                ) : (
                    <ServerGrid>
                        {filtered.map((server) => (
                            <ServerCard
                                key={server.id}
                                onClick={() => {
                                    modalController.push({
                                        type: "server_preview",
                                        serverData: server,
                                    });
                                }}
                            >
                                <ServerBanner color={server.banner ? undefined : getColor(server.id)} style={server.banner ? { background: `url(${server.banner.startsWith("http") ? server.banner : `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/banners/${server.banner}`}) center/cover`, backgroundColor: getColor(server.id) } : undefined}>
                                    <ServerIcon url={server.icon ? (server.icon.startsWith("http") ? server.icon : `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/icons/${server.icon}`) : `${window.location.origin}/assets_default/logo.jpg`}>
                                        {!server.icon ? "" : ""}
                                    </ServerIcon>
                                </ServerBanner>
                                <ServerInfo>
                                    <ServerName>{server.name}</ServerName>
                                    <ServerDescription>
                                        {server.description || "No description"}
                                    </ServerDescription>
                                    <ServerMeta>
                                        <ServerMetaItem>
                                            <Group size={14} />
                                            {(server.member_count || 0).toLocaleString()} Members
                                        </ServerMetaItem>
                                        <ServerMetaItem>
                                            <Hash size={14} />
                                            Ocelot
                                        </ServerMetaItem>
                                    </ServerMeta>
                                </ServerInfo>
                            </ServerCard>
                        ))}
                    </ServerGrid>
                )}
                {!loading && hasMore && filtered.length > 0 && (
                    <div style={{ display: "flex", justifyContent: "center", padding: "16px 0" }}>
                        <button
                            onClick={() => loadServers(false)}
                            disabled={loadingMore}
                            style={{
                                padding: "10px 24px",
                                border: "none",
                                borderRadius: "var(--borderRadius-md)",
                                background: "var(--md-sys-color-surface-container-high)",
                                color: "var(--foreground)",
                                fontSize: 14,
                                fontWeight: 600,
                                cursor: loadingMore ? "not-allowed" : "pointer",
                                opacity: loadingMore ? 0.6 : 1,
                            }}>
                            {loadingMore ? "Yükleniyor..." : "Daha Fazla Yükle"}
                        </button>
                    </div>
                )}
            </Content>
        </Container>
    );
});

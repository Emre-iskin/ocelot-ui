import { Compass, LogOut } from "@styled-icons/boxicons-solid";
import { Search, Plus } from "@styled-icons/boxicons-regular";
import { observer } from "mobx-react-lite";
import { useHistory } from "react-router-dom";
import styled from "styled-components/macro";
import { Text } from "preact-i18n";

import { useState } from "preact/hooks";

import { useClient, clientController } from "../../controllers/client/ClientController";
import { useTranslation } from "../../lib/i18n";
import { useApplicationState } from "../../mobx/State";
import { modalController } from "../../controllers/modals/ModalController";

const Container = styled.div`
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--md-sys-color-surface);
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
`;

const Header = styled.div`
    padding: 8px 12px 6px;
    padding-top: calc(8px + var(--safe-area-top));
    font-size: 22px;
    font-weight: 800;
    color: var(--foreground);
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
`;

const HeaderActions = styled.div`
    display: flex;
    gap: 4px;
`;

const IconBtn = styled.button`
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: none;
    background: var(--md-sys-color-surface-container-high);
    color: var(--md-sys-color-on-surface-variant);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: transform 0.1s ease;

    &:active {
        transform: scale(0.9);
    }
`;

const SearchBar = styled.div`
    margin: 2px 12px 6px;
    display: flex;
    align-items: center;
    gap: 8px;
    background: var(--md-sys-color-surface-container-high);
    border-radius: var(--borderRadius-sm);
    padding: 0 12px;
    height: 36px;
    flex-shrink: 0;

    svg {
        color: var(--md-sys-color-on-surface-variant);
        flex-shrink: 0;
    }

    input {
        border: none;
        outline: none;
        background: transparent;
        flex: 1;
        font-size: 13px;
        display: block;
        color: var(--foreground);
        -webkit-appearance: none;
        caret-color: var(--md-sys-color-primary);
        &::placeholder {
            color: var(--md-sys-color-on-surface-variant);
        }
    }
`;

const QuickActions = styled.div`
    display: flex;
    gap: 6px;
    padding: 0 12px 8px;
    flex-shrink: 0;
`;

const QuickBtn = styled.button`
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    padding: 8px 6px;
    border: none;
    border-radius: var(--borderRadius-sm);
    background: var(--md-sys-color-surface-container-high);
    color: var(--foreground);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: transform 0.1s ease, background 0.15s ease;
    min-height: 34px;

    svg {
        width: 16px;
        height: 16px;
    }

    &:active {
        transform: scale(0.96);
        background: var(--md-sys-color-secondary-container);
    }
`;

const ServerGrid = styled.div`
    display: flex;
    flex-direction: column;
    padding: 0 6px;
`;

const ServerCard = styled.button<{ $active?: boolean }>`
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 10px;
    border: none;
    background: ${(p) => (p.$active ? "var(--md-sys-color-secondary-container)" : "transparent")};
    border-radius: var(--borderRadius-sm);
    cursor: pointer;
    transition: background 0.12s ease;
    min-height: 46px;

    &:active {
        background: var(--md-sys-color-secondary-container);
    }
`;

const ServerIcon = styled.div<{ $hasUnread?: boolean }>`
    width: 40px;
    height: 40px;
    border-radius: ${(p) => (p.$hasUnread ? "var(--borderRadius-sm)" : "var(--borderRadius-md)")};
    background: var(--md-sys-color-primary);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    font-size: 16px;
    font-weight: 700;
    color: var(--md-sys-color-on-surface);
    overflow: hidden;
    position: relative;
    transition: border-radius 0.2s ease;

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }
`;

const UnreadDot = styled.div`
    position: absolute;
    left: -4px;
    top: 50%;
    transform: translateY(-50%);
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--md-sys-color-on-surface);
`;

const ServerInfo = styled.div`
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
`;

const ServerName = styled.div<{ $hasUnread?: boolean }>`
    font-size: 15px;
    font-weight: ${(p) => (p.$hasUnread ? "700" : "600")};
    color: ${(p) => (p.$hasUnread ? "var(--foreground)" : "var(--md-sys-color-on-surface-variant)")};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
`;

const ServerMeta = styled.div`
    font-size: 12px;
    color: var(--md-sys-color-on-surface-variant);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
`;

const ServerBadge = styled.div`
    min-width: 20px;
    height: 20px;
    border-radius: 10px;
    background: var(--error);
    color: white;
    font-size: 11px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 6px;
    flex-shrink: 0;
`;

const Section = styled.div`
    padding: 4px 0;
`;

const SectionTitle = styled.div`
    padding: 12px 16px 6px;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    color: var(--md-sys-color-on-surface-variant);
`;

const Empty = styled.div`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 60px 24px;
    color: var(--md-sys-color-on-surface-variant);
    text-align: center;
    gap: 12px;
`;

const EmptyIcon = styled.div`
    width: 64px;
    height: 64px;
    border-radius: 50%;
    background: var(--md-sys-color-surface-container-high);
    display: flex;
    align-items: center;
    justify-content: center;

    svg {
        width: 28px;
        height: 28px;
        color: var(--md-sys-color-on-surface-variant);
    }
`;

const LogoutButton = styled.button`
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin: 16px;
    padding: 10px;
    border: none;
    border-radius: var(--borderRadius-md);
    background: transparent;
    color: var(--error);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    min-height: 40px;
    border: 1px solid rgba(255, 0, 0, 0.15);

    &:active {
        background: rgba(255, 0, 0, 0.08);
    }
`;

export default observer(() => {
    const client = useClient();
    const state = useApplicationState();
    const history = useHistory();
    const t = useTranslation();
    const [search, setSearch] = useState("");
    const [inviteCode, setInviteCode] = useState("");

    const servers = [...client.servers.values()].filter((s) =>
        s.name?.toLowerCase().includes(search.toLowerCase()),
    );

    const joinInvite = () => {
        const code = inviteCode.trim();
        if (!code) return;
        history.push(`/invite/${code}`);
        setInviteCode("");
    };

    const getServerUnread = (server: any) => {
        let count = 0;
        try {
            const channelIds = server.channel_ids || [];
            for (const chId of channelIds) {
                const ch = client.channels.get(chId);
                if (ch && ch.isUnread?.(state.notifications)) {
                    count++;
                }
            }
        } catch {}
        return count;
    };

    return (
        <Container>
            <Header>
                <Text id="app.mobile.servers.title" />
                <HeaderActions>
                    <IconBtn onClick={() => history.push("/guide")}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10"/>
                            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                            <line x1="12" y1="17" x2="12.01" y2="17"/>
                        </svg>
                    </IconBtn>
                </HeaderActions>
            </Header>

            <SearchBar>
                <Search size={16} />
                <input
                    type="text"
                    placeholder={t("app.mobile.servers.search") || "Sunucu ara..."}
                    value={search}
                    onInput={(e: any) => setSearch(e.target.value)}
                />
            </SearchBar>

            <QuickActions>
                <QuickBtn onClick={() => modalController.push({ type: "create_server" })}>
                    <Plus size={18} />
                    Oluştur
                </QuickBtn>
                <QuickBtn onClick={() => history.push("/discover")}>
                    <Compass size={18} />
                    Keşfet
                </QuickBtn>
            </QuickActions>

            <Section>
                <SectionTitle>
                    SUNUCULARIM — {servers.length}
                </SectionTitle>
                {servers.length === 0 ? (
                    <Empty>
                        <EmptyIcon>
                            <Compass size={28} />
                        </EmptyIcon>
                        <div style={{ fontSize: 15, fontWeight: 600, color: "var(--foreground)" }}>
                            {search ? "Sonuç bulunamadı" : "Henüz sunucun yok"}
                        </div>
                        <div style={{ fontSize: 13 }}>
                            {search ? "Farklı bir terim dene" : "Bir sunucuya katıl veya yeni oluştur"}
                        </div>
                    </Empty>
                ) : (
                    <>
                        {/* Join via invite code */}
                        <div style={{ display: "flex", gap: 8, padding: "0 12px 8px" }}>
                            <div style={{
                                flex: 1,
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                background: "var(--md-sys-color-surface-container-high)",
                                borderRadius: "var(--borderRadius-md)",
                                padding: "0 12px",
                                height: 36,
                            }}>
                                <input
                                    type="text"
                                    placeholder="Davet kodu gir..."
                                    value={inviteCode}
                                    onInput={(e: any) => setInviteCode(e.target.value)}
                                    onKeyDown={(e: any) => e.key === "Enter" && joinInvite()}
                                    style={{
                                        border: "none",
                                        outline: "none",
                                        background: "transparent",
                                        flex: 1,
                                        fontSize: 13,
                                        color: "var(--foreground)",
                                        WebkitAppearance: "none",
                                    }}
                                />
                            </div>
                            <button
                                onClick={joinInvite}
                                style={{
                                    border: "none",
                                    borderRadius: "var(--borderRadius-md)",
                                    background: "var(--md-sys-color-primary)",
                                    color: "var(--md-sys-color-on-surface)",
                                    fontSize: 13,
                                    fontWeight: 600,
                                    padding: "0 14px",
                                    cursor: "pointer",
                                }}>
                                Katıl
                            </button>
                        </div>

                        {servers.map((server) => {
                            const iconUrl = (server as any).generateIconURL?.();
                            const unread = getServerUnread(server);
                            return (
                                <ServerCard
                                    key={server._id}
                                    onClick={() => history.push(`/server/${server._id}`)}>
                                    <ServerIcon $hasUnread={unread > 0}>
                                        {iconUrl ? (
                                            <img src={iconUrl} alt={server.name} />
                                        ) : (
                                            server.name?.charAt(0)?.toUpperCase() || "?"
                                        )}
                                        {unread > 0 && <UnreadDot />}
                                    </ServerIcon>
                                    <ServerInfo>
                                        <ServerName $hasUnread={unread > 0}>{server.name}</ServerName>
                                        <ServerMeta>{server.member_count ?? "?"} üye</ServerMeta>
                                    </ServerInfo>
                                </ServerCard>
                            );
                        })}
                    </>
                )}
            </Section>

            <LogoutButton onClick={() => clientController.logoutCurrent()}>
                <LogOut size={16} />
                Çıkış Yap
            </LogoutButton>
        </Container>
    );
});

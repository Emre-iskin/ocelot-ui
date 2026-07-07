import { UserDetail } from "@styled-icons/boxicons-solid";
import { X, Check, Search } from "@styled-icons/boxicons-regular";
import { observer } from "mobx-react-lite";
import { useHistory } from "react-router-dom";
import styled from "styled-components/macro";
import { Text } from "preact-i18n";

import { useState, useEffect } from "preact/hooks";

import { useApplicationState } from "../../mobx/State";
import { useClient } from "../../controllers/client/ClientController";
import { useTranslation } from "../../lib/i18n";
import UserIcon from "../../components/common/user/UserIcon";
import { modalController } from "../../controllers/modals/ModalController";
import { supabase } from "../../lib/supabase";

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

const FilterBar = styled.div`
    display: flex;
    gap: 4px;
    padding: 2px 12px 6px;
    flex-shrink: 0;
`;

const FilterTab = styled.button<{ $active: boolean }>`
    padding: 4px 10px;
    border: none;
    border-radius: 12px;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
    background: ${(p) => (p.$active ? "var(--md-sys-color-primary)" : "var(--md-sys-color-surface-container-high)")};
    color: ${(p) => (p.$active ? "var(--md-sys-color-on-primary)" : "var(--md-sys-color-on-surface)")};

    &:active {
        opacity: 0.8;
    }
`;

const FriendRequestBanner = styled.div`
    margin: 0 12px 8px;
    padding: 10px 12px;
    border-radius: var(--borderRadius-md);
    background: var(--md-sys-color-secondary-container);
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
    cursor: pointer;

    &:active {
        opacity: 0.85;
    }
`;

const FriendRequestInfo = styled.div`
    flex: 1;
    min-width: 0;
`;

const FriendRequestTitle = styled.div`
    font-size: 13px;
    font-weight: 600;
    color: var(--md-sys-color-on-secondary-container);
`;

const FriendRequestCount = styled.div`
    font-size: 11px;
    color: var(--md-sys-color-on-secondary-container);
    opacity: 0.8;
`;

const FriendRequestActions = styled.div`
    display: flex;
    gap: 6px;
    margin-left: auto;
`;

const AcceptBtn = styled.button`
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: none;
    background: var(--md-sys-color-primary);
    color: var(--md-sys-color-on-primary);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: transform 0.1s ease;

    &:active {
        transform: scale(0.9);
    }
`;

const DeclineBtn = styled.button`
    width: 32px;
    height: 32px;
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

const ChannelItem = styled.button<{ $active?: boolean; $unread?: boolean }>`
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    border: none;
    background: ${(p) => (p.$active ? "var(--md-sys-color-secondary-container)" : "transparent")};
    border-radius: var(--borderRadius-sm);
    cursor: pointer;
    transition: background 0.12s ease;
    min-height: 48px;

    &:active {
        background: var(--md-sys-color-secondary-container);
    }
`;

const AvatarWrap = styled.div`
    position: relative;
    flex-shrink: 0;
`;

const OnlineDot = styled.div`
    position: absolute;
    bottom: 0px;
    right: 0px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #23a55a;
    border: 3px solid var(--md-sys-color-surface);
`;

const ChannelInfo = styled.div`
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
`;

const ChannelNameRow = styled.div`
    display: flex;
    align-items: center;
    gap: 4px;
`;

const ChannelName = styled.div<{ $unread?: boolean }>`
    font-size: 15px;
    font-weight: ${(p) => (p.$unread ? "700" : "500")};
    color: ${(p) => (p.$unread ? "var(--foreground)" : "var(--md-sys-color-on-surface-variant)")};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
`;

const ChannelTimestamp = styled.div<{ $unread?: boolean }>`
    font-size: 11px;
    color: ${(p) => (p.$unread ? "var(--foreground)" : "var(--md-sys-color-on-surface-variant)")};
    opacity: ${(p) => (p.$unread ? 1 : 0.6)};
    flex-shrink: 0;
    margin-left: auto;
`;

const ChannelType = styled.span`
    font-size: 10px;
    padding: 1px 5px;
    border-radius: 3px;
    background: var(--md-sys-color-surface-container-highest);
    color: var(--md-sys-color-on-surface-variant);
    font-weight: 600;
    flex-shrink: 0;
`;

const LastMessage = styled.div<{ $unread?: boolean }>`
    font-size: 13px;
    color: ${(p) => (p.$unread ? "var(--md-sys-color-on-surface-variant)" : "var(--md-sys-color-on-surface-variant)")};
    opacity: ${(p) => (p.$unread ? 1 : 0.6)};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 400;
`;

const UnreadBadge = styled.div`
    min-width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--foreground);
    flex-shrink: 0;
`;

const MentionBadge = styled.div`
    min-width: 18px;
    height: 18px;
    border-radius: 9px;
    background: var(--error);
    color: white;
    font-size: 10px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 5px;
    flex-shrink: 0;
`;

const SectionTitle = styled.div`
    padding: 12px 16px 4px;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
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
    gap: 10px;
`;

const EmptyIcon = styled.div`
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: var(--md-sys-color-surface-container-high);
    display: flex;
    align-items: center;
    justify-content: center;

    svg {
        width: 24px;
        height: 24px;
        color: var(--md-sys-color-on-surface-variant);
    }
`;

type Filter = "all" | "dm" | "group";

function formatTimestamp(dateStr?: string): string {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
        return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    } else if (diffDays === 1) {
        return "Dün";
    } else if (diffDays < 7) {
        return d.toLocaleDateString("tr-TR", { weekday: "short" });
    } else {
        return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" });
    }
}

export default observer(() => {
    const client = useClient();
    const state = useApplicationState();
    const history = useHistory();
    const t = useTranslation();
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState<Filter>("all");
    const [lastMessages, setLastMessages] = useState<Record<string, string>>({});

    const users = [...client.users.values()];
    const incoming = users.filter((u) => u.relationship === "Incoming");

    const channels = [...client.channels.values()]
        .filter(
            (x) =>
                (x.channel_type === "DirectMessage" && x.active) ||
                x.channel_type === "Group",
        )
        .filter((ch) => {
            if (filter === "dm") return ch.channel_type === "DirectMessage";
            if (filter === "group") return ch.channel_type === "Group";
            return true;
        })
        .filter((ch) => {
            if (!search) return true;
            const q = search.toLowerCase();
            if (ch.channel_type === "DirectMessage") {
                const user = ch.recipient;
                if (!user) return false;
                return (
                    user.username?.toLowerCase().includes(q) ||
                    user.displayName?.toLowerCase().includes(q) ||
                    (user.username && `${user.username}#${user.discriminator}`.toLowerCase().includes(q))
                );
            }
            return ch.name?.toLowerCase().includes(q);
        })
        .sort((a, b) =>
            (b.last_message_id_or_past || "").localeCompare(
                a.last_message_id_or_past || "",
            ),
        );

    // Fetch last messages for display
    useEffect(() => {
        async function fetchLastMessages() {
            const result: Record<string, string> = {};
            for (const ch of channels.slice(0, 20)) {
                if (ch.last_message_id) {
                    try {
                        const { data } = await supabase
                            .from("messages")
                            .select("content")
                            .eq("id", ch.last_message_id)
                            .single();
                        if (data?.content) {
                            result[ch._id] = data.content.slice(0, 50);
                        }
                    } catch {}
                }
            }
            setLastMessages(result);
        }
        fetchLastMessages();
    }, [channels.length]);

    const getChannelName = (ch: any) => {
        if (ch.channel_type === "DirectMessage") return ch.recipient?.username || "User";
        return ch.name || "Group";
    };

    const getChannelAvatar = (ch: any) => {
        if (ch.channel_type === "DirectMessage" && ch.recipient) {
            return <UserIcon target={ch.recipient} size={44} status />;
        }
        return (
            <div
                style={{
                    width: 44,
                    height: 44,
                    borderRadius: "var(--borderRadius-md)",
                    background: "var(--md-sys-color-tertiary-container)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 16,
                    fontWeight: 700,
                    color: "var(--md-sys-color-on-tertiary-container)",
                }}>
                {ch.name?.charAt(0)?.toUpperCase() || "#"}
            </div>
        );
    };

    return (
        <Container>
            <Header>
                <Text id="app.mobile.messages.title" />
            </Header>

            <SearchBar>
                <Search size={16} />
                <input
                    type="text"
                    placeholder={t("app.mobile.messages.search") || "Mesaj ara..."}
                    value={search}
                    onInput={(e: any) => setSearch(e.target.value)}
                />
            </SearchBar>

            <FilterBar>
                <FilterTab $active={filter === "all"} onClick={() => setFilter("all")}>
                    Tümü
                </FilterTab>
                <FilterTab $active={filter === "dm"} onClick={() => setFilter("dm")}>
                    DM
                </FilterTab>
                <FilterTab $active={filter === "group"} onClick={() => setFilter("group")}>
                    Grup
                </FilterTab>
            </FilterBar>

            {incoming.length > 0 && (
                <FriendRequestBanner
                    onClick={() =>
                        modalController.push({
                            type: "pending_friend_requests",
                            users: incoming,
                        })
                    }>
                    <div style={{
                        width: 40,
                        height: 40,
                        borderRadius: "50%",
                        background: "var(--md-sys-color-primary)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                    }}>
                        <UserDetail size={20} />
                    </div>
                    <FriendRequestInfo>
                        <FriendRequestTitle>
                            Arkadaşlık İstekleri
                        </FriendRequestTitle>
                        <FriendRequestCount>
                            {incoming.length} bekleyen istek
                        </FriendRequestCount>
                    </FriendRequestInfo>
                    <FriendRequestActions>
                        <AcceptBtn
                            onClick={(e) => {
                                e.stopPropagation();
                                incoming[0].addFriend();
                            }}>
                            <Check size={16} />
                        </AcceptBtn>
                        <DeclineBtn
                            onClick={(e) => {
                                e.stopPropagation();
                                incoming[0].removeFriend();
                            }}>
                            <X size={16} />
                        </DeclineBtn>
                    </FriendRequestActions>
                </FriendRequestBanner>
            )}

            <SectionTitle>Doğrudan Mesajlar</SectionTitle>

            {channels.length === 0 && (
                <Empty>
                    <EmptyIcon>
                        <UserDetail size={24} />
                    </EmptyIcon>
                    <div style={{ fontSize: 14, fontWeight: 600, color: "var(--foreground)" }}>
                        {search ? "Sonuç bulunamadı" : "Henüz mesajın yok"}
                    </div>
                    <div style={{ fontSize: 12 }}>
                        {search ? "Farklı bir terim dene" : "Bir arkadaşını ekleyerek sohbete başla"}
                    </div>
                </Empty>
            )}

            {channels.map((ch) => {
                const isUnread = ch.isUnread?.(state.notifications) ?? false;
                const mentions = ch.getMentions?.(state.notifications) ?? [];
                const lastMsg = lastMessages[ch._id];

                return (
                    <ChannelItem
                        key={ch._id}
                        onClick={() => history.push(`/channel/${ch._id}`)}
                        $active={false}
                        $unread={isUnread}>
                        <AvatarWrap>
                            {getChannelAvatar(ch)}
                            {ch.channel_type === "DirectMessage" && ch.recipient?.online && (
                                <OnlineDot />
                            )}
                        </AvatarWrap>
                        <ChannelInfo>
                            <ChannelNameRow>
                                <ChannelName $unread={isUnread}>
                                    {getChannelName(ch)}
                                </ChannelName>
                                {ch.channel_type === "Group" && (
                                    <ChannelType>Grup</ChannelType>
                                )}
                                <ChannelTimestamp $unread={isUnread}>
                                    {formatTimestamp(ch.last_message_id_or_past)}
                                </ChannelTimestamp>
                            </ChannelNameRow>
                            <LastMessage $unread={isUnread}>
                                {lastMsg || (isUnread ? "Yeni mesajlar" : "")}
                            </LastMessage>
                        </ChannelInfo>
                        {mentions.length > 0 ? (
                            <MentionBadge>{mentions.length}</MentionBadge>
                        ) : isUnread ? (
                            <UnreadBadge />
                        ) : null}
                    </ChannelItem>
                );
            })}
        </Container>
    );
});

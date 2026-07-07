import { observer } from "mobx-react-lite";
import { useHistory } from "react-router-dom";
import styled from "styled-components/macro";
import { Text } from "preact-i18n";

import { useState, useEffect } from "preact/hooks";

import { useApplicationState } from "../../../mobx/State";
import { useClient } from "../../../controllers/client/ClientController";
import { useTranslation } from "../../../lib/i18n";
import UserIcon from "../../common/user/UserIcon";
import { supabase } from "../../../lib/supabase";
import { getCachedSession } from "../../../lib/supabase";

const Container = styled.div`
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--md-sys-color-surface-container-low);
`;

const Header = styled.div`
    padding: 14px 16px 10px;
    font-size: 14px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--md-sys-color-on-surface-variant);
    border-bottom: 1px solid var(--md-sys-color-outline-variant);
`;

const NavSection = styled.div`
    padding: 8px;
`;

const NavItem = styled.button<{ $active?: boolean }>`
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border: none;
    border-radius: 12px;
    background: ${(p) => (p.$active ? "var(--md-sys-color-secondary-container)" : "transparent")};
    color: var(--foreground);
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.12s;

    &:active {
        background: var(--md-sys-color-secondary-container);
    }
`;

const NavIcon = styled.span`
    font-size: 18px;
`;

const FilterBar = styled.div`
    display: flex;
    gap: 6px;
    padding: 6px 12px;
`;

const FilterTab = styled.button<{ $active: boolean }>`
    padding: 5px 12px;
    border: none;
    border-radius: 12px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    background: ${(p) => (p.$active ? "var(--md-sys-color-primary)" : "var(--md-sys-color-surface-container-high)")};
    color: ${(p) => (p.$active ? "var(--md-sys-color-on-primary)" : "var(--md-sys-color-on-surface)")};
    transition: all 0.12s;
`;

const ChannelList = styled.div`
    flex: 1;
    overflow-y: auto;
    padding: 4px 8px;
`;

const ChannelItem = styled.button<{ $unread?: boolean }>`
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border: none;
    border-radius: 10px;
    background: transparent;
    cursor: pointer;
    transition: background 0.12s;
    text-align: left;

    &:active {
        background: var(--md-sys-color-surface-container-high);
    }
`;

const AvatarWrap = styled.div`
    position: relative;
    flex-shrink: 0;
`;

const OnlineDot = styled.div`
    position: absolute;
    bottom: 0;
    right: 0;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #23a55a;
    border: 2px solid var(--md-sys-color-surface-container-low);
`;

const UnreadDot = styled.div`
    position: absolute;
    bottom: 0;
    right: 0;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #5865f2;
    border: 2px solid var(--md-sys-color-surface-container-low);
`;

const ChannelInfo = styled.div`
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
`;

const ChannelName = styled.div<{ $unread?: boolean }>`
    font-size: 14px;
    font-weight: ${(p) => (p.$unread ? "700" : "500")};
    color: var(--foreground);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
`;

const ChannelStatus = styled.div`
    font-size: 11px;
    color: var(--md-sys-color-on-surface-variant);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
`;

const Badge = styled.div`
    min-width: 18px;
    height: 18px;
    border-radius: 9px;
    background: var(--md-sys-color-error);
    color: var(--md-sys-color-on-error);
    font-size: 10px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 5px;
    flex-shrink: 0;
`;

const FriendRequestBanner = styled.button`
    margin: 4px 8px 8px;
    padding: 10px 12px;
    border-radius: 12px;
    background: var(--md-sys-color-primary-container);
    display: flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
    border: none;
    width: calc(100% - 16px);
    text-align: left;

    &:active {
        opacity: 0.85;
    }
`;

const AddFriendSection = styled.div`
    padding: 8px;
`;

const AddFriendInput = styled.div`
    display: flex;
    gap: 6px;
    padding: 0 4px;
`;

const AddFriendField = styled.input`
    flex: 1;
    padding: 8px 10px;
    border-radius: 10px;
    border: 1px solid var(--md-sys-color-outline);
    background: var(--md-sys-color-surface-container-high);
    color: var(--foreground);
    font-size: 13px;
    outline: none;

    &::placeholder {
        color: var(--md-sys-color-on-surface-variant);
    }

    &:focus {
        border-color: var(--md-sys-color-primary);
    }
`;

const AddFriendBtn = styled.button`
    padding: 8px 12px;
    border-radius: 10px;
    border: none;
    background: var(--md-sys-color-primary);
    color: var(--md-sys-color-on-primary);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;

    &:active {
        opacity: 0.85;
    }
`;

const RequestItem = styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border-radius: 10px;
    background: var(--md-sys-color-surface-container-high);
    margin: 0 8px 4px;
`;

const RequestActions = styled.div`
    display: flex;
    gap: 4px;
    margin-left: auto;
`;

const AcceptBtn = styled.button`
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: none;
    background: #23a55a;
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    font-size: 14px;

    &:active {
        transform: scale(0.9);
    }
`;

const DeclineBtn = styled.button`
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: none;
    background: var(--md-sys-color-error-container);
    color: var(--md-sys-color-on-error-container);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    font-size: 14px;

    &:active {
        transform: scale(0.9);
    }
`;

const BottomSection = styled.div`
    padding: 8px;
    border-top: 1px solid var(--md-sys-color-outline-variant);
`;

const SectionTitle = styled.div`
    padding: 10px 12px 4px;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--md-sys-color-on-surface-variant);
`;

type Filter = "all" | "dm" | "group";

export default observer(({ close }: { close: () => void }) => {
    const client = useClient();
    const state = useApplicationState();
    const history = useHistory();
    const t = useTranslation();
    const [filter, setFilter] = useState<Filter>("all");
    const [addFriendUsername, setAddFriendUsername] = useState("");
    const [addFriendLoading, setAddFriendLoading] = useState(false);
    const [, forceUpdate] = useState(0);

    // Realtime: subscribe to new messages so unread indicators update
    useEffect(() => {
        const session = getCachedSession();
        if (!session) return;

        const msgChannel = supabase
            .channel("dmsidebar-messages")
            .on(
                "postgres_changes",
                { event: "INSERT", schema: "public", table: "messages" },
                (payload: any) => {
                    const msg = payload.new;
                    if (!msg) return;

                    // Only care about DM channels the user is a member of
                    const ch = client.channels.get(msg.channel_id);
                    if (ch && (ch.channel_type === "DirectMessage" || ch.channel_type === "Group")) {
                        // Cache last message ID for isUnread() check
                        (ch as any)._last_msg_id = msg.id;

                        // Skip messages from current user
                        if (msg.user_id === session.user.id) return;

                        // Force re-render to update unread state
                        forceUpdate((n) => n + 1);
                    }
                },
            )
            .subscribe();

        return () => {
            supabase.removeChannel(msgChannel);
        };
    }, []);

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
        .sort((a, b) =>
            (b.last_message_id_or_past || "").localeCompare(
                a.last_message_id_or_past || "",
            ),
        );

    const getChannelName = (ch: any) => {
        if (ch.channel_type === "DirectMessage") return ch.recipient?.username || "User";
        return ch.name || "Group";
    };

    const getChannelStatus = (ch: any, isUnread: boolean) => {
        if (isUnread) return "Yeni mesaj";
        if (ch.channel_type === "DirectMessage" && ch.recipient?.online) return "Online";
        if (ch.channel_type === "DirectMessage") return "Offline";
        return "";
    };

    const handleAddFriend = async () => {
        if (!addFriendUsername.trim()) return;
        setAddFriendLoading(true);
        try {
            const parts = addFriendUsername.split("#");
            const username = parts[0].trim();
            const disc = parts[1]?.trim() || "0001";
            const { data } = await supabase.from("profiles").select("user_id").eq("username", username).eq("discriminator", disc).single();
            if (data) {
                await client.addFriend(data.user_id);
                setAddFriendUsername("");
            }
        } catch {}
        setAddFriendLoading(false);
    };

    return (
        <Container>
            <ChannelList>
                {channels.map((ch) => {
                    const isUnread = ch.isUnread?.(state.notifications) ?? false;
                    const mentions = ch.getMentions?.(state.notifications) ?? [];

                    return (
                        <ChannelItem
                            key={ch._id}
                            onClick={() => {
                                history.push(`/channel/${ch._id}`);
                                close();
                            }}
                            $unread={isUnread}
                        >
                            <AvatarWrap>
                                {ch.channel_type === "DirectMessage" && ch.recipient ? (
                                    <UserIcon target={ch.recipient} size={36} status={false} />
                                ) : (
                                    <div style={{
                                        width: 36,
                                        height: 36,
                                        borderRadius: 10,
                                        background: "var(--md-sys-color-tertiary-container)",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        fontSize: 14,
                                        fontWeight: 700,
                                        color: "var(--md-sys-color-on-tertiary-container)",
                                    }}>
                                        {ch.name?.charAt(0)?.toUpperCase() || "#"}
                                    </div>
                                )}
                                {isUnread && <UnreadDot />}
                                {!isUnread && ch.channel_type === "DirectMessage" && ch.recipient?.online && (
                                    <OnlineDot />
                                )}
                            </AvatarWrap>
                            <ChannelInfo>
                                <ChannelName $unread={isUnread}>{getChannelName(ch)}</ChannelName>
                                <ChannelStatus style={isUnread ? { color: "#5865f2", fontWeight: 600 } : undefined}>
                                    {getChannelStatus(ch, isUnread)}
                                </ChannelStatus>
                            </ChannelInfo>
                            {mentions.length > 0 && (
                                <Badge>{mentions.length}</Badge>
                            )}
                        </ChannelItem>
                    );
                })}
            </ChannelList>

            <BottomSection>
                <NavItem onClick={() => { history.push("/settings"); close(); }}>
                    <NavIcon>⚙️</NavIcon>
                    <Text id="app.navigation.mobile.profile" />
                </NavItem>
            </BottomSection>
        </Container>
    );
});

import { MessageSquare, User, Grid } from "@styled-icons/boxicons-solid";
import { observer } from "mobx-react-lite";
import { useHistory, useLocation } from "react-router";
import styled, { css } from "styled-components/macro";

import { useApplicationState } from "../../mobx/State";
import { useClient } from "../../controllers/client/ClientController";
import UserIcon from "../common/user/UserIcon";

const Bar = styled.div<{ $hidden?: boolean }>`
    background: var(--md-sys-color-surface-container);
    padding-bottom: var(--safe-area-bottom);
    flex-shrink: 0;
    z-index: 500;
    border-top: 1px solid var(--md-sys-color-outline-variant);

    ${(props) =>
        props.$hidden &&
        css`
            display: none;
        `}
`;

const Tabs = styled.div`
    display: flex;
    height: var(--bottom-navigation-height);
    padding: 0 4px;
    align-items: center;
`;

const Tab = styled.button<{ $active: boolean }>`
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    background: none;
    border: none;
    cursor: pointer;
    padding: 10px 0 14px;
    color: var(--md-sys-color-on-surface-variant);
    position: relative;
    min-height: 60px;
    border-radius: var(--borderRadius-lg);
    transition: color 0.2s cubic-bezier(0.2, 0, 0, 1);

    svg {
        width: 22px;
        height: 22px;
        position: relative;
        z-index: 1;
        transition: transform 0.2s cubic-bezier(0.2, 0, 0, 1);
    }

    &:active {
        transform: scale(0.92);
    }

    ${(props) =>
        props.$active &&
        css`
            color: var(--foreground);

            svg {
                color: var(--foreground);
            }
        `}
`;

const Pill = styled.div`
    position: absolute;
    top: 14px;
    left: 50%;
    transform: translateX(-50%);
    width: 56px;
    height: 28px;
    border-radius: var(--borderRadius-xl);
    background: var(--md-sys-color-secondary-container);
    transition: opacity 0.2s cubic-bezier(0.2, 0, 0, 1);
`;

const Label = styled.span<{ $active: boolean }>`
    font-size: 10px;
    font-weight: ${(props) => (props.$active ? "700" : "500")};
    line-height: 1;
    letter-spacing: 0.3px;
    position: relative;
    z-index: 1;
`;

const Badge = styled.div`
    position: absolute;
    top: 8px;
    right: 50%;
    transform: translateX(16px);
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    border-radius: 8px;
    background: var(--error);
    color: white;
    font-size: 10px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
    pointer-events: none;
    z-index: 2;
`;

export default observer(({ $hidden }: { $hidden?: boolean }) => {
    const client = useClient();
    const state = useApplicationState().layout;
    const user = client.users.get(client?.user?._id ?? "");
    const history = useHistory();
    const path = useLocation().pathname;

    // 3 tabs: Sunucular, Mesajlar, Sen
    const serversActive = path === "/" || path.startsWith("/server");
    const messagesActive = path === "/messages" || (path.startsWith("/channel") && !path.startsWith("/server"));
    const youActive =
        path.startsWith("/settings") ||
        path.startsWith("/friends") ||
        path.startsWith("/discover");

    let unreadCount = 0;
    try {
        client.channels.forEach((ch) => {
            if (
                (ch.channel_type === "DirectMessage" || ch.channel_type === "Group") &&
                ch.isUnread(useApplicationState().notifications)
            ) {
                const mentions = ch.getMentions?.(useApplicationState().notifications);
                unreadCount += mentions?.length || 1;
            }
        });
    } catch {}

    function goServers() {
        history.push("/");
    }

    function goMessages() {
        history.push("/messages");
    }

    return (
        <Bar $hidden={$hidden}>
            <Tabs>
                <Tab $active={serversActive} onClick={goServers}>
                    {serversActive && <Pill />}
                    <Grid size={22} />
                    <Label $active={serversActive}>Sunucular</Label>
                </Tab>

                <Tab $active={messagesActive} onClick={goMessages}>
                    {messagesActive && <Pill />}
                    <MessageSquare size={22} />
                    <Label $active={messagesActive}>Mesajlar</Label>
                    {unreadCount > 0 && (
                        <Badge>{unreadCount > 99 ? "99+" : unreadCount}</Badge>
                    )}
                </Tab>

                <Tab
                    $active={youActive}
                    onClick={() => history.push("/settings")}>
                    {youActive && <Pill />}
                    {user ? (
                        <UserIcon target={user} size={22} status />
                    ) : (
                        <User size={22} />
                    )}
                    <Label $active={youActive}>Sen</Label>
                </Tab>
            </Tabs>
        </Bar>
    );
});

import { observer } from "mobx-react-lite";
import { useHistory, useParams, useLocation } from "react-router-dom";
import styled from "styled-components/macro";

import { useApplicationState } from "../../mobx/State";
import { useClient } from "../../controllers/client/ClientController";
import { modalController } from "../../controllers/modals/ModalController";
import { getDefaultAvatar } from "../../lib/defaultAvatar";
import UserIcon from "../common/user/UserIcon";

const Container = styled.div`
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 56px;
    min-width: 56px;
    height: 100%;
    background: var(--md-sys-color-surface-container);
    padding: 8px 0;
    gap: 4px;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    flex-shrink: 0;

    &::-webkit-scrollbar {
        display: none;
    }
`;

const Separator = styled.div`
    width: 32px;
    height: 2px;
    border-radius: 1px;
    background: var(--md-sys-color-outline-variant);
    margin: 4px 0;
`;

const ServerIcon = styled.button<{ $active?: boolean }>`
    width: 44px;
    height: 44px;
    border-radius: ${(p) => (p.$active ? "14px" : "50%")};
    border: none;
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    flex-shrink: 0;

    ${(p) =>
        p.$active
            ? `
        background: var(--md-sys-color-primary);
        border-radius: 14px;
    `
            : `
        background: var(--md-sys-color-surface-container-high);
        &:hover { border-radius: 14px; }
        &:active { border-radius: 14px; }
    `}
`;

const ServerIconImg = styled.img`
    width: 100%;
    height: 100%;
    object-fit: cover;
`;

const ServerInitial = styled.div`
    font-size: 16px;
    font-weight: 700;
    color: var(--md-sys-color-on-surface);
`;

const HomeButton = styled.button<{ $active?: boolean }>`
    width: 44px;
    height: 44px;
    border-radius: ${(p) => (p.$active ? "14px" : "50%")};
    border: none;
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    ${(p) =>
        p.$active
            ? `
        background: var(--md-sys-color-primary);
    `
            : `
        background: var(--md-sys-color-surface-container-high);
    `}
`;

const CreateButton = styled.button`
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    background: var(--md-sys-color-primary-container);
    color: var(--md-sys-color-on-primary-container);
    font-size: 22px;
    font-weight: 300;
    transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);

    &:hover {
        border-radius: 14px;
        background: var(--md-sys-color-primary);
        color: var(--md-sys-color-on-primary);
    }
`;

const BottomSection = styled.div`
    margin-top: auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding-top: 8px;
`;

const SettingsButton = styled.button`
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    background: var(--md-sys-color-surface-container-high);
    color: var(--md-sys-color-on-surface-variant);
    font-size: 20px;
    transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);

    &:hover {
        border-radius: 14px;
    }
`;

const UnreadDot = styled.div`
    position: absolute;
    left: -2px;
    top: 50%;
    transform: translateY(-50%);
    width: 4px;
    height: 8px;
    border-radius: 2px;
    background: var(--md-sys-color-primary);
`;

export default observer(() => {
    const client = useClient();
    const state = useApplicationState();
    const history = useHistory();
    const { server: server_id } = useParams<{ server?: string }>();
    const path = useLocation().pathname;

    const isHome = path.startsWith("/channel/") || path === "/";
    const servers = state.ordering.orderedServers;

    return (
        <Container>
            <HomeButton
                $active={isHome}
                onClick={() => history.push(state.layout.getLastHomePath())}
            >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2L2 7v10l10 5 10-5V7L12 2zm0 2.18L19.18 7 12 10.18 4.82 7 12 4.18zM4 8.82l7 3.5v7.36l-7-3.5V8.82zm9 10.86v-7.36l7-3.5v7.36l-7 3.5z"/>
                </svg>
            </HomeButton>

            <Separator />

            {servers.map((server: any) => {
                const hasUnread = server.isUnread?.(state.notifications) ?? false;
                return (
                    <ServerIcon
                        key={server._id}
                        $active={server_id === server._id}
                        onClick={() => history.push(`/server/${server._id}`)}
                    >
                        {server.icon ? (
                            <ServerIconImg src={client.generateFileURL(server.icon, { max_side: 96 })} />
                        ) : (
                            <ServerInitial>{server.name?.charAt(0)?.toUpperCase()}</ServerInitial>
                        )}
                        {hasUnread && <UnreadDot />}
                    </ServerIcon>
                );
            })}

            <Separator />

            <CreateButton onClick={() => modalController.push({ type: "create_server" })}>
                +
            </CreateButton>

            <BottomSection>
                <SettingsButton onClick={() => history.push("/settings")}>
                    ⚙️
                </SettingsButton>
            </BottomSection>
        </Container>
    );
});

import { At, Hash } from "@styled-icons/boxicons-regular";
import { Notepad, Group } from "@styled-icons/boxicons-solid";
import { observer } from "mobx-react-lite";
import { Channel, User } from "revolt.js";
import { useHistory } from "react-router-dom";
import styled, { css, keyframes } from "styled-components/macro";

import { useState, useEffect, useRef } from "preact/hooks";

import { isTouchscreenDevice } from "../../lib/isTouchscreenDevice";

import { useStatusColour } from "../../components/common/user/UserIcon";
import UserStatus from "../../components/common/user/UserStatus";
import Markdown from "../../components/markdown/Markdown";
import { useApplicationState, getApplicationState } from "../../mobx/State";
import { SIDEBAR_CHANNELS } from "../../mobx/stores/Layout";
import { PageHeader, NavButton } from "../../components/ui/Header";
import { ChannelName } from "../../controllers/client/jsx/ChannelName";
import { modalController } from "../../controllers/modals/ModalController";
import HeaderActions from "./actions/HeaderActions";
import { useClient } from "../../controllers/client/ClientController";

export interface ChannelHeaderProps {
    channel: Channel;
    toggleSidebar?: () => void;
    toggleChannelSidebar?: () => void;
}

const Info = styled.div`
    flex-grow: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;

    display: flex;
    gap: 8px;
    align-items: center;

    * {
        display: inline-block;
    }

    .divider {
        height: 20px;
        margin: 0 5px;
        padding-left: 1px;
        background-color: var(--tertiary-background);
    }

    .status {
        width: 10px;
        height: 10px;
        display: inline-block;
        margin-inline-end: 6px;
        border-radius: var(--border-radius-half);
    }

    .desc {
        cursor: pointer;
        margin-top: 2px;
        font-size: 0.8em;
        font-weight: 400;
        color: var(--secondary-foreground);

        > * {
            pointer-events: none;
        }
    }

    @media (max-width: 768px) {
        gap: 4px;

        .name {
            font-size: 15px;
            font-weight: 700;
        }

        .desc {
            font-size: 11px;
        }

        .divider {
            display: none;
        }
    }
`;

const slideIn = keyframes`
    from { transform: translateX(-100%); }
    to { transform: translateX(0); }
`;

const slideOut = keyframes`
    from { transform: translateX(0); }
    to { transform: translateX(-100%); }
`;

const DrawerOverlay = styled.div<{ $closing?: boolean }>`
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    z-index: 999;
    animation: ${(p) => (p.$closing ? "none" : "fadeIn 0.2s ease")};

    @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
    }
`;

const Drawer = styled.div<{ $closing?: boolean }>`
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    width: 280px;
    max-width: 80vw;
    background: var(--md-sys-color-surface-container);
    z-index: 1000;
    display: flex;
    flex-direction: column;
    animation: ${(p) => (p.$closing ? slideOut : slideIn)} 0.25s ease forwards;
    padding-top: var(--safe-area-top);
    overflow: hidden;
`;

const DrawerHeader = styled.div`
    padding: 16px 16px 12px;
    border-bottom: 1px solid var(--md-sys-color-outline-variant);
    flex-shrink: 0;
`;

const ServerTitle = styled.div`
    font-size: 17px;
    font-weight: 700;
    color: var(--foreground);
    margin-bottom: 4px;
`;

const ServerMemberCount = styled.div`
    font-size: 12px;
    color: var(--md-sys-color-on-surface-variant);
`;

const ChannelList = styled.div`
    flex: 1;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    padding: 8px 8px;
`;

const CategoryLabel = styled.div`
    padding: 12px 8px 4px;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--md-sys-color-on-surface-variant);
`;

const ChannelItem = styled.button<{ $active: boolean }>`
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border: none;
    border-radius: var(--borderRadius-sm);
    background: ${(p) => (p.$active ? "var(--md-sys-color-secondary-container)" : "transparent")};
    color: ${(p) => (p.$active ? "var(--foreground)" : "var(--md-sys-color-on-surface-variant)")};
    font-size: 14px;
    font-weight: ${(p) => (p.$active ? "600" : "500")};
    cursor: pointer;
    text-align: left;
    transition: background 0.1s ease;
    min-height: 36px;

    &:active {
        background: var(--md-sys-color-secondary-container);
    }
`;

const ChannelIcon = styled.span`
    color: var(--md-sys-color-on-surface-variant);
    flex-shrink: 0;
    display: flex;
    align-items: center;
`;

const DrawerFooter = styled.div`
    padding: 12px 16px;
    border-top: 1px solid var(--md-sys-color-outline-variant);
    flex-shrink: 0;
`;

const SettingsBtn = styled.button`
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 10px;
    border: none;
    border-radius: var(--borderRadius-md);
    background: var(--md-sys-color-surface-container-highest);
    color: var(--md-sys-color-on-surface-variant);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;

    &:active {
        opacity: 0.8;
    }
`;

function ChannelDrawer({ server, currentChannel, onClose }: { server: any; currentChannel: Channel; onClose: () => void }) {
    const history = useHistory();
    const client = useClient();
    const [closing, setClosing] = useState(false);

    const handleClose = () => {
        setClosing(true);
        setTimeout(onClose, 200);
    };

    const handleChannelClick = (channelId: string) => {
        history.push(`/server/${server._id}/channel/${channelId}`);
        handleClose();
    };

    // Group channels by category
    const categories: { name: string; channels: any[] }[] = [];
    const serverChannels = server.channel_ids || [];
    const channelCategories = server.categories || [];

    if (channelCategories.length > 0) {
        for (const cat of channelCategories) {
            const channels = (cat.channel_ids || [])
                .map((id: string) => client.channels.get(id))
                .filter(Boolean);
            if (channels.length > 0) {
                categories.push({ name: cat.name || "Kategori", channels });
            }
        }
    } else {
        // No categories, just list all channels
        const textChannels = serverChannels
            .map((id: string) => client.channels.get(id))
            .filter((ch: any) => ch?.channel_type === "TextChannel");
        if (textChannels.length > 0) {
            categories.push({ name: "Metin Kanalları", channels: textChannels });
        }
    }

    return (
        <>
            <DrawerOverlay $closing={closing} onClick={handleClose} />
            <Drawer $closing={closing}>
                <DrawerHeader>
                    <ServerTitle>{server.name}</ServerTitle>
                    <ServerMemberCount>{server.member_count ?? "?"} üye</ServerMemberCount>
                </DrawerHeader>
                <ChannelList>
                    {categories.map((cat) => (
                        <div key={cat.name}>
                            <CategoryLabel>{cat.name}</CategoryLabel>
                            {cat.channels.map((ch: any) => (
                                <ChannelItem
                                    key={ch._id}
                                    $active={ch._id === currentChannel._id}
                                    onClick={() => handleChannelClick(ch._id)}>
                                    <ChannelIcon>
                                        <Hash size={18} />
                                    </ChannelIcon>
                                    {ch.name || "kanal"}
                                </ChannelItem>
                            ))}
                        </div>
                    ))}
                </ChannelList>
                <DrawerFooter>
                    <SettingsBtn onClick={() => {
                        history.push(`/server/${server._id}/settings`);
                        handleClose();
                    }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="3"/>
                            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
                        </svg>
                        Sunucu Ayarları
                    </SettingsBtn>
                </DrawerFooter>
            </Drawer>
        </>
    );
}

export default observer(({ channel }: ChannelHeaderProps) => {
    const history = useHistory();
    const [drawerOpen, setDrawerOpen] = useState(false);
    let icon, recipient: User | undefined;

    switch (channel.channel_type) {
        case "SavedMessages":
            icon = <Notepad size={24} />;
            break;
        case "DirectMessage":
            icon = <At size={24} />;
            recipient = channel.recipient;
            break;
        case "Group":
            icon = <Group size={24} />;
            break;
        case "TextChannel":
            icon = <Hash size={24} />;
            break;
    }

    function goBack() {
        if (channel.channel_type === "DirectMessage" || channel.channel_type === "Group") {
            history.push("/messages");
        } else if (channel.channel_type === "TextChannel") {
            history.push("/");
        } else {
            history.push("/");
        }
    }

    const isServerChannel = channel.channel_type === "TextChannel";

    return (
        <>
            <PageHeader icon={icon} withTransparency noBurger>
                {isTouchscreenDevice && (
                    <NavButton onClick={isServerChannel ? () => setDrawerOpen(true) : goBack}>
                        {isServerChannel ? (
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="3" y1="6" x2="21" y2="6"/>
                                <line x1="3" y1="12" x2="15" y2="12"/>
                                <line x1="3" y1="18" x2="18" y2="18"/>
                            </svg>
                        ) : (
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="15 18 9 12 15 6" />
                            </svg>
                        )}
                    </NavButton>
                )}
                <Info>
                    <span
                        className="name"
                        onClick={isServerChannel ? () => setDrawerOpen(true) : undefined}
                        style={isServerChannel ? { cursor: "pointer" } : undefined}>
                        <ChannelName channel={channel} />
                    </span>
                    {isTouchscreenDevice &&
                        channel.channel_type === "DirectMessage" && (
                            <>
                                <div className="divider" />
                                <span className="desc">
                                    <div
                                        className="status"
                                        style={{
                                            backgroundColor:
                                                useStatusColour(recipient),
                                        }}
                                    />
                                    <UserStatus user={recipient} />
                                </span>
                            </>
                        )}
                </Info>
                <HeaderActions channel={channel} />
            </PageHeader>
            {isTouchscreenDevice && isServerChannel && drawerOpen && (
                <ChannelDrawer
                    server={channel.server}
                    currentChannel={channel}
                    onClose={() => setDrawerOpen(false)}
                />
            )}
        </>
    );
});

import { observer } from "mobx-react-lite";
import { Route, Switch, useLocation } from "react-router";
import styled, { css } from "styled-components/macro";

import { useEffect } from "preact/hooks";

import { isTouchscreenDevice } from "../../lib/isTouchscreenDevice";

import { useApplicationState } from "../../mobx/State";
import { SIDEBAR_CHANNELS } from "../../mobx/stores/Layout";

import SidebarBase from "./SidebarBase";
import HomeSidebar from "./left/HomeSidebar";
import ServerListSidebar from "./left/ServerListSidebar";
import ServerSidebar from "./left/ServerSidebar";

const Overlay = styled.div<{ $open: boolean }>`
    ${(props) =>
        isTouchscreenDevice &&
        css`
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100%;
            z-index: 200;
            pointer-events: ${props.$open ? "auto" : "none"};

            .scrim {
                position: absolute;
                inset: 0;
                background: rgba(0, 0, 0, 0.4);
                opacity: ${props.$open ? 1 : 0};
                transition: opacity 0.3s cubic-bezier(0.2, 0, 0, 1);
            }

            .sheet {
                position: absolute;
                top: 0;
                left: 0;
                height: 100%;
                width: 85vw;
                max-width: 320px;
                background: var(--md-sys-color-surface-container-low);
                transition: transform 0.3s cubic-bezier(0.2, 0, 0, 1);
                transform: ${props.$open ? "translateX(0)" : "translateX(-100%)"};
                box-shadow: ${props.$open
                    ? "0 8px 32px rgba(0, 0, 0, 0.32)"
                    : "none"};
            }
        `}
`;

const DesktopWrapper = styled.div`
    ${isTouchscreenDevice &&
    css`
        display: none;
    `}
`;

export default observer(() => {
    const layout = useApplicationState().layout;
    const { pathname } = useLocation();

    if (isTouchscreenDevice) {
        const isOpen =
            !pathname.startsWith("/discover") &&
            !pathname.startsWith("/settings") &&
            !pathname.startsWith("/notifications") &&
            !pathname.startsWith("/invite") &&
            layout.getSectionState(SIDEBAR_CHANNELS, true);

        return <SidebarOverlay pathname={pathname} isOpen={isOpen} layout={layout} />;
    }

    const isOpen =
        !pathname.startsWith("/discover") &&
        layout.getSectionState(SIDEBAR_CHANNELS, true);

    return (
        <DesktopWrapper>
            <SidebarBase>
                <Switch>
                    <Route path="/settings" />
                    <Route path="/server/:server/channel/:channel">
                        <ServerListSidebar />
                        {isOpen && <ServerSidebar />}
                    </Route>
                    <Route path="/server/:server">
                        <ServerListSidebar />
                        {isOpen && <ServerSidebar />}
                    </Route>
                    <Route path="/channel/:channel">
                        <ServerListSidebar />
                        {isOpen && <HomeSidebar />}
                    </Route>
                    <Route path="/">
                        <ServerListSidebar />
                        {isOpen && <HomeSidebar />}
                    </Route>
                </Switch>
            </SidebarBase>
        </DesktopWrapper>
    );
});

function SidebarOverlay({
    pathname,
    isOpen,
    layout,
}: {
    pathname: string;
    isOpen: boolean;
    layout: any;
}) {
    const close = () => layout.toggleSectionState(SIDEBAR_CHANNELS, true);

    useEffect(() => {
        if (isOpen) close();
    }, [pathname]);

    return (
        <Overlay $open={isOpen}>
            <div className="scrim" onClick={close} />
            <div className="sheet">
                <SidebarBase>
                    <Switch>
                        <Route path="/server/:server/channel/:channel">
                            <ServerListSidebar />
                            <ServerSidebar />
                        </Route>
                        <Route path="/server/:server">
                            <ServerListSidebar />
                            <ServerSidebar />
                        </Route>
                        <Route path="/channel/:channel">
                            <ServerListSidebar />
                            <HomeSidebar />
                        </Route>
                        <Route path="/">
                            <ServerListSidebar />
                            <HomeSidebar />
                        </Route>
                    </Switch>
                </SidebarBase>
            </div>
        </Overlay>
    );
}

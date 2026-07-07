import { Route, Switch, useLocation } from "react-router";
import styled, { css } from "styled-components/macro";

import { useEffect, useState } from "preact/hooks";

import { isTouchscreenDevice } from "../../lib/isTouchscreenDevice";
import { internalSubscribe } from "../../lib/eventEmitter";

import SidebarBase from "./SidebarBase";
import MemberSidebar from "./right/MemberSidebar";
import DMSidebar from "./right/DMSidebar";
import { SearchSidebar } from "./right/Search";

const MobileOverlay = styled.div<{ $open: boolean }>`
    ${(props) =>
        isTouchscreenDevice &&
        css`
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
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
                right: 0;
                height: 100%;
                width: 75vw;
                max-width: 280px;
                background: var(--md-sys-color-surface-container-low);
                transition: transform 0.3s cubic-bezier(0.2, 0, 0, 1);
                transform: ${props.$open ? "translateX(0)" : "translateX(100%)"};
                box-shadow: ${props.$open
                    ? "0 8px 32px rgba(0, 0, 0, 0.32)"
                    : "none"};
                border-left: 1px solid var(--md-sys-color-outline-variant);
            }
        `}
`;

const DesktopWrapper = styled.div`
    ${isTouchscreenDevice &&
    css`
        display: none;
    `}
`;

export default function RightSidebar() {
    const [sidebar, setSidebar] = useState<"search" | undefined>();
    const [mobileOpen, setMobileOpen] = useState(false);
    const location = useLocation();

    useEffect(
        () =>
            internalSubscribe(
                "RightSidebar",
                "open",
                (type: any) => {
                    setSidebar(type);
                    if (isTouchscreenDevice && type !== "search") {
                        setMobileOpen(true);
                    }
                },
            ),
        [],
    );

    const close = () => {
        setMobileOpen(false);
        setSidebar(undefined);
    };

    const isDM = location.pathname.startsWith("/channel/");

    const content =
        sidebar === "search" ? (
            <SearchSidebar close={close} />
        ) : isDM ? (
            <DMSidebar close={close} />
        ) : (
            <MemberSidebar />
        );

    if (isTouchscreenDevice) {
        if (isDM && sidebar !== "search") return null;
        return (
            <MobileOverlay $open={mobileOpen}>
                <div className="scrim" onClick={close} />
                <div className="sheet">
                    <div style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "12px 16px",
                        borderBottom: "1px solid var(--md-sys-color-outline-variant)",
                        paddingTop: "calc(12px + var(--safe-area-top))",
                    }}>
                        <span style={{ fontSize: 14, fontWeight: 600, color: "var(--foreground)" }}>
                            {sidebar === "search" ? "Ara" : "Üyeler"}
                        </span>
                        <button
                            onClick={close}
                            style={{
                                width: 32,
                                height: 32,
                                borderRadius: "50%",
                                border: "none",
                                background: "var(--md-sys-color-surface-container-high)",
                                color: "var(--foreground)",
                                fontSize: 16,
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                            }}
                        >
                            ×
                        </button>
                    </div>
                    <SidebarBase>
                        <Switch>
                            <Route path="/server/:server/channel/:channel">{content}</Route>
                            <Route path="/channel/:channel">{content}</Route>
                        </Switch>
                    </SidebarBase>
                </div>
            </MobileOverlay>
        );
    }

    return (
        <SidebarBase>
            <Switch>
                <Route path="/server/:server/channel/:channel">{content}</Route>
                <Route path="/channel/:channel">{content}</Route>
            </Switch>
        </SidebarBase>
    );
}

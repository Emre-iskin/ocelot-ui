import { Docked, OverlappingPanels, ShowIf } from "react-overlapping-panels";
import { Switch, Route, useLocation, Link } from "react-router-dom";
import styled, { css } from "styled-components/macro";

import { useEffect, useState } from "preact/hooks";

import ContextMenus from "../lib/ContextMenus";
import { isTouchscreenDevice } from "../lib/isTouchscreenDevice";
import { checkAppVersion } from "../lib/appVersion";

import { Titlebar } from "../components/native/Titlebar";
import IncomingCallListener from "../components/common/voice/IncomingCallListener";
import BottomNavigation from "../components/navigation/BottomNavigation";
import LeftSidebar from "../components/navigation/LeftSidebar";
import RightSidebar from "../components/navigation/RightSidebar";
import { useSystemAlert } from "../updateWorker";
import Open from "./Open";
import Channel from "./channels/Channel";
import Developer from "./developer/Developer";
import Discover from "./discover/Discover";
import Friends from "./friends/Friends";
import Home from "./home/Home";
import Notifications from "./notifications/Notifications";
import Preview from "./preview/Preview";
import ChannelSettings from "./settings/ChannelSettings";
import ServerSettings from "./settings/ServerSettings";
import Settings from "./settings/Settings";
import ServersPage from "./mobile/ServersPage";
import MessagesPage from "./mobile/MessagesPage";
import Guide from "./mobile/Guide";
import UpdateRequired from "../components/common/UpdateRequired";

const AppContainer = styled.div`
    background-size: cover !important;
    background-position: center center !important;
`;

export const StatusBar = styled.div`
    height: 40px;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    gap: 8px;
    user-select: none;

    .button {
        padding: 5px;
        border: 1px solid white;
        border-radius: var(--border-radius);
    }

    a {
        cursor: pointer;
        color: var(--foreground);
    }

    .title {
        flex-grow: 1;
        text-align: center;
    }

    .actions {
        gap: 12px;
        display: flex;
        padding-right: 4px;
    }
`;

const Routes = styled.div.attrs({ "data-component": "routes" })<{
    borders: boolean;
}>`
    min-width: 0;
    display: flex;
    position: relative;
    flex-direction: column;
    background: var(--primary-background);
    flex: 1;
    min-height: 0;

    ${(props) =>
        props.borders &&
        !isTouchscreenDevice &&
        css`
            border-start-start-radius: 8px;
        `}
`;

const MobileShell = styled.div`
    display: flex;
    flex-direction: column;
    height: var(--app-height);
    width: 100vw;
    overflow: hidden;
    background: var(--primary-background);
`;

const MobileMain = styled.div`
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    height: 100%;
`;

const MobileHomeRoute = () => {
    if (isTouchscreenDevice) return <ServersPage />;
    return <Home />;
};

const CHANNEL_ROUTES = (
    <Switch>
        <Route path="/server/:server/channel/:channel/settings/:page" component={ChannelSettings} />
        <Route path="/server/:server/channel/:channel/settings" component={ChannelSettings} />
        <Route path="/server/:server/settings/:page" component={ServerSettings} />
        <Route path="/server/:server/settings" component={ServerSettings} />
        <Route path="/channel/:channel/settings/:page" component={ChannelSettings} />
        <Route path="/channel/:channel/settings" component={ChannelSettings} />
        <Route path="/channel/:channel/:message" component={Channel} />
        <Route path="/server/:server/channel/:channel/:message" component={Channel} />
        <Route path="/server/:server/channel/:channel" component={Channel} />
        <Route path="/server/:server" component={Channel} />
        <Route path="/channel/:channel" component={Channel} />
        <Route path="/messages" component={MessagesPage} />
        <Route path="/guide" component={Guide} />
        <Route path="/settings/:page" component={Settings} />
        <Route path="/settings" component={Settings} />
        <Route path="/discover" component={Discover} />
        <Route path="/notifications" component={Notifications} />
        <Route path="/preview/:server" component={Preview} />
        <Route path="/dev" component={Developer} />
        <Route path="/friends" component={Friends} />
                    <Route path="/open/:id" component={Open} />
                    <Route path="/" component={MobileHomeRoute} />
    </Switch>
);

function isChannelView(path: string): boolean {
    return (
        path.includes("/channel") &&
        !path.includes("/settings")
    );
}

function AlertBanner({
    alert,
    statusBar,
    onDismiss,
}: {
    alert: any;
    statusBar: boolean;
    onDismiss: () => void;
}) {
    if (!alert || !statusBar) return null;
    return (
        <StatusBar>
            <div className="title">{alert.text}</div>
            <div className="actions">
                {alert.actions?.map((action: any) =>
                    action.type === "internal" ? (
                        <Link to={action.href}>
                            <div className="button">{action.text}</div>
                        </Link>
                    ) : action.type === "external" ? (
                        <a href={action.href} target="_blank" rel="noreferrer">
                            <div className="button">{action.text}</div>
                        </a>
                    ) : null,
                )}
                {alert.dismissable !== false && (
                    <a onClick={onDismiss}>
                        <div className="button">Dismiss</div>
                    </a>
                )}
            </div>
        </StatusBar>
    );
}

function MobileApp() {
    const path = useLocation().pathname;
    const showBottomNav = !isChannelView(path) && !path.startsWith("/invite");
    const alert = useSystemAlert();
    const [statusBar, setStatusBar] = useState(false);
    useEffect(() => setStatusBar(true), [alert]);

    return (
        <>
            <AlertBanner alert={alert} statusBar={statusBar} onDismiss={() => setStatusBar(false)} />
            <AppContainer>
                <MobileShell>
                    <MobileMain>
                        <Routes borders={false}>{CHANNEL_ROUTES}</Routes>
                    </MobileMain>
                    <BottomNavigation $hidden={!showBottomNav} />
                </MobileShell>
                <LeftSidebar />
                <RightSidebar />
                <ContextMenus />
                <IncomingCallListener />
            </AppContainer>
        </>
    );
}

function DesktopApp() {
    const path = useLocation().pathname;
    const inChannel = path.includes("/channel");
    const inServer = path.includes("/server");
    const inSpecial = path.startsWith("/invite") || path.includes("/settings");
    const alert = useSystemAlert();
    const [statusBar, setStatusBar] = useState(false);
    useEffect(() => setStatusBar(true), [alert]);

    return (
        <>
            <AlertBanner alert={alert} statusBar={statusBar} onDismiss={() => setStatusBar(false)} />
            <AppContainer>
                {window.isNative && !window.native.getConfig().frame && <Titlebar />}
                <OverlappingPanels
                    width="100vw"
                    height={
                        (alert && statusBar ? "calc(" : "") +
                        (window.isNative && !window.native.getConfig().frame
                            ? "calc(var(--app-height) - var(--titlebar-height))"
                            : "var(--app-height)") +
                        (alert && statusBar ? " - 40px)" : "")
                    }
                    leftPanel={
                        inSpecial
                            ? undefined
                            : { width: 290, component: <LeftSidebar /> }
                    }
                    rightPanel={
                        !inSpecial && inChannel
                            ? { width: 236, component: <RightSidebar /> }
                            : undefined
                    }
                    bottomNav={{
                        component: <BottomNavigation />,
                        showIf: ShowIf.Always,
                        height: 80,
                    }}
                    docked={Docked.Left}>
                    <Routes borders={inServer}>{CHANNEL_ROUTES}</Routes>
                    <ContextMenus />
                    <IncomingCallListener />
                </OverlappingPanels>
            </AppContainer>
        </>
    );
}

export default function App() {
    // Update system temporarily disabled
    // Uncomment below to enable:
    /*
    const [updateState, setUpdateState] = useState<{
        needsUpdate: boolean;
        title: string;
        message: string;
        updateUrl: string;
        latestVersion: string;
    } | null>(null);

    useEffect(() => {
        checkAppVersion().then((result) => {
            if (result.needsUpdate) {
                setUpdateState({
                    needsUpdate: true,
                    title: result.title,
                    message: result.message,
                    updateUrl: result.updateUrl,
                    latestVersion: result.latestVersion,
                });
            }
        });
    }, []);

    if (updateState?.needsUpdate) {
        return (
            <UpdateRequired
                title={updateState.title}
                message={updateState.message}
                updateUrl={updateState.updateUrl}
                latestVersion={updateState.latestVersion}
            />
        );
    }
    */

    if (isTouchscreenDevice) return <MobileApp />;
    return <DesktopApp />;
}

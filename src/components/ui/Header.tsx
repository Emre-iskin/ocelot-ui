import {
    ChevronLeft,
    ChevronRight,
    Menu,
} from "@styled-icons/boxicons-regular";
import { observer } from "mobx-react-lite";
import { useLocation } from "react-router-dom";
import styled, { css } from "styled-components/macro";

import { Header } from "@revoltchat/ui";

import { isTouchscreenDevice } from "../../lib/isTouchscreenDevice";

import { useApplicationState, getApplicationState } from "../../mobx/State";
import { SIDEBAR_CHANNELS } from "../../mobx/stores/Layout";

interface Props {
    topBorder?: boolean;
    bottomBorder?: boolean;

    withBackground?: boolean;
    withTransparency?: boolean;
    placement: "primary" | "secondary";
}

const IconContainer = styled.div`
    display: flex;
    align-items: center;
    cursor: pointer;
    color: var(--secondary-foreground);
    margin-right: 5px;

    > svg {
        margin-right: -5px;
    }

    ${!isTouchscreenDevice &&
    css`
        &:hover {
            color: var(--foreground);
        }
    `}

    @media (max-width: 768px) {
        margin-right: 0;
    }
`;

type PageHeaderProps = Omit<Props, "placement" | "borders"> & {
    noBurger?: boolean;
    children: Children;
    icon: Children;
};

export const PageHeader = observer(
    ({ children, icon, noBurger, ...props }: PageHeaderProps) => {
        const layout = useApplicationState().layout;
        const visible = layout.getSectionState(SIDEBAR_CHANNELS, true);
        const { pathname } = useLocation();

        return (
            <Header
                {...props}
                palette="primary"
                topBorder={!visible}
                bottomBorder={!pathname.includes("/server")}>
                {!noBurger && <HamburgerAction />}
                <IconContainer
                    onClick={() =>
                        layout.toggleSectionState(SIDEBAR_CHANNELS, true)
                    }>
                    {!isTouchscreenDevice && visible && (
                        <ChevronLeft size={18} />
                    )}
                    {icon}
                    {!isTouchscreenDevice && !visible && (
                        <ChevronRight size={18} />
                    )}
                </IconContainer>
                {children}
            </Header>
        );
    },
);

function toggleSidebar() {
    if (isTouchscreenDevice) {
        getApplicationState().layout.toggleSectionState(SIDEBAR_CHANNELS, true);
        return;
    }
    const el = document.querySelector("#app > div > div > div");
    if (el) el.scrollTo({ behavior: "smooth", left: 0 });
}

export function HamburgerAction() {
    if (!isTouchscreenDevice) return null;

    return (
        <NavButton onClick={toggleSidebar}>
            <Menu size={22} />
        </NavButton>
    );
}

export function BackAction({ onClick }: { onClick?: () => void }) {
    if (!isTouchscreenDevice) return null;

    return (
        <NavButton
            onClick={() => {
                if (onClick) return onClick();
                toggleSidebar();
            }}>
            <ChevronLeft size={24} />
        </NavButton>
    );
}

export const NavButton = styled.button`
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border-radius: var(--borderRadius-xl);
    border: none;
    background: transparent;
    cursor: pointer;
    color: var(--foreground);
    flex-shrink: 0;
    margin-left: -4px;
    transition: background 0.15s cubic-bezier(0.2, 0, 0, 1);

    &:active {
        background: var(--md-sys-color-secondary-container);
        transform: scale(0.92);
    }
`;

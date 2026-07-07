import styled, { css } from "styled-components/macro";

import { isTouchscreenDevice } from "../../lib/isTouchscreenDevice";

export default styled.div`
    height: 100%;
    display: flex;
    user-select: none;
    flex-direction: row;
    align-items: stretch;
    background-color: var(--md-sys-color-surface-container-low);
    overflow: hidden;

    @media (max-width: 768px) {
        ${!isTouchscreenDevice &&
        css`
            width: 100vw;
            position: absolute;
            top: 0;
            left: 0;
            z-index: 100;
        `}
    }
`;

export const GenericSidebarBase = styled.div<{
    mobilePadding?: boolean;
}>`
    height: 100%;
    width: var(--layout-width-channel-sidebar);
    display: flex;
    flex-shrink: 0;
    flex-direction: column;
    background: var(--md-sys-color-surface-container-low);
    border-right: 1px solid rgba(var(--tertiary-foreground-rgb, 0,0,0), 0.08);

    ${(props) =>
        props.mobilePadding &&
        isTouchscreenDevice &&
        css`
            padding-bottom: calc(var(--bottom-navigation-height) + var(--safe-area-bottom));
        `}

    @media (max-width: 768px) {
        width: 100vw;
        max-width: 100vw;
        border-right: none;
    }
`;

export const GenericSidebarList = styled.div`
    padding: 8px;
    flex-grow: 1;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;

    > img {
        width: 100%;
    }

    @media (max-width: 768px) {
        padding: 4px;
        overscroll-behavior-y: contain;
    }
`;

import { Cog } from "@styled-icons/boxicons-solid";
import { observer } from "mobx-react-lite";
import { useHistory } from "react-router-dom";
import { Server } from "revolt.js";
import styled, { css } from "styled-components/macro";

import { IconButton } from "@revoltchat/ui";

import { modalController } from "../../controllers/modals/ModalController";
import { useClient } from "../../controllers/client/ClientController";

interface Props {
    server: Server;
    background?: boolean;
}

const ServerBanner = styled.div<Omit<Props, "server">>`
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;

    background-size: cover;
    background-repeat: norepeat;
    background-position: center center;

    ${(props) =>
        props.background
            ? css`
                  height: 120px;

                  .container {
                      background: linear-gradient(
                          0deg,
                          var(--secondary-background),
                          transparent
                      );
                  }
              `
            : css`
                  background-color: var(--secondary-header);
              `}

    .container {
        height: var(--header-height);

        display: flex;
        align-items: center;
        padding: 0 14px;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        gap: 8px;

        .title {
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            flex-grow: 1;

            cursor: pointer;
            color: var(--foreground);
        }

        @media (max-width: 768px) {
            padding: 0 12px;
            min-height: 48px;
            font-size: 15px;

            .title {
                font-size: 16px;
                font-weight: 700;
            }
        }
    }
`;

export default observer(({ server }: Props) => {
    const history = useHistory();
    const client = useClient();
    const bannerURL = (server as any).generateBannerURL?.({ width: 480 });
    const isOwner = server.owner === client.user?._id;

    return (
        <ServerBanner
            background={typeof bannerURL !== "undefined"}
            style={{
                backgroundImage: bannerURL ? `url('${bannerURL}')` : undefined,
            }}>
            <div className="container">
                <a
                    className="title"
                    onClick={() =>
                        modalController.push({ type: "server_info", server })
                    }>
                    {server.name}
                </a>
                {(isOwner || server.havePermission?.("ManageServer")) && (
                    <IconButton
                        onClick={() =>
                            history.push(`/server/${server._id}/settings`)
                        }>
                        <Cog size={20} />
                    </IconButton>
                )}
            </div>
        </ServerBanner>
    );
});

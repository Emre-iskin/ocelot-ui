import { XCircle } from "@styled-icons/boxicons-regular";
import { observer } from "mobx-react-lite";
import { Virtuoso } from "react-virtuoso";
import { Server } from "revolt.js";

import styles from "./Panes.module.scss";
import { Text } from "preact-i18n";
import { useEffect, useState } from "preact/hooks";

import { IconButton, Preloader } from "@revoltchat/ui";

import UserIcon from "../../../components/common/user/UserIcon";
import { Username } from "../../../components/common/user/UserShort";
import { ChannelName } from "../../../controllers/client/jsx/ChannelName";
import { useClient } from "../../../controllers/client/ClientController";
import { supabase } from "../../../lib/supabase";

interface InnerProps {
    invite: any;
    server: Server;
    removeSelf: () => void;
}

const Inner = observer(({ invite, server, removeSelf }: InnerProps) => {
    const [deleting, setDelete] = useState(false);
    const client = useClient();

    const user = client.users.get(invite.creator);
    const channelId = invite.channel;

    return (
        <div className={styles.invite} data-deleting={deleting}>
            <code>{invite.code || invite._id}</code>
            <span>
                <UserIcon target={user} size={24} />{" "}
                {user ? <Username user={user} showServerIdentity="both" /> : "Unknown"}
            </span>
            <span>
                {channelId ? (
                    (() => { const ch = client.channels.get(channelId); return ch ? <ChannelName channel={ch} prefix /> : "Unknown"; })()
                ) : (
                    <span style={{ opacity: 0.5 }}>—</span>
                )}
            </span>
            <IconButton
                onClick={async () => {
                    setDelete(true);
                    try {
                        await supabase.from("server_invites").delete()
                            .eq("code", invite.code || invite._id);
                        removeSelf();
                    } catch (e) {
                        console.error("Delete invite failed:", e);
                    }
                }}>
                <XCircle size={24} />
            </IconButton>
        </div>
    );
});

interface Props {
    server: Server;
}

export const Invites = observer(({ server }: Props) => {
    const [invites, setInvites] = useState<any[] | undefined>(undefined);

    useEffect(() => {
        async function fetchInvites() {
            try {
                const result = await server.fetchInvites();
                setInvites(result);
            } catch {
                setInvites([]);
            }
        }
        fetchInvites();
    }, [server]);

    return (
        <div className={styles.userList}>
            <div className={styles.subtitle}>
                <span>
                    <Text id="app.settings.server_pages.invites.code" />
                </span>
                <span>
                    <Text id="app.settings.server_pages.invites.invitor" />
                </span>
                <span>
                    <Text id="app.settings.server_pages.invites.channel" />
                </span>
                <span>
                    <Text id="app.settings.server_pages.invites.revoke" />
                </span>
            </div>
            {typeof invites === "undefined" && <Preloader type="ring" />}
            {invites && (
                <div className={styles.virtual}>
                    <Virtuoso
                        totalCount={invites.length}
                        itemContent={(index) => (
                            <Inner
                                key={invites[index]._id || invites[index].code}
                                invite={invites[index]}
                                server={server}
                                removeSelf={() =>
                                    setInvites(
                                        invites.filter(
                                            (x) => (x._id || x.code) !== (invites[index]._id || invites[index].code),
                                        ),
                                    )
                                }
                            />
                        )}
                    />
                </div>
            )}
        </div>
    );
});

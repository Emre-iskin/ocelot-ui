import { XCircle } from "@styled-icons/boxicons-regular";
import { observer } from "mobx-react-lite";
import { Virtuoso } from "react-virtuoso";
import { Server } from "revolt.js";

import styles from "./Panes.module.scss";
import { Text } from "preact-i18n";
import { useEffect, useMemo, useState } from "preact/hooks";

import { IconButton, InputBox, Preloader } from "@revoltchat/ui";

import UserIcon from "../../../components/common/user/UserIcon";
import { supabase } from "../../../lib/supabase";

interface InnerProps {
    ban: any;
    users: Record<string, any>;
    server: Server;
    removeSelf: () => void;
}

const Inner = observer(({ ban, users, server, removeSelf }: InnerProps) => {
    const [deleting, setDelete] = useState(false);
    const user = users[ban._id.user];

    return (
        <div className={styles.ban} data-deleting={deleting}>
            <span>
                <UserIcon attachment={user?.avatar ?? undefined} size={24} />{" "}
                {user?.username ?? "Unknown"}
            </span>
            <div className={styles.reason}>
                {ban.reason ?? (
                    <Text id="app.settings.server_pages.bans.no_reason" />
                )}
            </div>
            <IconButton
                onClick={async () => {
                    setDelete(true);
                    try {
                        await supabase.from("server_bans").delete()
                            .eq("server_id", server._id)
                            .eq("user_id", ban._id.user);
                        removeSelf();
                    } catch (e) {
                        console.error("Unban failed:", e);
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

export const Bans = observer(({ server }: Props) => {
    const [query, setQuery] = useState("");
    const [result, setData] = useState<
        | {
              users: Record<string, any>;
              bans: any[];
          }
        | undefined
    >(undefined);

    useEffect(() => {
        async function fetchBans() {
            try {
                const { data: bans, error } = await supabase
                    .from("server_bans")
                    .select("server_id, user_id, reason, created_at")
                    .eq("server_id", server._id);

                if (error || !bans) {
                    setData({ users: {}, bans: [] });
                    return;
                }

                const users: Record<string, any> = {};
                const userIds = bans.map((b: any) => b.user_id);

                if (userIds.length > 0) {
                    const { data: profiles } = await supabase
                        .from("profiles")
                        .select("user_id, username, discriminator, display_name, avatar")
                        .in("user_id", userIds);

                    for (const p of profiles || []) {
                        users[p.user_id] = {
                            _id: p.user_id,
                            username: p.username,
                            discriminator: p.discriminator,
                            display_name: p.display_name,
                            avatar: p.avatar,
                        };
                    }
                }

                setData({
                    users,
                    bans: bans.map((b: any) => ({
                        _id: { server: b.server_id, user: b.user_id },
                        reason: b.reason,
                        created_at: b.created_at,
                    })),
                });
            } catch {
                setData({ users: {}, bans: [] });
            }
        }

        fetchBans();
    }, [server]);

    const bans = useMemo(() => {
        if (!result) return;

        if (query)
            return result.bans.filter(({ _id }) =>
                result.users[_id.user]?.username?.includes(query),
            );

        return result.bans;
    }, [query, result]);

    return (
        <div className={styles.userList}>
            <InputBox
                placeholder="Search for a specific user..."
                value={query}
                onChange={(e) => setQuery(e.currentTarget.value)}
                palette="secondary"
            />
            <div className={styles.subtitle}>
                <span>
                    <Text id="app.settings.server_pages.bans.user" />
                </span>
                <span className={styles.reason}>
                    <Text id="app.settings.server_pages.bans.reason" />
                </span>
                <span>
                    <Text id="app.settings.server_pages.bans.revoke" />
                </span>
            </div>
            {typeof bans === "undefined" && <Preloader type="ring" />}
            {bans && (
                <div className={styles.virtual}>
                    <Virtuoso
                        totalCount={bans.length}
                        itemContent={(index) => (
                            <Inner
                                key={bans[index]._id.user}
                                server={server}
                                users={result!.users}
                                ban={bans[index]}
                                removeSelf={() => {
                                    setData({
                                        bans: result!.bans.filter(
                                            (y) =>
                                                y._id.user !==
                                                bans[index]._id.user,
                                        ),
                                        users: result!.users,
                                    });
                                }}
                            />
                        )}
                    />
                </div>
            )}
        </div>
    );
});

import { HelpCircle } from "@styled-icons/boxicons-regular";
import relativeTime from "dayjs/plugin/relativeTime";
import { useHistory } from "react-router-dom";
import { decodeTime } from "ulid";

import styles from "./Panes.module.scss";
import { Text } from "preact-i18n";
import { useEffect, useState } from "preact/hooks";

import {
    Preloader,
    Tip,
} from "@revoltchat/ui";

import { dayjs } from "../../../context/Locale";

import { useClient } from "../../../controllers/client/ClientController";
import { modalController } from "../../../controllers/modals/ModalController";

dayjs.extend(relativeTime);

export function Sessions() {
    const client = useClient();
    const deviceId = "current";

    const [sessions, setSessions] = useState<{ _id: string; name: string; created_at: string }[] | undefined>(
        undefined,
    );
    const [attemptingDelete, setDelete] = useState<string[]>([]);
    const history = useHistory();

    function switchPage(to: string) {
        history.replace(`/settings/${to}`);
    }

    useEffect(() => {
        setSessions([
            { _id: "current", name: "Current Session (Ocelot)", created_at: new Date().toISOString() },
        ]);
    }, []);

    if (typeof sessions === "undefined") {
        return (
            <div className={styles.loader}>
                <Preloader type="ring" />
            </div>
        );
    }

    const mapped = sessions.map((session) => {
        return {
            ...session,
            timestamp: session._id === "current" ? Date.now() : (() => { try { return decodeTime(session._id); } catch { return Date.now(); } })(),
        };
    });

    mapped.sort((a, b) => b.timestamp - a.timestamp);

    return (
        <div className={styles.sessions}>
            <h3>
                <Text id="app.settings.pages.sessions.active_sessions" />
            </h3>
            {mapped.map((session) => {
                return (
                    <div
                        key={session._id}
                        className={styles.entry}
                        data-active={session._id === deviceId}
                        data-deleting={
                            attemptingDelete.indexOf(session._id) > -1
                        }>
                        {deviceId === session._id && (
                            <span className={styles.label}>
                                <Text id="app.settings.pages.sessions.this_device" />{" "}
                            </span>
                        )}
                        <div className={styles.session}>
                            <div className={styles.detail}>
                                <svg width={42} height={42} viewBox="0 0 32 32">
                                    <foreignObject
                                        x="0"
                                        y="0"
                                        width="32"
                                        height="32">
                                        <HelpCircle size={32} />
                                    </foreignObject>
                                </svg>
                                <div className={styles.info}>
                                    <input
                                        type="text"
                                        className={styles.name}
                                        value={session.name}
                                        autoComplete="off"
                                        style={{ pointerEvents: "none" }}
                                    />
                                    <span className={styles.time}>
                                        <Text
                                            id="app.settings.pages.sessions.created"
                                            fields={{
                                                time_ago: dayjs(
                                                    session.timestamp,
                                                ).fromNow(),
                                            }}
                                        />
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })}
            <hr />
            <Tip>
                <span>
                    Session management is handled by Supabase Auth. Use Account settings to manage your account.
                </span>
            </Tip>
        </div>
    );
}

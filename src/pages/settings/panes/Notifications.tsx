import { observer } from "mobx-react-lite";

import styles from "./Panes.module.scss";
import { Text } from "preact-i18n";
import { useEffect, useState } from "preact/hooks";

import { Checkbox, Column } from "@revoltchat/ui";

import { subscribeToPush, unsubscribeFromPush, isPushSubscribed, VAPID_PUBLIC_KEY, urlBase64ToUint8Array } from "../../../lib/push";

import { useApplicationState } from "../../../mobx/State";

import { useClient } from "../../../controllers/client/ClientController";
import { modalController } from "../../../controllers/modals/ModalController";

export const Notifications = observer(() => {
    const client = useClient();
    const settings = useApplicationState().settings;
    const [pushEnabled, setPushEnabled] = useState<undefined | boolean>(
        undefined,
    );

    // Load current state of pushManager.
    useEffect(() => {
        isPushSubscribed().then(setPushEnabled);
    }, []);

    return (
        <div className={styles.notifications}>
            <h3>
                <Text id="app.settings.pages.notifications.push_notifications" />
            </h3>
            <Column>
                <Checkbox
                    disabled={!("Notification" in window)}
                    value={settings.get("notifications:desktop", false)!}
                    title={
                        <Text id="app.settings.pages.notifications.enable_desktop" />
                    }
                    description={
                        <Text id="app.settings.pages.notifications.descriptions.enable_desktop" />
                    }
                    onChange={async (desktopEnabled) => {
                        if (desktopEnabled) {
                            const permission =
                                await Notification.requestPermission();

                            if (permission !== "granted") {
                                return modalController.push({
                                    type: "error",
                                    error: "DeniedNotification",
                                });
                            }
                        }

                        settings.set("notifications:desktop", desktopEnabled);
                    }}
                />
                {!window.native && (
                    <Checkbox
                        disabled={typeof pushEnabled === "undefined" || VAPID_PUBLIC_KEY === "YOUR_VAPID_PUBLIC_KEY"}
                        value={pushEnabled ?? false}
                        title={
                            <Text id="app.settings.pages.notifications.enable_push" />
                        }
                        description={
                            VAPID_PUBLIC_KEY === "YOUR_VAPID_PUBLIC_KEY"
                                ? "Push notifications not configured yet (VAPID keys needed)"
                                : <Text id="app.settings.pages.notifications.descriptions.enable_push" />
                        }
                        onChange={async (enabled) => {
                            try {
                                if (enabled) {
                                    const ok = await subscribeToPush();
                                    setPushEnabled(ok);
                                } else {
                                    const ok = await unsubscribeFromPush();
                                    setPushEnabled(!ok ? pushEnabled : false);
                                }
                            } catch (err) {
                                console.error("Failed to toggle push!", err);
                            }
                        }}
                    />
                )}
            </Column>
            <h3>
                <Text id="app.settings.pages.notifications.sounds" />
            </h3>
            <Column>
                {settings.sounds.getState().map(({ id, enabled }) => (
                    <Checkbox
                        key={id}
                        value={enabled}
                        title={
                            <Text
                                id={`app.settings.pages.notifications.sound.${id}`}
                            />
                        }
                        onChange={(enabled) =>
                            settings.sounds.setEnabled(id, enabled)
                        }
                    />
                ))}
            </Column>
        </div>
    );
});

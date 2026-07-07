import styles from "./Panes.module.scss";
import { Text } from "preact-i18n";
import { useEffect, useState } from "preact/hooks";

import { Button, ComboBox, Tip } from "@revoltchat/ui";

import { stopPropagation } from "../../../lib/stopPropagation";

const constraints = { audio: true };

export function Audio() {
    const [mediaStream, setMediaStream] = useState<MediaStream | undefined>(
        undefined,
    );
    const [mediaDevices, setMediaDevices] = useState<
        MediaDeviceInfo[] | undefined
    >(undefined);
    const [permission, setPermission] = useState<PermissionState | undefined>(
        undefined,
    );
    const [error, setError] = useState<DOMException | undefined>(undefined);

    const askOrGetPermission = async () => {
        try {
            const result =
                await navigator.mediaDevices.getUserMedia(constraints);
            setMediaStream(result);
        } catch (err) {
            setError(err as DOMException);
        }

        try {
            const { state } = await navigator.permissions.query({
                // @ts-ignore
                name: "microphone",
            });
            setPermission(state);
        } catch {}
    };

    useEffect(() => {
        return () => {
            if (mediaStream) {
                mediaStream.getTracks().forEach((track) => track.stop());
            }
        };
    }, [mediaStream]);

    useEffect(() => {
        if (!mediaStream) return;
        navigator.mediaDevices.enumerateDevices().then(
            (devices) => setMediaDevices(devices),
            (err) => setError(err as DOMException),
        );
    }, [mediaStream]);

    const handleAskForPermission = (
        ev: JSX.TargetedMouseEvent<HTMLElement>,
    ) => {
        stopPropagation(ev);
        setError(undefined);
        askOrGetPermission();
    };

    return (
        <>
            <div className={styles.audio}>
                <Tip palette="info">
                    <span>
                        Ses ayarları buradan değiştirilebilir. Sesli kanallarda
                        otomatik olarak mikrofonunuz kullanılacaktır.
                    </span>
                </Tip>

                {!permission && (
                    <Tip palette="error">
                        <Text id="app.settings.pages.audio.tip_grant_permission" />
                    </Tip>
                )}

                {error && permission === "prompt" && (
                    <Tip palette="error">
                        <Text id="app.settings.pages.audio.tip_retry" />
                        <a onClick={handleAskForPermission}>
                            <Text id="app.settings.pages.audio.button_retry" />
                        </a>
                        .
                    </Tip>
                )}

                <div className={styles.audioRow}>
                    <div className={styles.select}>
                        <h3>
                            <Text id="app.settings.pages.audio.input_device" />
                        </h3>
                        <div className={styles.audioBox}>
                            <ComboBox
                                value={
                                    window.localStorage.getItem(
                                        "audioInputDevice",
                                    ) ?? 0
                                }
                                onChange={(e) =>
                                    changeAudioDevice(
                                        e.currentTarget.value,
                                        "input",
                                    )
                                }>
                                {mediaDevices
                                    ?.filter(
                                        (device) =>
                                            device.kind === "audioinput",
                                    )
                                    .map((device) => (
                                        <option
                                            value={device.deviceId}
                                            key={device.deviceId}>
                                            {device.label || "Mikrofon"}
                                        </option>
                                    ))}
                            </ComboBox>
                            {!permission && (
                                <Button
                                    compact
                                    onClick={(e: any) =>
                                        handleAskForPermission(e)
                                    }
                                    palette="error">
                                    <Text id="app.settings.pages.audio.button_grant" />
                                </Button>
                            )}
                        </div>
                    </div>
                    <div className={styles.select}>
                        <h3>
                            <Text id="app.settings.pages.audio.output_device" />
                        </h3>
                        <ComboBox
                            value={
                                window.localStorage.getItem(
                                    "audioOutputDevice",
                                ) ?? 0
                            }
                            onChange={(e) =>
                                changeAudioDevice(
                                    e.currentTarget.value,
                                    "output",
                                )
                            }>
                            {mediaDevices
                                ?.filter(
                                    (device) => device.kind === "audiooutput",
                                )
                                .map((device) => (
                                    <option
                                        value={device.deviceId}
                                        key={device.deviceId}>
                                        {device.label || "Hoparlör"}
                                    </option>
                                ))}
                        </ComboBox>
                    </div>
                </div>
            </div>
            <hr />
            <div className={styles.opus} style={{ padding: 12, color: "var(--secondary-foreground)", fontSize: 13 }}>
                Ses codec: Opus (WebRTC)
            </div>
        </>
    );
}

function changeAudioDevice(deviceId: string, deviceType: string) {
    if (deviceType === "input") {
        window.localStorage.setItem("audioInputDevice", deviceId);
    } else if (deviceType === "output") {
        window.localStorage.setItem("audioOutputDevice", deviceId);
    }
}

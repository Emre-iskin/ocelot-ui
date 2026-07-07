import { observer } from "mobx-react-lite";
import { useEffect, useRef, useState } from "react";
import {
    Microphone,
    MicrophoneOff,
    Phone,
    Video,
    Tv,
    VolumeFull,
    VolumeMute,
} from "@styled-icons/boxicons-solid";
import { Wifi } from "@styled-icons/boxicons-regular";
import styled, { css, keyframes } from "styled-components/macro";

import { voiceCallService } from "../../../lib/voice/VoiceCallService";
import { supabase } from "../../../lib/supabase";
import { useClient } from "../../../controllers/client/ClientController";

const ringPulse = keyframes`
    0% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.4); }
    70% { box-shadow: 0 0 0 12px rgba(59, 130, 246, 0); }
    100% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0); }
`;

const CallPanel = styled.div`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex: 0 0 55%;
    min-height: 300px;
    background: var(--primary-background);
    position: relative;
    border-bottom: 1px solid var(--background);
`;

const UserInfo = styled.div`
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    margin-bottom: 32px;
`;

const AvatarContainer = styled.div`
    position: relative;
    width: 120px;
    height: 120px;
`;

const AvatarRing = styled.div<{ $connected: boolean }>`
    position: absolute;
    inset: -4px;
    border-radius: 50%;
    border: 3px solid ${(p) => (p.$connected ? "var(--accent)" : "var(--secondary-foreground)")};
    ${(p) => p.$connected && css`animation: ${ringPulse} 2s ease-in-out infinite;`}
`;

const Avatar = styled.div`
    width: 120px;
    height: 120px;
    border-radius: 50%;
    background: var(--secondary-background);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    position: relative;
    z-index: 1;

    img { width: 100%; height: 100%; object-fit: cover; }
`;

const UserName = styled.div`
    font-size: 20px;
    font-weight: 600;
    color: var(--foreground);
`;

const StatusRow = styled.div`
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
    color: var(--secondary-foreground);
`;

const DurationText = styled.span`
    font-variant-numeric: tabular-nums;
`;

const Controls = styled.div`
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px 24px;
    gap: 12px;
    background: linear-gradient(transparent, rgba(0,0,0,0.3));
`;

const ControlGroup = styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
`;

const ControlButton = styled.button<{ $variant?: "default" | "danger" | "active" | "coming-soon" }>`
    width: 48px;
    height: 48px;
    border-radius: 50%;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.15s ease;
    color: white;
    position: relative;

    ${(p) => {
        switch (p.$variant) {
            case "danger":
                return css`
                    background: #da373c;
                    &:hover { background: #c22b2b; transform: scale(1.05); }
                `;
            case "active":
                return css`
                    background: var(--accent);
                    &:hover { opacity: 0.9; }
                `;
            case "coming-soon":
                return css`
                    background: var(--tertiary-background);
                    color: var(--foreground);
                    opacity: 0.5;
                    cursor: default;
                    &:hover { opacity: 0.6; }
                `;
            default:
                return css`
                    background: var(--tertiary-background);
                    color: var(--foreground);
                    &:hover { background: var(--secondary-background); }
                `;
        }
    }}
`;

const Tooltip = styled.div<{ $visible: boolean }>`
    position: absolute;
    bottom: calc(100% + 8px);
    left: 50%;
    transform: translateX(-50%);
    padding: 4px 10px;
    border-radius: 6px;
    background: var(--tertiary-background);
    color: var(--foreground);
    font-size: 12px;
    white-space: nowrap;
    pointer-events: none;
    opacity: ${(p) => (p.$visible ? 1 : 0)};
    transition: opacity 0.15s ease;
    z-index: 10;
`;

export const VoiceCallOverlay = observer(() => {
    const client = useClient();
    const audioRef = useRef<HTMLAudioElement>(null);
    const [remoteName, setRemoteName] = useState("Arama");
    const [remoteAvatar, setRemoteAvatar] = useState<string | undefined>();
    const [hoveredBtn, setHoveredBtn] = useState<string | null>(null);
    const [toast, setToast] = useState<string | null>(null);

    const callInfo = voiceCallService.callInfo;
    const status = voiceCallService.status;

    useEffect(() => {
        if (!callInfo) return;
        const userId = client.currentUser?.id;
        const remoteUserId = callInfo.callerId === userId
            ? callInfo.calleeId
            : callInfo.callerId;

        supabase
            .from("profiles")
            .select("username, display_name, avatar")
            .eq("user_id", remoteUserId)
            .single()
            .then(({ data }) => {
                if (data) {
                    setRemoteName(data.display_name || data.username || "Unknown");
                    setRemoteAvatar(data.avatar || undefined);
                }
            });
    }, [callInfo?.id]);

    useEffect(() => {
        if (audioRef.current && voiceCallService.remoteStream) {
            audioRef.current.srcObject = voiceCallService.remoteStream;
        }
    }, [voiceCallService.remoteStream]);

    const showToast = (msg: string) => {
        setToast(msg);
        setTimeout(() => setToast(null), 2000);
    };

    if (status === "idle") return null;

    let statusLabel = "";
    switch (status) {
        case "outgoing": statusLabel = "Aranıyor..."; break;
        case "ringing": statusLabel = "Gelen arama..."; break;
        case "connecting": statusLabel = "Bağlanıyor..."; break;
        case "connected": statusLabel = ""; break;
        case "ended": statusLabel = "Arama sona erdi"; break;
    }

    const isConnected = status === "connected";

    return (
        <CallPanel>
            <audio ref={audioRef} autoPlay playsInline />

            {toast && (
                <div style={{
                    position: "absolute",
                    top: 16,
                    left: "50%",
                    transform: "translateX(-50%)",
                    padding: "8px 16px",
                    borderRadius: 8,
                    background: "var(--tertiary-background)",
                    color: "var(--foreground)",
                    fontSize: 13,
                    zIndex: 20,
                    boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                }}>
                    {toast}
                </div>
            )}

            <UserInfo>
                <AvatarContainer>
                    <AvatarRing $connected={isConnected} />
                    <Avatar>
                        {remoteAvatar ? (
                            <img src={remoteAvatar} alt="" />
                        ) : (
                            <Phone size={40} color="var(--secondary-foreground)" />
                        )}
                    </Avatar>
                </AvatarContainer>
                <UserName>{remoteName}</UserName>
                <StatusRow>
                    {isConnected ? (
                        <>
                            <Wifi size={16} />
                            <DurationText>{voiceCallService.formatDuration()}</DurationText>
                        </>
                    ) : (
                        <span>{statusLabel}</span>
                    )}
                </StatusRow>
            </UserInfo>

            <Controls>
                <ControlGroup>
                    <ControlButton
                        $variant={voiceCallService.isMuted ? "active" : "default"}
                        onClick={() => voiceCallService.toggleMute()}
                        onMouseEnter={() => setHoveredBtn("mute")}
                        onMouseLeave={() => setHoveredBtn(null)}>
                        <Tooltip $visible={hoveredBtn === "mute"}>
                            {voiceCallService.isMuted ? "Mikrofonu aç" : "Mikrofonu kapat"}
                        </Tooltip>
                        {voiceCallService.isMuted ? <MicrophoneOff size={22} /> : <Microphone size={22} />}
                    </ControlButton>
                    <ControlButton
                        $variant={voiceCallService.isDeafened ? "active" : "default"}
                        onClick={() => voiceCallService.toggleDeafen()}
                        onMouseEnter={() => setHoveredBtn("deafen")}
                        onMouseLeave={() => setHoveredBtn(null)}>
                        <Tooltip $visible={hoveredBtn === "deafen"}>
                            {voiceCallService.isDeafened ? "Sesi aç" : "Sesi kapat"}
                        </Tooltip>
                        {voiceCallService.isDeafened ? <VolumeMute size={22} /> : <VolumeFull size={22} />}
                    </ControlButton>
                    <ControlButton
                        $variant={voiceCallService.isCameraOn ? "active" : undefined}
                        onClick={() => voiceCallService.toggleCamera()}
                        onMouseEnter={() => setHoveredBtn("video")}
                        onMouseLeave={() => setHoveredBtn(null)}>
                        <Tooltip $visible={hoveredBtn === "video"}>{voiceCallService.isCameraOn ? "Kamerayi kapat" : "Kamerayi ac"}</Tooltip>
                        <Video size={22} />
                    </ControlButton>
                    <ControlButton
                        $variant="coming-soon"
                        onClick={() => showToast("Yakında gelecek!")}
                        onMouseEnter={() => setHoveredBtn("screen")}
                        onMouseLeave={() => setHoveredBtn(null)}>
                        <Tooltip $visible={hoveredBtn === "screen"}>Ekran paylaşımı (Yakında)</Tooltip>
                        <Tv size={22} />
                    </ControlButton>
                    <ControlButton
                        $variant="danger"
                        onClick={() => voiceCallService.endCall()}
                        onMouseEnter={() => setHoveredBtn("end")}
                        onMouseLeave={() => setHoveredBtn(null)}>
                        <Tooltip $visible={hoveredBtn === "end"}>Aramayı sonlandır</Tooltip>
                        <Phone size={22} />
                    </ControlButton>
                </ControlGroup>
            </Controls>
        </CallPanel>
    );
});

export default VoiceCallOverlay;

import { observer } from "mobx-react-lite";
import { useEffect, useState } from "react";
import { Phone, PhoneOff } from "@styled-icons/boxicons-solid";
import styled, { css, keyframes } from "styled-components/macro";

import { voiceCallService } from "../../../lib/voice/VoiceCallService";

const fadeIn = keyframes`
    from { opacity: 0; }
    to { opacity: 1; }
`;

const slideUp = keyframes`
    from { opacity: 0; transform: translateY(30px) scale(0.95); }
    to { opacity: 1; transform: translateY(0) scale(1); }
`;

const pulse = keyframes`
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.08); }
`;

const Backdrop = styled.div`
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.7);
    backdrop-filter: blur(4px);
    z-index: 99999;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding-bottom: 80px;
    animation: ${fadeIn} 0.2s ease;
`;

const Modal = styled.div`
    background: var(--secondary-background);
    border: 1px solid var(--tertiary-foreground);
    border-radius: 16px;
    padding: 32px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
    min-width: 320px;
    box-shadow: 0 12px 48px rgba(0, 0, 0, 0.5);
    animation: ${slideUp} 0.3s ease;
`;

const CallerAvatarWrap = styled.div`
    position: relative;
    width: 88px;
    height: 88px;
`;

const CallerAvatarRing = styled.div`
    position: absolute;
    inset: -4px;
    border-radius: 50%;
    border: 3px solid var(--accent);
    animation: ${pulse} 2s ease-in-out infinite;
`;

const CallerAvatar = styled.div`
    width: 88px;
    height: 88px;
    border-radius: 50%;
    background: var(--primary-background);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    position: relative;
    z-index: 1;

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }
`;

const CallerName = styled.div`
    font-size: 22px;
    font-weight: 700;
    color: var(--foreground);
`;

const CallLabel = styled.div`
    font-size: 14px;
    color: var(--secondary-foreground);
`;

const ButtonRow = styled.div`
    display: flex;
    gap: 32px;
    margin-top: 8px;
`;

const BigButton = styled.button<{ $variant: "accept" | "reject" }>`
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    border: none;
    border-radius: 50%;
    cursor: pointer;
    transition: all 0.2s ease;
    width: 64px;
    height: 64px;
    color: white;

    ${(p) =>
        p.$variant === "accept"
            ? css`
                background: #23a55a;
                &:hover { background: #1a8c47; transform: scale(1.05); }
            `
            : css`
                background: #da373c;
                &:hover { background: #c22b2b; transform: scale(1.05); }
            `}
`;

const ButtonLabel = styled.span`
    font-size: 11px;
    font-weight: 500;
    color: var(--secondary-foreground);
`;

interface IncomingCallModalProps {
    callId: string;
    callerName: string;
    callerAvatar?: string;
    onAccept: () => void;
    onReject: () => void;
}

export const IncomingCallModal = observer(({
    callId,
    callerName,
    callerAvatar,
    onAccept,
    onReject,
}: IncomingCallModalProps) => {
    const [countdown, setCountdown] = useState(30);

    useEffect(() => {
        const timer = setInterval(() => {
            setCountdown((c) => {
                if (c <= 1) {
                    onReject();
                    return 0;
                }
                return c - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [callId, onReject]);

    return (
        <Backdrop onClick={onReject}>
            <Modal onClick={(e) => e.stopPropagation()}>
                <CallerAvatarWrap>
                    <CallerAvatarRing />
                    <CallerAvatar>
                        {callerAvatar ? (
                            <img src={callerAvatar} alt="" />
                        ) : (
                            <Phone size={36} color="var(--secondary-foreground)" />
                        )}
                    </CallerAvatar>
                </CallerAvatarWrap>
                <CallerName>{callerName}</CallerName>
                <CallLabel>Seni arıyor... ({countdown}s)</CallLabel>
                <ButtonRow>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                        <BigButton $variant="reject" onClick={onReject}>
                            <PhoneOff size={26} />
                        </BigButton>
                        <ButtonLabel>Reddet</ButtonLabel>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                        <BigButton $variant="accept" onClick={onAccept}>
                            <Phone size={26} />
                        </BigButton>
                        <ButtonLabel>Kabul et</ButtonLabel>
                    </div>
                </ButtonRow>
            </Modal>
        </Backdrop>
    );
});

export default IncomingCallModal;

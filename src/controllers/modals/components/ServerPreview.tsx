import { observer } from "mobx-react-lite";
import { useState, useEffect } from "preact/hooks";
import { useHistory } from "react-router-dom";
import styled, { css, keyframes } from "styled-components/macro";
import { Group } from "@styled-icons/boxicons-solid";

import { supabase } from "../../../lib/supabase";
import { clientController } from "../../client/ClientController";

import { ModalProps } from "../types";

const fadeIn = keyframes`
    from { opacity: 0; transform: scale(0.95); }
    to { opacity: 1; transform: scale(1); }
`;

const Overlay = styled.div`
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.7);
    backdrop-filter: blur(8px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    animation: ${fadeIn} 0.2s ease;
`;

const ModalCard = styled.div`
    background: #1a1a2e;
    border-radius: 16px;
    padding: 32px;
    width: 380px;
    max-width: 90vw;
    text-align: center;
    color: white;
    box-shadow: 0 16px 48px rgba(0, 0, 0, 0.4);
    animation: ${fadeIn} 0.2s ease;
`;

const ServerIconLarge = styled.div<{ url?: string; color?: string }>`
    width: 72px;
    height: 72px;
    border-radius: 20px;
    margin: 0 auto 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 28px;
    font-weight: 700;
    background: ${(props) =>
        props.url
            ? `url(${props.url}) center/cover`
            : props.color || "#5865F2"};
    border: none;
`;

const ServerTitle = styled.h2`
    margin: 0 0 4px;
    font-size: 22px;
    font-weight: 700;
`;

const ServerTagline = styled.p`
    margin: 0 0 16px;
    font-size: 13px;
    color: rgba(255, 255, 255, 0.5);
`;

const Stats = styled.div`
    display: flex;
    justify-content: center;
    gap: 24px;
    margin-bottom: 24px;
`;

const Stat = styled.div`
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
    color: rgba(255, 255, 255, 0.7);
`;

const GreenDot = styled.span`
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #43b581;
    display: inline-block;
`;

const GreyDot = styled.span`
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.3);
    display: inline-block;
`;

const Buttons = styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
`;

const JoinButton = styled.button`
    width: 100%;
    padding: 12px;
    border: none;
    border-radius: 8px;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
    background: #5865f2;
    color: white;
    transition: background 0.15s;

    &:hover {
        background: #4752c4;
    }

    &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }
`;

const PreviewButton = styled.button`
    width: 100%;
    padding: 12px;
    border: none;
    border-radius: 8px;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
    background: rgba(255, 255, 255, 0.08);
    color: rgba(255, 255, 255, 0.7);
    transition: background 0.15s;

    &:hover {
        background: rgba(255, 255, 255, 0.12);
        color: white;
    }
`;

const COLORS = ["#5865F2", "#57F287", "#FEE75C", "#EB459E", "#ED4245", "#FF6B6B", "#4ECDC4", "#45B7D1"];

function getColor(id: string) {
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
        hash = id.charCodeAt(i) + ((hash << 5) - hash);
    }
    return COLORS[Math.abs(hash) % COLORS.length];
}

export default observer(function ServerPreview(
    props: ModalProps<"server_preview">,
) {
    const history = useHistory();
    const { serverData } = props as any;
    const [memberCount, setMemberCount] = useState(0);
    const [onlineCount, setOnlineCount] = useState(0);
    const [joining, setJoining] = useState(false);
    const [alreadyMember, setAlreadyMember] = useState(false);

    useEffect(() => {
        loadCounts();
    }, []);

    async function loadCounts() {
        setMemberCount(serverData.member_count || 0);

        try {
            const { data: members } = await supabase
                .from("server_members")
                .select("user_id", { count: "exact", head: true })
                .eq("server_id", serverData.id);

            if (members) {
                const userIds = members.map((m: any) => m.user_id);
                if (userIds.length > 0) {
                    const { count } = await supabase
                        .from("user_presence")
                        .select("user_id", { count: "exact", head: true })
                        .eq("online", true)
                        .in("user_id", userIds);
                    setOnlineCount(count || 0);
                }
            }
        } catch {
            // RLS may block — that's ok, show 0
        }

        const client = clientController.getAvailableClient();
        if (client && client.servers.has(serverData.id)) {
            setAlreadyMember(true);
        }
    }

    async function handleJoin() {
        setJoining(true);
        try {
            const client = clientController.getAvailableClient();
            if (!client?.currentUser) {
                history.push("/");
                props.onClose();
                return;
            }
            await client.joinServer(serverData.id);
            props.onClose();
            history.push(`/server/${serverData.id}`);
        } catch (e) {
            console.error("[ServerPreview] join failed:", e);
        } finally {
            setJoining(false);
        }
    }

    function handlePreview() {
        props.onClose();
        history.push(`/preview/${serverData.id}`);
    }

    const iconUrl = serverData.icon
        ? (serverData.icon.startsWith("http") ? serverData.icon : `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/icons/${serverData.icon}`)
        : `${window.location.origin}/assets_default/logo.jpg`;

    return (
        <Overlay
            onClick={(e) => {
                if (e.target === e.currentTarget) props.onClose();
            }}
        >
            <ModalCard>
                <ServerIconLarge url={iconUrl} color={getColor(serverData.id)}>
                    {!serverData.icon ? serverData.name?.charAt(0) : ""}
                </ServerIconLarge>
                <ServerTitle>{serverData.name}</ServerTitle>
                <ServerTagline>
                    {serverData.description || "You've been invited to join"}
                </ServerTagline>
                <Stats>
                    <Stat>
                        <GreenDot />
                        {onlineCount.toLocaleString()} Online
                    </Stat>
                    <Stat>
                        <GreyDot />
                        {memberCount.toLocaleString()} Members
                    </Stat>
                </Stats>
                <Buttons>
                    <JoinButton onClick={handleJoin} disabled={joining || alreadyMember}>
                        {alreadyMember ? "Already a Member" : joining ? "Joining..." : "Accept Invite"}
                    </JoinButton>
                    <PreviewButton onClick={handlePreview}>
                        Preview
                    </PreviewButton>
                </Buttons>
            </ModalCard>
        </Overlay>
    );
});

import { Text } from "preact-i18n";
import styled from "styled-components/macro";
import { useState } from "preact/hooks";

import { Modal } from "@revoltchat/ui";

import UserIcon from "../../../components/common/user/UserIcon";
import { useClient } from "../../../controllers/client/ClientController";
import { getCachedSession } from "../../../lib/supabase";
import { supabase } from "../../../lib/supabase/client";
import { ModalProps } from "../types";

const Container = styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
`;

const RequestItem = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border-radius: 8px;
    background: rgba(var(--primary-header-rgb), 0.05);

    &:hover {
        background: rgba(var(--primary-header-rgb), 0.1);
    }
`;

const RequestInfo = styled.div`
    flex: 1;
    min-width: 0;
`;

const RequestName = styled.div`
    font-size: 15px;
    font-weight: 600;
    color: var(--foreground);
`;

const RequestUsername = styled.div`
    font-size: 12px;
    color: var(--secondary-foreground);
`;

const ButtonGroup = styled.div`
    display: flex;
    gap: 8px;
`;

const AcceptButton = styled.button`
    padding: 6px 14px;
    border-radius: 16px;
    border: none;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    background: var(--success, #43b581);
    color: white;

    &:hover {
        opacity: 0.9;
    }
`;

const RejectButton = styled.button`
    padding: 6px 14px;
    border-radius: 16px;
    border: none;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    background: rgba(var(--primary-header-rgb), 0.3);
    color: var(--foreground);

    &:hover {
        opacity: 0.8;
    }
`;

export default function PendingFriendRequests({
    users,
    ...props
}: ModalProps<"pending_friend_requests">) {
    const client = useClient();
    const [processing, setProcessing] = useState<string | null>(null);

    const acceptRequest = async (userId: string) => {
        setProcessing(userId);
        try {
            const session = getCachedSession();
            if (!session) return;

            const { data: friendRow } = await supabase
                .from("friends")
                .select("id")
                .eq("requester_id", userId)
                .eq("addressee_id", session.user.id)
                .eq("status", "pending")
                .single();

            if (friendRow) {
                await supabase
                    .from("friends")
                    .update({ status: "accepted" })
                    .eq("id", friendRow.id);

                await supabase.rpc("add_friend", {
                    user1_id: session.user.id,
                    user2_id: userId,
                });

                await client.refreshFriendshipState();
            }
        } catch (e) {
            console.error("Failed to accept:", e);
        }
        setProcessing(null);
    };

    const rejectRequest = async (userId: string) => {
        setProcessing(userId);
        try {
            const session = getCachedSession();
            if (!session) return;

            const { data: friendRow } = await supabase
                .from("friends")
                .select("id")
                .eq("requester_id", userId)
                .eq("addressee_id", session.user.id)
                .eq("status", "pending")
                .single();

            if (friendRow) {
                await supabase
                    .from("friends")
                    .delete()
                    .eq("id", friendRow.id);

                await client.refreshFriendshipState();
            }
        } catch (e) {
            console.error("Failed to reject:", e);
        }
        setProcessing(null);
    };

    return (
        <Modal {...props} title={<Text id="app.special.friends.pending" />}>
            <Container>
                {users.map((user) => {
                    if (!user) return null;
                    const isProcessing = processing === user._id;

                    return (
                        <RequestItem key={user._id}>
                            <UserIcon target={user} size={40} showStatus={false} />
                            <RequestInfo>
                                <RequestName>
                                    {user.display_name || user.username}
                                </RequestName>
                                <RequestUsername>
                                    @{user.username}#{user.discriminator}
                                </RequestUsername>
                            </RequestInfo>
                            <ButtonGroup>
                                <AcceptButton
                                    onClick={() => acceptRequest(user._id)}
                                    disabled={isProcessing}>
                                    Kabul Et
                                </AcceptButton>
                                <RejectButton
                                    onClick={() => rejectRequest(user._id)}
                                    disabled={isProcessing}>
                                    Reddet
                                </RejectButton>
                            </ButtonGroup>
                        </RequestItem>
                    );
                })}
            </Container>
        </Modal>
    );
}

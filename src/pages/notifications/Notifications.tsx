import styled from "styled-components/macro";
import { observer } from "mobx-react-lite";
import { useHistory } from "react-router";
import { Bell } from "@styled-icons/boxicons-solid";

import { useClient } from "../../controllers/client/ClientController";
import UserIcon from "../../components/common/user/UserIcon";
import { useState, useEffect } from "preact/hooks";
import { supabase } from "../../lib/supabase/client";
import { getCachedSession } from "../../lib/supabase";

const Container = styled.div`
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--primary-background);
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
`;

const Header = styled.div`
    padding: 16px;
    padding-top: calc(16px + var(--safe-area-top));
    font-size: 20px;
    font-weight: 700;
    color: var(--foreground);
    background: var(--primary-background);
    border-bottom: 1px solid rgba(var(--primary-header-rgb), 0.1);
`;

const Section = styled.div`
    padding: 12px 16px 4px;
`;

const SectionTitle = styled.div`
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--secondary-foreground);
    margin-bottom: 8px;
`;

const Empty = styled.div`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 60px 24px;
    color: var(--secondary-foreground);
    text-align: center;
    gap: 12px;
`;

const EmptyIcon = styled.div`
    width: 80px;
    height: 80px;
    border-radius: 50%;
    background: rgba(var(--primary-header-rgb), 0.3);
    display: flex;
    align-items: center;
    justify-content: center;

    svg {
        width: 36px;
        height: 36px;
        color: var(--secondary-foreground);
    }
`;

const EmptyText = styled.div`
    font-size: 16px;
    font-weight: 600;
    color: var(--foreground);
`;

const EmptySubtext = styled.div`
    font-size: 14px;
    color: var(--secondary-foreground);
    line-height: 1.4;
`;

const FriendRequestItem = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 16px;
    min-height: 48px;

    &:active {
        background: rgba(var(--primary-header-rgb), 0.1);
    }
`;

const FriendRequestInfo = styled.div`
    flex: 1;
    min-width: 0;
`;

const FriendRequestName = styled.div`
    font-size: 15px;
    font-weight: 600;
    color: var(--foreground);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
`;

const FriendRequestSub = styled.div`
    font-size: 13px;
    color: var(--secondary-foreground);
`;

const Button = styled.button<{ primary?: boolean }>`
    padding: 6px 16px;
    border-radius: 20px;
    border: none;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    min-height: 32px;
    background: ${(props) =>
        props.primary ? "var(--accent)" : "rgba(var(--primary-header-rgb), 0.3)"};
    color: ${(props) => (props.primary ? "white" : "var(--foreground)")};

    &:active {
        opacity: 0.8;
    }
`;

export default observer(() => {
    const client = useClient();
    const history = useHistory();
    const [incomingRequests, setIncomingRequests] = useState<any[]>([]);
    const [outgoingRequests, setOutgoingRequests] = useState<any[]>([]);

    useEffect(() => {
        loadFriendRequests();

        const channel = supabase
            .channel("friend-requests-realtime")
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "friends" },
                () => {
                    loadFriendRequests();
                },
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, []);

    const loadFriendRequests = async () => {
        try {
            const session = getCachedSession();
            if (!session) return;

            const userId = session.user.id;

            const { data: incoming } = await supabase
                .from("friends")
                .select("id, requester_id, addressee_id, status, created_at")
                .eq("addressee_id", userId)
                .eq("status", "pending");

            const { data: outgoing } = await supabase
                .from("friends")
                .select("id, requester_id, addressee_id, status, created_at")
                .eq("requester_id", userId)
                .eq("status", "pending");

            if (incoming && incoming.length > 0) {
                const userIds = incoming.map((r: any) => r.requester_id);
                const { data: profiles } = await supabase
                    .from("profiles")
                    .select("user_id, username, discriminator, display_name, avatar")
                    .in("user_id", userIds);

                const enriched = incoming.map((r: any) => ({
                    ...r,
                    profile: profiles?.find((p: any) => p.user_id === r.requester_id),
                }));
                setIncomingRequests(enriched);
            } else {
                setIncomingRequests([]);
            }

            if (outgoing && outgoing.length > 0) {
                const userIds = outgoing.map((r: any) => r.addressee_id);
                const { data: profiles } = await supabase
                    .from("profiles")
                    .select("user_id, username, discriminator, display_name, avatar")
                    .in("user_id", userIds);

                const enriched = outgoing.map((r: any) => ({
                    ...r,
                    profile: profiles?.find((p: any) => p.user_id === r.addressee_id),
                }));
                setOutgoingRequests(enriched);
            } else {
                setOutgoingRequests([]);
            }
        } catch (e) {
            console.error("Failed to load friend requests:", e);
        }
    };

    const acceptRequest = async (requestId: string) => {
        try {
            const session = getCachedSession();
            if (!session) return;

            const requesterId = incomingRequests.find((r) => r.id === requestId)?.requester_id;

            await supabase
                .from("friends")
                .update({ status: "accepted" })
                .eq("id", requestId);

            await supabase.rpc("add_friend", {
                user1_id: session.user.id,
                user2_id: requesterId,
            });

            loadFriendRequests();
        } catch (e) {
            console.error("Failed to accept request:", e);
        }
    };

    const declineRequest = async (requestId: string) => {
        try {
            await supabase
                .from("friends")
                .update({ status: "declined" })
                .eq("id", requestId);

            loadFriendRequests();
        } catch (e) {
            console.error("Failed to decline request:", e);
        }
    };

    const cancelRequest = async (requestId: string) => {
        try {
            await supabase
                .from("friends")
                .delete()
                .eq("id", requestId);

            loadFriendRequests();
        } catch (e) {
            console.error("Failed to cancel request:", e);
        }
    };

    return (
        <Container>
            <Header>Bildirimler</Header>

            {incomingRequests.length > 0 && (
                <>
                    <Section>
                        <SectionTitle>Gelen Arkadaslik Istekleri</SectionTitle>
                    </Section>
                    {incomingRequests.map((req) => (
                        <FriendRequestItem key={req.id}>
                            <UserIcon
                                target={{
                                    _id: req.requester_id,
                                    username: req.profile?.username || "Unknown",
                                    avatar: req.profile?.avatar ? { _id: req.profile.avatar } : undefined,
                                }}
                                size={40}
                                showStatus={false}
                            />
                            <FriendRequestInfo>
                                <FriendRequestName>
                                    {req.profile?.display_name || req.profile?.username || "Unknown"}
                                </FriendRequestName>
                                <FriendRequestSub>@{req.profile?.username}#{req.profile?.discriminator}</FriendRequestSub>
                            </FriendRequestInfo>
                            <Button primary onClick={() => acceptRequest(req.id)}>
                                Kabul Et
                            </Button>
                            <Button onClick={() => declineRequest(req.id)}>
                                Reddet
                            </Button>
                        </FriendRequestItem>
                    ))}
                </>
            )}

            {outgoingRequests.length > 0 && (
                <>
                    <Section>
                        <SectionTitle>Giden Arkadaslik Istekleri</SectionTitle>
                    </Section>
                    {outgoingRequests.map((req) => (
                        <FriendRequestItem key={req.id}>
                            <UserIcon
                                target={{
                                    _id: req.addressee_id,
                                    username: req.profile?.username || "Unknown",
                                    avatar: req.profile?.avatar ? { _id: req.profile.avatar } : undefined,
                                }}
                                size={40}
                                showStatus={false}
                            />
                            <FriendRequestInfo>
                                <FriendRequestName>
                                    {req.profile?.display_name || req.profile?.username || "Unknown"}
                                </FriendRequestName>
                                <FriendRequestSub>Bekleniyor...</FriendRequestSub>
                            </FriendRequestInfo>
                            <Button onClick={() => cancelRequest(req.id)}>
                                Iptal Et
                            </Button>
                        </FriendRequestItem>
                    ))}
                </>
            )}

            {incomingRequests.length === 0 && outgoingRequests.length === 0 && (
                <Empty>
                    <EmptyIcon>
                        <Bell size={36} />
                    </EmptyIcon>
                    <EmptyText>Henuz bir bildirimin yok</EmptyText>
                    <EmptySubtext>
                        Arkadaslik istekleri ve mesaj bildirimleri burada gorunecek.
                    </EmptySubtext>
                </Empty>
            )}
        </Container>
    );
});

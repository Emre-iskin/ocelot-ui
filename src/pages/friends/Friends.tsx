import { ChevronRight } from "@styled-icons/boxicons-regular";
import { UserDetail, MessageAdd, UserPlus } from "@styled-icons/boxicons-solid";
import { observer } from "mobx-react-lite";
import { User } from "revolt.js";

import styles from "./Friend.module.scss";
import classNames from "classnames";
import { Text } from "preact-i18n";

import { IconButton } from "@revoltchat/ui";
import styled from "styled-components/macro";

import { TextReact } from "../../lib/i18n";
import { isTouchscreenDevice } from "../../lib/isTouchscreenDevice";
import { supabase } from "../../lib/supabase/client";
import { getCachedSession } from "../../lib/supabase";

import CollapsibleSection from "../../components/common/CollapsibleSection";
import Tooltip from "../../components/common/Tooltip";
import UserIcon from "../../components/common/user/UserIcon";
import { PageHeader } from "../../components/ui/Header";
import { useClient } from "../../controllers/client/ClientController";
import { modalController } from "../../controllers/modals/ModalController";
import { Friend } from "./Friend";
import { useState, useEffect } from "preact/hooks";

const FriendRequestSection = styled.div`
    margin: 0 10px 12px;
    border-radius: var(--border-radius);
    background: var(--secondary-background);
    overflow: hidden;
`;

const FriendRequestHeader = styled.div`
    padding: 12px 16px;
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--secondary-foreground);
    border-bottom: 1px solid rgba(var(--primary-header-rgb), 0.1);
    display: flex;
    align-items: center;
    gap: 8px;
`;

const FriendRequestItem = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 16px;
    min-height: 56px;
    border-bottom: 1px solid rgba(var(--primary-header-rgb), 0.05);

    &:last-child {
        border-bottom: none;
    }

    @media (max-width: 768px) {
        padding: 10px 12px;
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

const FriendRequestTime = styled.div`
    font-size: 12px;
    color: var(--secondary-foreground);
`;

const AcceptButton = styled.button`
    padding: 6px 16px;
    border-radius: 20px;
    border: none;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    min-height: 32px;
    background: var(--success, #43b581);
    color: white;
    transition: opacity 0.15s;

    &:hover {
        opacity: 0.9;
    }

    &:active {
        transform: scale(0.97);
    }
`;

const RejectButton = styled.button`
    padding: 6px 16px;
    border-radius: 20px;
    border: none;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    min-height: 32px;
    background: rgba(var(--primary-header-rgb), 0.3);
    color: var(--foreground);
    transition: opacity 0.15s;

    &:hover {
        opacity: 0.8;
    }

    &:active {
        transform: scale(0.97);
    }
`;

const EmptyRequests = styled.div`
    padding: 24px;
    text-align: center;
    color: var(--secondary-foreground);
    font-size: 14px;
`;

export default observer(() => {
    const client = useClient();
    const users = [...client.users.values()];
    users.sort((a, b) => a.username.localeCompare(b.username));

    const friends = users.filter((x) => x.relationship === "Friend");
    const incoming = users.filter((x) => x.relationship === "Incoming");
    const outgoing = users.filter((x) => x.relationship === "Outgoing");

    const [incomingProfiles, setIncomingProfiles] = useState<Map<string, any>>(new Map());

    // Load profiles for incoming requests
    useEffect(() => {
        const loadProfiles = async () => {
            if (incoming.length === 0) {
                setIncomingProfiles(new Map());
                return;
            }

            const ids = incoming.map((u) => u._id);
            const { data } = await supabase
                .from("profiles")
                .select("user_id, username, discriminator, display_name, avatar")
                .in("user_id", ids);

            if (data) {
                const map = new Map<string, any>();
                for (const p of data) {
                    map.set(p.user_id, p);
                }
                setIncomingProfiles(map);
            }
        };

        loadProfiles();
    }, [incoming.length]);

    // Realtime subscription for friend requests
    useEffect(() => {
        const channel = supabase
            .channel("friends-page-realtime")
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "friends" },
                () => {
                    // Refresh friendship state when any change happens
                    client.refreshFriendshipState();
                },
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, []);

    const acceptRequest = async (userId: string) => {
        try {
            const session = getCachedSession();
            if (!session) return;

            // Find the friend row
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

                // Refresh friend state
                await client.refreshFriendshipState();
            }
        } catch (e) {
            console.error("Failed to accept request:", e);
        }
    };

    const rejectRequest = async (userId: string) => {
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
            console.error("Failed to reject request:", e);
        }
    };

    const lists = [
        [
            "app.status.online",
            friends.filter(
                (x) => x.online && x.status?.presence !== "Invisible",
            ),
            "online",
        ],
        [
            "app.status.offline",
            friends.filter(
                (x) => !x.online || x.status?.presence === "Invisible",
            ),
            "offline",
        ],
        [
            "app.special.friends.blocked",
            users.filter((x) => x.relationship === "Blocked"),
            "blocked",
        ],
    ] as [string, User[], string][];

    const isEmpty = friends.length === 0 && incoming.length === 0 && outgoing.length === 0;

    return (
        <>
            <PageHeader
                icon={<UserDetail size={24} />}
                withTransparency
                noBurger>
                <div className={styles.title}>
                    <Text id="app.navigation.tabs.friends" />
                </div>
                <div className={styles.actions}>
                    <Tooltip content={"Create Group"} placement="bottom">
                        <IconButton
                            onClick={() =>
                                modalController.push({
                                    type: "create_group",
                                })
                            }>
                            <MessageAdd size={24} />
                        </IconButton>
                    </Tooltip>
                    <Tooltip content={"Add Friend"} placement="bottom">
                        <IconButton
                            onClick={() =>
                                modalController.push({
                                    type: "add_friend",
                                })
                            }>
                            <UserPlus size={27} />
                        </IconButton>
                    </Tooltip>
                </div>
            </PageHeader>
            <div data-scroll-offset="true" data-avoids-navigation="true">
                <div
                    className={classNames(styles.list, "with-padding")}
                    data-empty={isEmpty}
                    data-mobile={isTouchscreenDevice}>

                    {/* Gelen Arkadaslik Istekleri */}
                    {incoming.length > 0 && (
                        <FriendRequestSection>
                            <FriendRequestHeader>
                                <span style={{ fontSize: 16 }}>&#128172;</span>
                                Gelen Arkadaslik Istekleri ({incoming.length})
                            </FriendRequestHeader>
                            {incoming.map((user) => {
                                const profile = incomingProfiles.get(user._id);
                                return (
                                    <FriendRequestItem key={user._id}>
                                        <UserIcon
                                            target={user}
                                            size={40}
                                            showStatus={false}
                                        />
                                        <FriendRequestInfo>
                                            <FriendRequestName>
                                                {profile?.display_name || user.display_name || user.username}
                                            </FriendRequestName>
                                            <FriendRequestTime>
                                                @{user.username}#{user.discriminator}
                                            </FriendRequestTime>
                                        </FriendRequestInfo>
                                        <AcceptButton onClick={() => acceptRequest(user._id)}>
                                            Kabul Et
                                        </AcceptButton>
                                        <RejectButton onClick={() => rejectRequest(user._id)}>
                                            Reddet
                                        </RejectButton>
                                    </FriendRequestItem>
                                );
                            })}
                        </FriendRequestSection>
                    )}

                    {/* Giden Arkadaslik Istekleri */}
                    {outgoing.length > 0 && (
                        <FriendRequestSection>
                            <FriendRequestHeader>
                                <span style={{ fontSize: 16 }}>&#9203;</span>
                                Giden Arkadaslik Istekleri ({outgoing.length})
                            </FriendRequestHeader>
                            {outgoing.map((user) => (
                                <FriendRequestItem key={user._id}>
                                    <UserIcon
                                        target={user}
                                        size={40}
                                        showStatus={false}
                                    />
                                    <FriendRequestInfo>
                                        <FriendRequestName>
                                            {user.display_name || user.username}
                                        </FriendRequestName>
                                        <FriendRequestTime>
                                            Bekleniyor...
                                        </FriendRequestTime>
                                    </FriendRequestInfo>
                                    <RejectButton onClick={() => rejectRequest(user._id)}>
                                        Iptal Et
                                    </RejectButton>
                                </FriendRequestItem>
                            ))}
                        </FriendRequestSection>
                    )}

                    {isEmpty && (
                        <>
                            <div style={{ fontSize: 48, marginBottom: 16 }}>&#128075;</div>
                            <Text id="app.special.friends.nobody" />
                        </>
                    )}

                    {lists.map(([i18n, list, section_id], index) => {
                        if (list.length === 0) return;

                        return (
                            <CollapsibleSection
                                key={section_id}
                                id={`friends_${section_id}`}
                                defaultValue={true}
                                sticky
                                large
                                summary={
                                    <div className="title">
                                        <Text id={i18n} /> — {list.length}
                                    </div>
                                }>
                                {list.map((x) => (
                                    <Friend key={x._id} user={x} />
                                ))}
                            </CollapsibleSection>
                        );
                    })}
                </div>
            </div>
        </>
    );
});

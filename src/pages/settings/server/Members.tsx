import { ChevronDown, Shield, ShieldAlt } from "@styled-icons/boxicons-regular";
import { Crown } from "@styled-icons/boxicons-solid";
import { observer } from "mobx-react-lite";
import { Virtuoso } from "react-virtuoso";
import { Member } from "revolt.js";
import { Server } from "revolt.js";

import styles from "./Panes.module.scss";
import { Text } from "preact-i18n";
import { useEffect, useMemo, useState } from "preact/hooks";

import {
    Button,
    Category,
    Checkbox,
    IconButton,
    InputBox,
    Preloader,
} from "@revoltchat/ui";

import UserIcon from "../../../components/common/user/UserIcon";
import { Username } from "../../../components/common/user/UserShort";
import { useClient } from "../../../controllers/client/ClientController";
import { supabase } from "../../../lib/supabase";
import { isAdmin } from "../../../lib/admin";

interface InnerProps {
    member: Member;
    serverRoles: Record<string, { name: string; colour?: string }>;
    server: Server;
    onKick: () => void;
    onBan: () => void;
}

const Inner = observer(({ member, serverRoles, server, onKick, onBan }: InnerProps) => {
    const client = useClient();
    const [open, setOpen] = useState(false);
    const [roles, setRoles] = useState<string[]>(member.roles ?? []);
    const [isAdminRole, setIsAdminRole] = useState(false);
    const [isModRole, setIsModRole] = useState(false);
    const [saving, setSaving] = useState(false);

    const isOwner = server.owner_id === client.user?._id;
    const isTargetAdmin = isAdmin(member.user);

    useEffect(() => {
        setRoles(member.roles ?? []);
        setIsAdminRole(member.roles?.includes("admin") ?? false);
        setIsModRole(member.roles?.includes("moderator") ?? false);
    }, [member.roles]);

    const user = member.user;

    async function saveRoles() {
        setSaving(true);
        try {
            // Build final roles array
            const newRoles = [...roles.filter(r => r !== "admin" && r !== "moderator")];
            if (isAdminRole) newRoles.push("admin");
            if (isModRole) newRoles.push("moderator");

            // Save to server_members
            await supabase
                .from("server_members")
                .update({ roles: newRoles })
                .eq("server_id", server._id)
                .eq("user_id", member._id.user);

            // Save to server_moderators table
            if (isAdminRole || isModRole) {
                await supabase
                    .from("server_moderators")
                    .upsert({
                        server_id: server._id,
                        user_id: member._id.user,
                        role: isAdminRole ? "admin" : "moderator",
                        assigned_by: client.user?._id,
                    }, { onConflict: "server_id,user_id" });
            } else {
                // Remove from server_moderators if no role
                await supabase
                    .from("server_moderators")
                    .delete()
                    .eq("server_id", server._id)
                    .eq("user_id", member._id.user);
            }

            // Update local member
            (member as any).roles = newRoles;
            setRoles(newRoles);
        } catch (e) {
            console.error("Failed to save roles:", e);
        } finally {
            setSaving(false);
        }
    }

    return (
        <>
            <div
                className={styles.member}
                data-open={open}
                onClick={() => setOpen(!open)}>
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <UserIcon target={user} size={24} />{" "}
                    <Username user={member.user} showServerIdentity="both" />
                    {isTargetAdmin && <Crown size={14} color="#FFD700" style={{ flexShrink: 0 }} />}
                    {roles.includes("admin") && <Shield size={14} color="#E74C3C" style={{ flexShrink: 0 }} title="Admin" />}
                    {roles.includes("moderator") && <ShieldAlt size={14} color="#3498DB" style={{ flexShrink: 0 }} title="Moderatör" />}
                </span>
                <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
                    {!isTargetAdmin && isOwner && (
                        <>
                            <Button
                                palette="secondary"
                                compact
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onKick();
                                }}>
                                Kick
                            </Button>
                            <Button
                                palette="error"
                                compact
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onBan();
                                }}>
                                Ban
                            </Button>
                        </>
                    )}
                    <IconButton className={styles.chevron}>
                        <ChevronDown size={24} />
                    </IconButton>
                </div>
            </div>
            {open && (
                <div className={styles.memberView}>
                    {isOwner && !isTargetAdmin && (
                        <>
                            <Category>Yönetim Rolleri</Category>
                            <Checkbox
                                value={isAdminRole}
                                title={
                                    <span style={{ color: "#E74C3C", display: "flex", alignItems: "center", gap: 6 }}>
                                        <Shield size={14} /> Admin
                                    </span>
                                }
                                onChange={(v) => setIsAdminRole(v as boolean)}
                            />
                            <Checkbox
                                value={isModRole}
                                title={
                                    <span style={{ color: "#3498DB", display: "flex", alignItems: "center", gap: 6 }}>
                                        <ShieldAlt size={14} /> Moderatör
                                    </span>
                                }
                                onChange={(v) => setIsModRole(v as boolean)}
                            />
                        </>
                    )}
                    <Category>Roller</Category>
                    {Object.keys(serverRoles).map((key) => {
                        const role = serverRoles[key];
                        return (
                            <Checkbox
                                key={key}
                                value={roles.includes(key) ?? false}
                                title={
                                    <span
                                        style={{
                                            color: role.colour!,
                                        }}>
                                        {role.name}
                                    </span>
                                }
                                onChange={(v) => {
                                    if (v) {
                                        setRoles([...roles, key]);
                                    } else {
                                        setRoles(
                                            roles.filter((x) => x !== key),
                                        );
                                    }
                                }}
                            />
                        );
                    })}
                    {isOwner && (
                        <Button
                            palette="secondary"
                            disabled={saving || (
                                isAdminRole === (member.roles?.includes("admin") ?? false) &&
                                isModRole === (member.roles?.includes("moderator") ?? false) &&
                                isEqual(member.roles ?? [], roles)
                            )}
                            onClick={saveRoles}>
                            {saving ? "Kaydediliyor..." : <Text id="app.special.modals.actions.save" />}
                        </Button>
                    )}
                </div>
            )}
        </>
    );
});

function isEqual(a: any, b: any): boolean {
    if (a === b) return true;
    if (!a || !b) return false;
    if (a.length !== b.length) return false;
    const sortedA = [...a].sort();
    const sortedB = [...b].sort();
    return sortedA.every((v: any, i: number) => v === sortedB[i]);
}

interface Props {
    server: Server;
}

export const Members = observer(({ server }: Props) => {
    const client = useClient();
    const [data, setData] = useState<Member[] | undefined>(undefined);
    const [query, setQuery] = useState("");
    const [serverRoles, setServerRoles] = useState<Record<string, { name: string; colour?: string }>>({});

    useEffect(() => {
        async function fetch() {
            try {
                const result = await server.fetchMembers();
                setData(result.members || []);
            } catch {
                setData([]);
            }

            // Load roles from server
            const roles = (server as any).roles || {};
            setServerRoles(roles);
        }

        fetch();

        let valid = true,
            invalidationTimer: number;

        function waitToInvalidate() {
            invalidationTimer = setTimeout(() => {
                valid = false;
            }, 15 * 60e3) as never;
        }

        function cancelInvalidation() {
            if (!valid) {
                fetch();
                valid = true;
            }
            clearTimeout(invalidationTimer);
        }

        addEventListener("blur", waitToInvalidate);
        addEventListener("focus", cancelInvalidation);

        return () => {
            removeEventListener("blur", waitToInvalidate);
            removeEventListener("focus", cancelInvalidation);
        };
    }, [server]);

    const members = useMemo(
        () =>
            query
                ? data?.filter((x) =>
                      x.user?.username
                          .toLowerCase()
                          .includes(query.toLowerCase()),
                  )
                : data,
        [data, query],
    );

    async function handleKick(member: Member) {
        try {
            await supabase.from("server_members").delete()
                .eq("server_id", server._id)
                .eq("user_id", member._id.user);
            setData(data?.filter(m => m._id.user !== member._id.user));
        } catch (e) {
            console.error("Kick failed:", e);
        }
    }

    async function handleBan(member: Member) {
        try {
            // Delete from server_members
            await supabase.from("server_members").delete()
                .eq("server_id", server._id)
                .eq("user_id", member._id.user);
            // Insert into server_bans
            await supabase.from("server_bans").insert({
                server_id: server._id,
                user_id: member._id.user,
            });
            setData(data?.filter(m => m._id.user !== member._id.user));
        } catch (e) {
            console.error("Ban failed:", e);
        }
    }

    return (
        <div className={styles.userList}>
            <InputBox
                placeholder="Search for a specific user..."
                value={query}
                onChange={(e) => setQuery(e.currentTarget.value)}
                palette="secondary"
            />
            <div className={styles.subtitle}>{data?.length ?? 0} Members</div>
            {members ? (
                <div className={styles.virtual}>
                    <Virtuoso
                        totalCount={members.length}
                        itemContent={(index) => (
                            <Inner
                                member={members[index]}
                                serverRoles={serverRoles}
                                server={server}
                                onKick={() => handleKick(members[index])}
                                onBan={() => handleBan(members[index])}
                            />
                        )}
                    />
                </div>
            ) : (
                <Preloader type="ring" />
            )}
        </div>
    );
});

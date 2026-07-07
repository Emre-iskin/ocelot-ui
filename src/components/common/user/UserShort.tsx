import { TimeFive } from "@styled-icons/boxicons-regular";
import { Crown } from "@styled-icons/boxicons-regular";
import { observer } from "mobx-react-lite";
import { useParams } from "react-router-dom";
import { User, API } from "revolt.js";
import styled, { css } from "styled-components/macro";

import { Ref } from "preact";
import { useState, useEffect } from "preact/hooks";
import { Text } from "preact-i18n";

import { internalEmit } from "../../../lib/eventEmitter";
import { isAdmin } from "../../../lib/admin";

import { dayjs } from "../../../context/Locale";

import { useClient } from "../../../controllers/client/ClientController";
import { modalController } from "../../../controllers/modals/ModalController";
import Tooltip from "../Tooltip";
import UserIcon from "./UserIcon";
import { supabase } from "../../../lib/supabase";

// Title cache: user_id -> titles[]
const _titleCache = new Map<string, Array<{ title: string; emoji: string; color: string }>>();
const _titleCacheLoaded = new Set<string>();

async function loadUserTitles(userId: string): Promise<Array<{ title: string; emoji: string; color: string }>> {
    if (_titleCacheLoaded.has(userId)) return _titleCache.get(userId) || [];
    try {
        const { data } = await supabase.from("user_titles").select("title, emoji, color").eq("user_id", userId);
        const titles = data || [];
        _titleCache.set(userId, titles);
        _titleCacheLoaded.add(userId);
        return titles;
    } catch {
        _titleCacheLoaded.add(userId);
        return [];
    }
}

const BotBadge = styled.div`
    display: inline-block;
    flex-shrink: 0;
    height: 1.4em;
    padding: 0 4px;
    font-size: 0.6em;
    user-select: none;
    margin-inline-start: 4px;
    text-transform: uppercase;
    color: var(--accent-contrast);
    background: var(--accent);
    border-radius: calc(var(--border-radius) / 2);
`;

const TitleBadge = styled.span<{ color: string }>`
    display: inline-flex;
    align-items: center;
    gap: 2px;
    height: 1.3em;
    padding: 0 6px;
    font-size: 0.6em;
    user-select: none;
    margin-inline-start: 4px;
    border-radius: 4px;
    font-weight: 600;
    white-space: nowrap;
    ${(props) => css`
        color: ${props.color};
        background: ${props.color}22;
        border: 1px solid ${props.color}44;
    `}
`;

type UsernameProps = Omit<
    JSX.HTMLAttributes<HTMLElement>,
    "children" | "as"
> & {
    user?: User;
    prefixAt?: boolean;
    masquerade?: API.Masquerade;
    showServerIdentity?: boolean | "both";

    override?: string;
    innerRef?: Ref<any>;
};

const Name = styled.span<{ colour?: string | null }>`
    ${(props) =>
        props.colour &&
        (props.colour.includes("gradient")
            ? css`
                  background: ${props.colour};
                  background-clip: text;
                  -webkit-background-clip: text;
                  -webkit-text-fill-color: transparent;
              `
            : css`
                  color: ${props.colour};
              `)}
`;

export const Username = observer(
    ({
        user,
        prefixAt,
        masquerade,
        showServerIdentity,
        innerRef,
        override,
        ...otherProps
    }: UsernameProps) => {
        let username =
            (user as unknown as { display_name: string })?.display_name ??
            user?.username;
        let color = masquerade?.colour;
        let timed_out: Date | undefined;
        const [userTitles, setUserTitles] = useState<Array<{ title: string; emoji: string; color: string }>>([]);

        useEffect(() => {
            if (user?._id) {
                loadUserTitles(user._id).then(setUserTitles);
            }
        }, [user?._id]);

        if (override) {
            username = override;
        } else if (user && showServerIdentity) {
            const { server } = useParams<{ server?: string }>();
            if (server) {
                const client = useClient();
                const member = client.members.getKey({
                    server,
                    user: user._id,
                });

                if (member) {
                    if (member.nickname) {
                        if (showServerIdentity === "both") {
                            username = `${member.nickname} (${username})`;
                        } else {
                            username = member.nickname;
                        }
                    }

                    if (member.timeout) {
                        timed_out = member.timeout;
                    }

                    if (!color) {
                        for (const [_, { colour }] of member.orderedRoles) {
                            if (colour) {
                                color = colour;
                            }
                        }
                    }
                }
            }
        }

        const el = (
            <>
                <Name {...otherProps} ref={innerRef} colour={color}>
                    {prefixAt ? "@" : undefined}
                    {masquerade?.name ?? username ?? (
                        <Text id="app.main.channel.unknown_user" />
                    )}
                </Name>

                {isAdmin(user) && (
                    <Tooltip content="Platform Admin">
                        <Crown size={14} color="#FFD700" style={{ marginLeft: 4, flexShrink: 0 }} />
                    </Tooltip>
                )}

                {userTitles.map((t, i) => (
                    <TitleBadge key={i} color={t.color}>
                        {t.emoji} {t.title}
                    </TitleBadge>
                ))}

                {timed_out && (
                    <Tooltip
                        content={
                            <Text
                                id="app.main.channel.user_timed_out"
                                fields={{
                                    time: dayjs(timed_out).fromNow(true),
                                }}
                            />
                        }>
                        <TimeFive
                            size={16}
                            color="var(--secondary-foreground)"
                        />
                    </Tooltip>
                )}
            </>
        );

        if (user?.bot) {
            return (
                <>
                    {el}
                    <BotBadge>
                        {masquerade ? (
                            <Text id="app.main.channel.bridge" />
                        ) : (
                            <Text id="app.main.channel.bot" />
                        )}
                    </BotBadge>
                </>
            );
        }

        if (override) {
            return (
                <>
                    {el}
                    <BotBadge>
                        <Text id="app.main.channel.bot" />
                    </BotBadge>
                </>
            );
        }

        return el;
    },
);

export default function UserShort({
    user,
    size,
    prefixAt,
    masquerade,
    showServerIdentity,
}: {
    user?: User;
    size?: number;
    prefixAt?: boolean;
    masquerade?: API.Masquerade;
    showServerIdentity?: boolean;
}) {
    const openProfile = () =>
        user &&
        modalController.push({ type: "user_profile", user_id: user._id });

    const handleUserClick = (e: MouseEvent) => {
        if (e.shiftKey && user?._id) {
            e.preventDefault();
            internalEmit("MessageBox", "append", `<@${user?._id}>`, "mention");
        } else {
            openProfile();
        }
    };

    return (
        <>
            <UserIcon
                target={user}
                size={size ?? 24}
                masquerade={masquerade}
                onClick={handleUserClick}
                showServerIdentity={showServerIdentity}
            />
            <Username
                user={user}
                prefixAt={prefixAt}
                masquerade={masquerade}
                onClick={handleUserClick}
                showServerIdentity={showServerIdentity}
            />
        </>
    );
}

import { VolumeMute, MicrophoneOff } from "@styled-icons/boxicons-solid";
import { observer } from "mobx-react-lite";
import { useParams } from "react-router-dom";
import { User, API } from "revolt.js";
import styled, { css } from "styled-components/macro";

import { useApplicationState } from "../../../mobx/State";

import fallback from "../assets/user.png";
import { getDefaultAvatar, isDefaultAvatar } from "../../../lib/defaultAvatar";

import { useClient } from "../../../controllers/client/ClientController";
import IconBase, { IconBaseProps } from "../IconBase";
import { supabase } from "../../../lib/supabase";

// Image-based frame cache: frame_id -> { image_url, scale }
const _frameCache = new Map<string, { image_url: string; scale: number }>();
const _frameCacheLoaded = { current: false };

async function loadFrameCache() {
    if (_frameCacheLoaded.current) return;
    try {
        const { data } = await supabase.from("avatar_frames").select("id, image_url, scale");
        if (data) {
            for (const f of data) _frameCache.set(f.id, { image_url: f.image_url, scale: f.scale ?? 1.0 });
        }
    } catch (e) {
        // Table may not exist yet
    }
    _frameCacheLoaded.current = true;
}

// Eagerly load on import
loadFrameCache();

type VoiceStatus = "muted" | "deaf";
interface Props extends IconBaseProps<User> {
    status?: boolean;
    override?: string;
    voice?: VoiceStatus;
    masquerade?: API.Masquerade;
    showServerIdentity?: boolean;
}

export function useStatusColour(user?: User) {
    const theme = useApplicationState().settings.theme;

    return user?.online && user?.status?.presence !== "Invisible"
        ? user?.status?.presence === "Idle"
            ? theme.getVariable("status-away")
            : user?.status?.presence === "Focus"
            ? theme.getVariable("status-focus")
            : user?.status?.presence === "Busy"
            ? theme.getVariable("status-busy")
            : theme.getVariable("status-online")
        : theme.getVariable("status-invisible");
}

const VoiceIndicator = styled.div<{ status: VoiceStatus }>`
    width: 10px;
    height: 10px;
    border-radius: var(--border-radius-half);

    display: flex;
    align-items: center;
    justify-content: center;

    ${(props) =>
        (props.status === "muted" || props.status === "deaf") &&
        css`
            background: var(--error);
        `}
`;

export default observer(
    (
        props: Props &
            Omit<
                JSX.SVGAttributes<SVGSVGElement>,
                keyof Props | "children" | "as"
            >,
    ) => {
        const client = useClient();

        const {
            target,
            attachment,
            size,
            status,
            animate,
            mask,
            hover,
            showServerIdentity,
            masquerade,
            innerRef,
            override,
            ...svgProps
        } = props;

        let { url } = props;
        if (masquerade?.avatar) {
            url = client.proxyFile(masquerade.avatar);
        } else if (override) {
            url = override;
        } else if (!url) {
            let override;
            if (target && showServerIdentity) {
                const { server } = useParams<{ server?: string }>();
                if (server) {
                    const member = client.members.getKey({
                        server,
                        user: target._id,
                    });

                    if (member?.avatar) {
                        override = member?.avatar;
                    }
                }
            }

            const avatarUrl = override ?? target?.avatar ?? attachment ?? undefined;
            if (avatarUrl && !isDefaultAvatar(avatarUrl)) {
                url = client.generateFileURL(avatarUrl, { max_side: 256 }, animate);
            } else {
                url = target?.discriminator 
                    ? getDefaultAvatar(target.discriminator)
                    : fallback;
            }
        }

        const frameId = (target as any)?.avatar_frame_id as string | undefined;
        const frameData = frameId ? _frameCache.get(frameId) : undefined;
        const frameImageUrl = frameData?.image_url;
        const frameScale = frameData?.scale ?? 1.0;

        return (
            <IconBase
                {...svgProps}
                ref={innerRef}
                width={size}
                height={size}
                hover={hover}
                borderRadius="--border-radius-user-icon"
                aria-hidden="true"
                viewBox="0 0 32 32">
                <foreignObject
                    x="0"
                    y="0"
                    width="32"
                    height="32"
                    className="icon"
                    mask={mask ?? (status ? "url(#user)" : undefined)}>
                    {<img src={url} draggable={false} loading="lazy" />}
                </foreignObject>
                {frameImageUrl && (
                    <foreignObject
                        x={-2 * frameScale}
                        y={-2 * frameScale}
                        width={32 + 4 * frameScale}
                        height={32 + 4 * frameScale}
                        style={{ pointerEvents: "none", overflow: "visible" }}>
                        <img src={frameImageUrl} style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                            transform: `scale(${frameScale})`,
                            transformOrigin: "center center",
                        }} draggable={false} loading="lazy" />
                    </foreignObject>
                )}
                {props.status && (
                    <circle
                        cx="27"
                        cy="27"
                        r="5"
                        fill={useStatusColour(target)}
                    />
                )}
                {props.voice && (
                    <foreignObject x="22" y="22" width="10" height="10">
                        <VoiceIndicator status={props.voice}>
                            {(props.voice === "deaf" && (
                                <VolumeMute size={6} />
                            )) ||
                                (props.voice === "muted" && (
                                    <MicrophoneOff size={6} />
                                ))}
                        </VoiceIndicator>
                    </foreignObject>
                )}
            </IconBase>
        );
    },
);

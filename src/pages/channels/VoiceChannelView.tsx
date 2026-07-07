import { observer } from "mobx-react-lite";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import styled, { css, keyframes } from "styled-components/macro";
import {
    Microphone,
    MicrophoneOff,
    PhoneCall,
    PhoneOff,
    VolumeFull,
    VolumeMute,
    Video,
    VideoOff,
    Tv,
} from "@styled-icons/boxicons-solid";
import { Headphone, User } from "@styled-icons/boxicons-regular";

import { voiceChannelService } from "../../lib/voice/VoiceChannelService";
import { supabase } from "../../lib/supabase";
import { useClient } from "../../controllers/client/ClientController";

// ==================== STYLES ====================

const Container = styled.div`
    flex: 1;
    display: flex;
    flex-direction: column;
    background: var(--primary-background);
    overflow: hidden;
    height: 100%;
    min-height: 0;

    .screen-share-layout {
        grid-template-columns: 1fr 180px;
    }

    @media (max-width: 600px) {
        .screen-share-layout {
            grid-template-columns: 1fr;
            grid-template-rows: 1fr auto;
        }
    }
`;

const VideoGrid = styled.div<{ $count: number; $hasScreenShare: boolean }>`
    flex: 1;
    display: grid;
    gap: 6px;
    padding: 6px;
    min-height: 0;
    ${(p) => {
        if (p.$hasScreenShare) {
            return `grid-template-columns: 1fr 180px; grid-template-rows: 1fr;`;
        }
        const n = p.$count;
        if (n <= 1) return "grid-template-columns: 1fr;";
        if (n <= 2) return "grid-template-columns: 1fr 1fr;";
        if (n <= 4) return "grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr;";
        if (n <= 6) return "grid-template-columns: 1fr 1fr 1fr; grid-template-rows: 1fr 1fr;";
        return "grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));";
    }}

    @media (max-width: 600px) {
        gap: 4px;
        padding: 4px;
        ${(p) => {
            if (p.$hasScreenShare) {
                return `grid-template-columns: 1fr; grid-template-rows: 1fr auto;`;
            }
            const n = p.$count;
            if (n <= 1) return "grid-template-columns: 1fr;";
            if (n <= 2) return "grid-template-columns: 1fr 1fr;";
            return "grid-template-columns: 1fr 1fr;";
        }}
    }
`;

const ScreenShareMain = styled.div`
    position: relative;
    background: var(--secondary-background);
    border-radius: 12px;
    overflow: hidden;
    min-height: 0;

    video {
        width: 100%;
        height: 100%;
        object-fit: contain;
        border-radius: 12px;
    }
`;

const ParticipantSidebar = styled.div`
    display: flex;
    flex-direction: column;
    gap: 6px;
    overflow-y: auto;
    min-height: 0;

    @media (max-width: 600px) {
        flex-direction: row;
        overflow-x: auto;
        overflow-y: hidden;
        gap: 4px;
        padding: 0 4px;

        > div {
            min-width: 90px !important;
            width: 90px !important;
            height: 70px !important;
            flex-shrink: 0;
        }
    }
`;

const speakingPulse = keyframes`
    0% { box-shadow: 0 0 0 0 rgba(35, 165, 90, 0.6); }
    70% { box-shadow: 0 0 0 6px rgba(35, 165, 90, 0); }
    100% { box-shadow: 0 0 0 0 rgba(35, 165, 90, 0); }
`;

const VideoTile = styled.div<{ $speaking?: boolean; $small?: boolean }>`
    position: relative;
    background: var(--secondary-background);
    border-radius: ${(p) => p.$small ? "8px" : "12px"};
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 0;
    ${(p) => p.$small ? "min-height: 70px; max-height: 120px;" : ""}
    border: ${(p) => (p.$speaking ? "2.5px solid #23a55a" : "2.5px solid transparent")};
    ${(p) => p.$speaking && css`animation: ${speakingPulse} 1.5s ease-in-out infinite;`}

    video {
        width: 100%;
        height: 100%;
        object-fit: ${(p) => p.$small ? "cover" : "contain"};
        border-radius: ${(p) => p.$small ? "7px" : "10px"};
    }

    @media (max-width: 600px) {
        border-radius: ${(p) => p.$small ? "6px" : "10px"};
    }
`;

const TileOverlay = styled.div`
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    padding: 8px 12px;
    background: linear-gradient(transparent, rgba(0, 0, 0, 0.7));
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-radius: 0 0 10px 10px;
`;

const TileName = styled.span<{ $small?: boolean }>`
    font-size: ${(p) => p.$small ? "11px" : "13px"};
    font-weight: 500;
    color: white;
`;

const TileIcons = styled.span`
    display: flex;
    gap: 4px;
    align-items: center;
`;

const NoVideoPlaceholder = styled.div`
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    color: var(--secondary-foreground);
`;

const AvatarCircle = styled.div<{ $speaking?: boolean; $small?: boolean }>`
    width: ${(p) => p.$small ? "48px" : "80px"};
    height: ${(p) => p.$small ? "48px" : "80px"};
    border-radius: 50%;
    background: var(--tertiary-background);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border: ${(p) => (p.$speaking ? "3px solid #23a55a" : "3px solid transparent")};
    ${(p) => p.$speaking && css`animation: ${speakingPulse} 1.5s ease-in-out infinite;`}

    img { width: 100%; height: 100%; object-fit: cover; }
`;

const BottomBar = styled.div`
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px 16px;
    padding-bottom: max(12px, env(safe-area-inset-bottom));
    gap: 10px;
    background: var(--secondary-background);
    border-top: 1px solid var(--background);

    @media (max-width: 600px) {
        padding: 14px 12px;
        padding-bottom: max(14px, env(safe-area-inset-bottom));
        gap: 12px;
    }
`;

const JoinBar = styled.div`
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    padding-bottom: max(16px, env(safe-area-inset-bottom));
    background: var(--secondary-background);
    border-top: 1px solid var(--background);
`;

const ControlBtn = styled.button<{ $active?: boolean; $danger?: boolean; $green?: boolean }>`
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.15s ease;
    color: white;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;

    @media (max-width: 600px) {
        width: 52px;
        height: 52px;
    }

    ${(p) =>
        p.$danger
            ? css`
                  background: #da373c;
                  &:hover { background: #c22b2b; transform: scale(1.08); }
              `
            : p.$green
              ? css`
                    background: #23a55a;
                    &:hover { background: #1e8e4e; }
                `
              : p.$active
                ? css`
                      background: var(--accent);
                      &:hover { opacity: 0.9; }
                  `
                : css`
                      background: var(--tertiary-background);
                      color: var(--foreground);
                      &:hover { background: var(--secondary-background); }
                  `}
`;

const JoinButton = styled.button`
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px 32px;
    border-radius: 12px;
    border: none;
    background: var(--accent);
    color: white;
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;

    &:hover { transform: scale(1.03); opacity: 0.9; }

    @media (max-width: 600px) {
        padding: 16px 40px;
        font-size: 17px;
        width: 100%;
        max-width: 300px;
        justify-content: center;
    }
`;

const ChannelHeader = styled.div`
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 10px 16px;
    gap: 8px;
    color: var(--secondary-foreground);
    font-size: 14px;
    background: var(--primary-background);
    border-bottom: 1px solid var(--background);

    @media (max-width: 600px) {
        padding: 10px 12px;
        font-size: 13px;
    }
`;

// ==================== VIDEO TILE ====================

interface VideoTileProps {
    userId: string;
    stream: MediaStream | null;
    isLocal: boolean;
    profile?: any;
    isMuted?: boolean;
    isDeafened?: boolean;
    isSpeaking: boolean;
    small?: boolean;
}

function VideoTileComponent({ userId, stream, isLocal, profile, isMuted, isDeafened, isSpeaking, small }: VideoTileProps) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [hasVideo, setHasVideo] = useState(false);

    // Check for video tracks whenever stream changes
    useEffect(() => {
        if (!stream) {
            setHasVideo(false);
            return;
        }
        const vidTracks = stream.getVideoTracks();
        setHasVideo(vidTracks.length > 0 && vidTracks.some(t => t.enabled));

        const checkVideo = () => {
            const tracks = stream.getVideoTracks();
            setHasVideo(tracks.length > 0 && tracks.some(t => t.enabled));
        };

        stream.addEventListener("addtrack", checkVideo);
        stream.addEventListener("removetrack", checkVideo);
        for (const track of stream.getVideoTracks()) {
            track.addEventListener("ended", checkVideo);
        }

        return () => {
            stream.removeEventListener("addtrack", checkVideo);
            stream.removeEventListener("removetrack", checkVideo);
            for (const track of stream.getVideoTracks()) {
                track.removeEventListener("ended", checkVideo);
            }
        };
    }, [stream]);

    // Attach stream to video element when both are ready
    useEffect(() => {
        if (videoRef.current && stream && hasVideo) {
            videoRef.current.srcObject = stream;
        }
    }, [stream, hasVideo]);

    const name = profile?.display_name || profile?.username || "Unknown";
    const avatarUrl = profile?.avatar;

    return (
        <VideoTile $speaking={isSpeaking} $small={small}>
            {hasVideo ? (
                <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted={isLocal}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
            ) : (
                    <NoVideoPlaceholder>
                        <AvatarCircle $speaking={isSpeaking} $small={small}>
                            {avatarUrl ? (
                                <img src={avatarUrl} alt="" />
                            ) : (
                                <User size={small ? 24 : 36} color="var(--secondary-foreground)" />
                            )}
                        </AvatarCircle>
                        {!small && <span style={{ fontSize: 13 }}>{name}</span>}
                </NoVideoPlaceholder>
            )}
            <TileOverlay>
                <TileName $small={small}>
                    {name}{isLocal ? " (Sen)" : ""}
                </TileName>
                <TileIcons>
                    {isMuted && <MicrophoneOff size={small ? 11 : 14} color="#da373c" />}
                    {isDeafened && <Headphone size={small ? 11 : 14} color="#da373c" />}
                </TileIcons>
            </TileOverlay>
        </VideoTile>
    );
}

// ==================== SCREEN SHARE LAYOUT ====================

interface ScreenShareLayoutProps {
    videoTiles: {
        userId: string;
        stream: MediaStream | null;
        isLocal: boolean;
        profile: any;
        session?: any;
        isSpeaking: boolean;
    }[];
    speakingUsers: Set<string>;
}

function ScreenShareLayout({ videoTiles, speakingUsers }: ScreenShareLayoutProps) {
    const screenShareTile = videoTiles.find(t => t.session?.hasScreen)
        || videoTiles.find(t => t.isLocal && t.stream?.getVideoTracks().length > 0)
        || videoTiles[0];
    const participantTiles = videoTiles.filter(t => t !== screenShareTile);

    return (
        <div className="screen-share-layout" style={{ flex: 1, display: "grid", gap: 6, padding: 6, minHeight: 0 }}>
            <ScreenShareMain>
                {screenShareTile && (
                    <VideoTileComponent
                        key={screenShareTile.userId}
                        userId={screenShareTile.userId}
                        stream={screenShareTile.stream}
                        isLocal={screenShareTile.isLocal}
                        profile={screenShareTile.profile}
                        isMuted={screenShareTile.session?.isMuted}
                        isDeafened={screenShareTile.session?.isDeafened}
                        isSpeaking={screenShareTile.isSpeaking}
                    />
                )}
                <div style={{
                    position: "absolute",
                    bottom: 8,
                    left: 8,
                    background: "rgba(0,0,0,0.7)",
                    borderRadius: 6,
                    padding: "4px 10px",
                    fontSize: 12,
                    color: "white",
                    zIndex: 10,
                }}>
                    {screenShareTile?.profile?.display_name || screenShareTile?.profile?.username || "Ekran Paylaşımı"}
                </div>
            </ScreenShareMain>
            <ParticipantSidebar>
                {participantTiles.map(tile => (
                    <div key={tile.userId} style={{ height: 100, minHeight: 0 }}>
                        <VideoTileComponent
                            userId={tile.userId}
                            stream={tile.stream}
                            isLocal={tile.isLocal}
                            profile={tile.profile}
                            isMuted={tile.session?.isMuted}
                            isDeafened={tile.session?.isDeafened}
                            isSpeaking={tile.isSpeaking}
                            small
                        />
                    </div>
                ))}
            </ParticipantSidebar>
        </div>
    );
}

// ==================== MAIN ====================

interface Props {
    channel: any;
}

export const VoiceChannelView = observer(({ channel }: Props) => {
    const client = useClient();
    const [userProfiles, setUserProfiles] = useState<Map<string, any>>(new Map());

    const channelId = channel._id;
    const currentUserId = client.currentUser?.id;
    const isJoined = voiceChannelService.currentChannelId === channelId;
    const sessions = voiceChannelService.sessions.get(channelId) || [];
    const speakingUsers = voiceChannelService.speakingUsers;

    // Memoize user IDs string for stable dependency
    const sessionUserIds = useMemo(
        () => sessions.map(s => s.userId).filter(Boolean).join(","),
        [sessions.length]
    );

    // Fetch profiles
    useEffect(() => {
        const idArr = sessionUserIds.split(",").filter(Boolean);
        if (idArr.length === 0) return;
        supabase
            .from("profiles")
            .select("user_id, username, display_name, avatar")
            .in("user_id", idArr)
            .then(({ data }) => {
                if (data) {
                    const map = new Map<string, any>();
                    data.forEach(p => map.set(p.user_id, p));
                    setUserProfiles(map);
                }
            });
    }, [sessionUserIds]);

    useEffect(() => {
        if (channelId) voiceChannelService.loadSessions(channelId);
    }, [channelId]);

    const channelIdRef = useRef(channelId);
    channelIdRef.current = channelId;

    useEffect(() => {
        const handleUnload = () => {
            if (currentUserId && voiceChannelService.currentChannelId) {
                voiceChannelService.leaveChannel(currentUserId);
            }
        };
        window.addEventListener("beforeunload", handleUnload);
        return () => {
            window.removeEventListener("beforeunload", handleUnload);
            const ch = channelIdRef.current;
            if (currentUserId && voiceChannelService.currentChannelId === ch) {
                voiceChannelService.leaveChannel(currentUserId);
            }
        };
    }, []);

    const handleJoin = async () => {
        if (!currentUserId) return;
        try { await voiceChannelService.joinChannel(channelId, currentUserId); }
        catch (err: any) { console.error("Join failed:", err); }
    };

    const handleLeave = async () => {
        if (!currentUserId) return;
        await voiceChannelService.leaveChannel(currentUserId);
    };

    // Build video tiles
    const localProfile = userProfiles.get(currentUserId || "");
    const videoTiles: {
        userId: string;
        stream: MediaStream | null;
        isLocal: boolean;
        profile: any;
        session?: any;
        isSpeaking: boolean;
    }[] = [];

    if (isJoined) {
        const localStream = (voiceChannelService.isCameraOn || voiceChannelService.isScreenSharing)
            ? voiceChannelService.localVideoStream
            : null;
        videoTiles.push({
            userId: currentUserId || "local",
            stream: localStream,
            isLocal: true,
            profile: localProfile,
            session: sessions.find(s => s.userId === currentUserId),
            isSpeaking: speakingUsers.has(currentUserId || ""),
        });
    }

    sessions.forEach(session => {
        if (session.userId === currentUserId) return;
        videoTiles.push({
            userId: session.userId,
            stream: voiceChannelService.remoteStreams.get(session.userId) || null,
            isLocal: false,
            profile: userProfiles.get(session.userId),
            session,
            isSpeaking: speakingUsers.has(session.userId),
        });
    });

    // Detect screen share via session state (not video tracks — camera also has video)
    const screenShareActive = voiceChannelService.isScreenSharing
        || sessions.some(s => s.userId !== currentUserId && s.hasScreen);

    return (
        <Container>
            <ChannelHeader>
                <User size={16} />
                {channel.name || "Ses Kanalı"} — {sessions.length} kişi bağlı
            </ChannelHeader>

            {isJoined ? (
                <>
                    {screenShareActive ? (
                        <ScreenShareLayout
                            videoTiles={videoTiles}
                            speakingUsers={speakingUsers}
                        />
                    ) : (
                        <VideoGrid $count={videoTiles.length} $hasScreenShare={false}>
                            {videoTiles.map(tile => (
                                <VideoTileComponent
                                    key={tile.userId}
                                    userId={tile.userId}
                                    stream={tile.stream}
                                    isLocal={tile.isLocal}
                                    profile={tile.profile}
                                    isMuted={tile.session?.isMuted}
                                    isDeafened={tile.session?.isDeafened}
                                    isSpeaking={tile.isSpeaking}
                                />
                            ))}
                        </VideoGrid>
                    )}

                    <BottomBar>
                        <ControlBtn
                            $active={voiceChannelService.isMuted}
                            onClick={() => voiceChannelService.toggleMute()}
                            title={voiceChannelService.isMuted ? "Mikrofonu aç" : "Mikrofonu kapat"}>
                            {voiceChannelService.isMuted ? <MicrophoneOff size={20} /> : <Microphone size={20} />}
                        </ControlBtn>
                        <ControlBtn
                            $active={voiceChannelService.isDeafened}
                            onClick={() => voiceChannelService.toggleDeafen()}
                            title={voiceChannelService.isDeafened ? "Sesi aç" : "Sesi kapat"}>
                            {voiceChannelService.isDeafened ? <VolumeMute size={20} /> : <VolumeFull size={20} />}
                        </ControlBtn>
                        <ControlBtn
                            $green={voiceChannelService.isCameraOn}
                            onClick={() => voiceChannelService.toggleCamera()}
                            title={voiceChannelService.isCameraOn ? "Kamerayı kapat" : "Kamerayı aç"}>
                            {voiceChannelService.isCameraOn ? <Video size={20} /> : <VideoOff size={20} />}
                        </ControlBtn>
                        <ControlBtn
                            $green={voiceChannelService.isScreenSharing}
                            onClick={() => voiceChannelService.toggleScreenShare()}
                            title={voiceChannelService.isScreenSharing ? "Paylaşımı durdur" : "Ekran paylaş"}>
                            <Tv size={20} />
                        </ControlBtn>
                        <ControlBtn $danger onClick={handleLeave} title="Kanaldan ayrıl">
                            <PhoneOff size={20} />
                        </ControlBtn>
                    </BottomBar>
                </>
            ) : (
                <>
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16 }}>
                        <User size={48} color="var(--secondary-foreground)" />
                        <div style={{ fontSize: 20, fontWeight: 600, color: "var(--foreground)" }}>
                            {channel.name || "Ses Kanalı"}
                        </div>
                        <div style={{ fontSize: 14, color: "var(--secondary-foreground)" }}>
                            {sessions.length === 0 ? "Kimse bağlı değil" : `${sessions.length} kişi bağlı`}
                        </div>
                    </div>
                    <JoinBar>
                        <JoinButton onClick={handleJoin}>
                            <PhoneCall size={20} />
                            Kanala Katıl
                        </JoinButton>
                    </JoinBar>
                </>
            )}
        </Container>
    );
});

export default VoiceChannelView;

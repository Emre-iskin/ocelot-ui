import { observer } from "mobx-react-lite";
import { useEffect, useState, useCallback } from "react";
import { useHistory } from "react-router-dom";

import { useClient } from "../../../controllers/client/ClientController";
import { voiceCallService } from "../../../lib/voice/VoiceCallService";
import { supabase } from "../../../lib/supabase";

import IncomingCallModal from "./IncomingCallModal";

/**
 * IncomingCallListener
 *
 * Sits at the app root and:
 * 1. Subscribes to incoming calls via Supabase Realtime on the "calls" table
 * 2. Shows IncomingCallModal when someone calls this user
 */
export const IncomingCallListener = observer(() => {
    const client = useClient();
    const history = useHistory();
    const currentUserId = client.currentUser?.id;

    const [incomingCall, setIncomingCall] = useState<{
        callId: string;
        channelId: string;
        callerId: string;
        callerName: string;
        callerAvatar?: string;
    } | null>(null);

    // Subscribe to incoming calls
    useEffect(() => {
        if (!currentUserId) return;

        const channel = supabase
            .channel(`incoming-calls:${currentUserId}`)
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "calls",
                    filter: `callee_id=eq.${currentUserId}`,
                },
                async (payload: any) => {
                    const call = payload.new;
                    if (!call || call.status !== "ringing") return;

                    // Ignore if already in a call
                    if (voiceCallService.status !== "idle") {
                        // Auto-reject if busy
                        await supabase
                            .from("calls")
                            .update({ status: "rejected" })
                            .eq("id", call.id);
                        return;
                    }

                    // Get caller profile
                    const { data: callerProfile } = await supabase
                        .from("profiles")
                        .select("username, display_name, avatar")
                        .eq("user_id", call.caller_id)
                        .single();

                    setIncomingCall({
                        callId: call.id,
                        channelId: call.channel_id,
                        callerId: call.caller_id,
                        callerName: callerProfile?.display_name || callerProfile?.username || "Bilinmeyen",
                        callerAvatar: callerProfile?.avatar || undefined,
                    });

                    // Play ringtone sound
                    try {
                        const audio = new Audio("data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdH+LkY2GfnR3f4eQkpCKhIF/fH6Cg4SEgYB+fH2AgYKDhIWGh4iIiIeFhIOCgYB/f4CAgYKDhIWGh4iIh4aEg4KBgH9/gICBg4SFhoeIiIeGhIOCgYB/f4CAgYKDhIWGh4iHhoSDgoGAf3+AgIGDhIWGh4iIh4aEg4KBgH9/gIGDhIWGh4iIh4aEg4KBgH9/gIGDhIWGh4iIh4aEg4KBgH9/gIGDhIWGh4iIh4aEg4KBgH9/gIGDhIWGh4iIh4aEg4KBgH9/gIGDhIWGh4iIh4aEg4KBgH9/gIGDhIWGh4iIh4aEg4KBgH9/gIGDhIWGh4iIh4aEg4KBgH9/gIGDhIWGh4iIh4aEg4KBgH9/gIGDhIWGh4iIh4aEg4KBgH9/gIGDhIWGh4iIh4aEg4KBgH9/gA==");
                        audio.loop = true;
                        audio.volume = 0.7;
                        audio.play().catch(() => {});

                        // Store reference to stop later
                        (window as any).__callRingtone = audio;

                        // Auto-stop after 30 seconds
                        setTimeout(() => {
                            audio.pause();
                            audio.src = "";
                        }, 30000);
                    } catch {}

                    // Set incoming call state
                    voiceCallService.setIncomingCallState(
                        call.id,
                        call.channel_id,
                        call.caller_id,
                        call.callee_id,
                        currentUserId,
                    );
                },
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [currentUserId]);

    const handleAccept = useCallback(async () => {
        if (!incomingCall || !currentUserId) return;

        // Stop ringtone
        try {
            const ringtone = (window as any).__callRingtone;
            if (ringtone) {
                ringtone.pause();
                ringtone.src = "";
                delete (window as any).__callRingtone;
            }
        } catch {}

        const channelId = incomingCall.channelId;
        try {
            await voiceCallService.acceptCall(incomingCall.callId, currentUserId);
        } catch (err) {
            console.error("[IncomingCall] Accept failed:", err);
            return;
        }
        setIncomingCall(null);
        // Navigate to the DM channel with the caller
        if (channelId) {
            history.push(`/channel/${channelId}`);
        }
    }, [incomingCall, currentUserId, history]);

    const handleReject = useCallback(async () => {
        // Stop ringtone
        try {
            const ringtone = (window as any).__callRingtone;
            if (ringtone) {
                ringtone.pause();
                ringtone.src = "";
                delete (window as any).__callRingtone;
            }
        } catch {}

        if (incomingCall) {
            await voiceCallService.rejectCall(incomingCall.callId);
        }
        setIncomingCall(null);
    }, [incomingCall]);

    return (
        <>
            {/* Incoming call modal */}
            {incomingCall && (
                <IncomingCallModal
                    callId={incomingCall.callId}
                    callerName={incomingCall.callerName}
                    callerAvatar={incomingCall.callerAvatar}
                    onAccept={handleAccept}
                    onReject={handleReject}
                />
            )}
        </>
    );
});

export default IncomingCallListener;

/**
 * VoiceCallService - WebRTC P2P voice calling via Supabase Realtime signaling
 *
 * Flow:
 * 1. Caller creates a "calls" row in Supabase → status: "ringing"
 * 2. Callee sees incoming call via Realtime subscription on "calls" table
 * 3. Callee accepts → caller creates RTCPeerConnection, sends offer via Realtime channel
 * 4. Callee creates RTCPeerConnection, sends answer via Realtime channel
 * 5. ICE candidates exchanged via Realtime channel
 * 6. P2P audio stream established — no server needed for media
 * 7. Either user hangs up → status: "ended", cleanup
 *
 * 100% free, unlimited, P2P audio.
 */

import { action, makeAutoObservable, runInAction } from "mobx";

import { supabase } from "../supabase";

// STUN servers (free, public) for NAT traversal
const STUN_SERVERS: RTCConfiguration = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:stun2.l.google.com:19302" },
        { urls: "stun:stun3.l.google.com:19302" },
        { urls: "stun:stun4.l.google.com:19302" },
    ],
};

export type CallStatus = "idle" | "ringing" | "outgoing" | "connecting" | "connected" | "ended";

export interface CallInfo {
    id: string;
    channelId: string;
    callerId: string;
    calleeId: string;
    status: string;
    createdAt: string;
}

class VoiceCallService {
    // MobX state
    status: CallStatus = "idle";
    callInfo: CallInfo | null = null;
    localStream: MediaStream | null = null;
    remoteStream: MediaStream | null = null;
    isMuted = false;
    isDeafened = false;
    isCameraOn = false;
    duration = 0;
    error: string | null = null;

    // Internal
    private peerConnection: RTCPeerConnection | null = null;
    private signalingChannel: any = null;
    private callSubscription: any = null;
    private durationInterval: ReturnType<typeof setInterval> | null = null;
    private _calleeReadyTimeout: ReturnType<typeof setTimeout> | null = null;
    private _reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    private currentUserId: string = "";

    constructor() {
        makeAutoObservable(this, {
            // Internal refs - not observable (replaced, not mutated)
            peerConnection: false,
            signalingChannel: false,
            callSubscription: false,
            durationInterval: false,
            _calleeReadyTimeout: false,
            _reconnectTimeout: false,
            currentUserId: false,
            // Actions
            startCall: action,
            acceptCall: action,
            endCall: action,
            toggleMute: action,
            toggleDeafen: action,
            toggleCamera: action,
            setIncomingCallState: action,
            rejectCall: action,
        });
    }

    /**
     * Start an outgoing voice call
     */
    async startCall(channelId: string, callerId: string, calleeId: string): Promise<void> {
        if (this.status !== "idle") return;

        this.currentUserId = callerId;
        this.error = null;

        try {
            // Get user media first
            this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true });

            // Create call record in Supabase
            const { data: callData, error: callError } = await supabase
                .from("calls")
                .insert({
                    channel_id: channelId,
                    caller_id: callerId,
                    callee_id: calleeId,
                    status: "ringing",
                })
                .select()
                .single();

            if (callError) throw callError;

            runInAction(() => {
                this.callInfo = {
                    id: callData.id,
                    channelId,
                    callerId,
                    calleeId,
                    status: "ringing",
                    createdAt: callData.created_at,
                };
                this.status = "outgoing";
            });

            // Subscribe to call status changes (for when callee accepts/rejects)
            this.subscribeToCall(callData.id, callerId);

            // Subscribe to Realtime channel for SDP signaling
            this.joinSignalingChannel(callData.id);

            // Send FCM push notification to callee (for when app is closed)
            try {
                const { sendCallPushNotification } = await import("../push");
                const callerUser = (window as any).__client?.users?.get?.(callerId);
                const callerName = callerUser?.display_name || callerUser?.username || "Birisi";
                sendCallPushNotification({
                    title: callerName,
                    body: "Seni arıyor...",
                    caller_id: callerId,
                    callee_id: calleeId,
                    channel_id: channelId,
                    call_id: callData.id,
                });
            } catch {}

        } catch (err: any) {
            console.error("[VoiceCall] startCall error:", err);
            runInAction(() => {
                this.error = err.message || "Failed to start call";
                this.status = "idle";
            });
            this.cleanup();
        }
    }

    /**
     * Set incoming call state (called by IncomingCallListener)
     */
    setIncomingCallState(
        callId: string,
        channelId: string,
        callerId: string,
        calleeId: string,
        userId: string,
    ): void {
        this.currentUserId = userId;
        runInAction(() => {
            this.callInfo = {
                id: callId,
                channelId,
                callerId,
                calleeId,
                status: "ringing",
                createdAt: new Date().toISOString(),
            };
            this.status = "ringing";
        });
    }

    /**
     * Accept an incoming call (callee side)
     */
    async acceptCall(callId: string, userId: string): Promise<void> {
        if (this.status !== "idle" && this.status !== "ringing") return;

        this.currentUserId = userId;
        this.error = null;

        try {
            // Get user media
            this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true });

            // Update call status to accepted
            const { error: updateError } = await supabase
                .from("calls")
                .update({ status: "accepted" })
                .eq("id", callId);

            if (updateError) throw updateError;

            // Get full call info
            const { data: callData } = await supabase
                .from("calls")
                .select("*")
                .eq("id", callId)
                .single();

            runInAction(() => {
                this.callInfo = {
                    id: callId,
                    channelId: callData.channel_id,
                    callerId: callData.caller_id,
                    calleeId: callData.callee_id,
                    status: "accepted",
                    createdAt: callData.created_at,
                };
                this.status = "connecting";
            });

            // Join signaling channel and wait for offer
            this.joinSignalingChannel(callId);

            // Subscribe to call status changes
            this.subscribeToCall(callId, userId);

        } catch (err: any) {
            console.error("[VoiceCall] acceptCall error:", err);
            runInAction(() => {
                this.error = err.message || "Failed to accept call";
                this.status = "idle";
            });
            this.cleanup();
        }
    }

    /**
     * Reject an incoming call
     */
    async rejectCall(callId: string): Promise<void> {
        await supabase
            .from("calls")
            .update({ status: "rejected" })
            .eq("id", callId);

        this.cleanup();
        runInAction(() => {
            this.status = "idle";
            this.callInfo = null;
        });
    }

    /**
     * End the current call
     */
    async endCall(): Promise<void> {
        if (this.callInfo) {
            try {
                await supabase
                    .from("calls")
                    .update({ status: "ended" })
                    .eq("id", this.callInfo.id);
            } catch (err) {
                console.warn("[VoiceCall] Failed to update call status:", err);
            }
        }
        this.cleanup();
        runInAction(() => {
            this.status = "idle";
            this.callInfo = null;
            this.duration = 0;
        });
    }

    /**
     * Toggle microphone mute
     */
    toggleMute(): void {
        if (!this.localStream) return;
        const audioTrack = this.localStream.getAudioTracks()[0];
        if (audioTrack) {
            audioTrack.enabled = !audioTrack.enabled;
            runInAction(() => {
                this.isMuted = !audioTrack.enabled;
            });
        }
    }

    /**
     * Toggle deafen (mutes remote audio output)
     */
    toggleDeafen(): void {
        if (!this.remoteStream) return;
        runInAction(() => {
            this.isDeafened = !this.isDeafened;
        });
        const audioTracks = this.remoteStream.getAudioTracks();
        for (const track of audioTracks) {
            track.enabled = !this.isDeafened;
        }
    }

    async toggleCamera(): Promise<void> {
        if (!this.localStream) return;

        if (this.isCameraOn) {
            // Turn off camera — remove video tracks
            const videoTracks = this.localStream.getVideoTracks();
            for (const track of videoTracks) {
                track.stop();
                this.localStream.removeTrack(track);
            }
            // Remove video from peer connection
            if (this.peerConnection) {
                const senders = this.peerConnection.getSenders();
                for (const sender of senders) {
                    if (sender.track?.kind === "video") {
                        this.peerConnection.removeTrack(sender);
                    }
                }
            }
            runInAction(() => { this.isCameraOn = false; });
        } else {
            // Turn on camera
            try {
                const videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
                const videoTrack = videoStream.getVideoTracks()[0];
                if (videoTrack) {
                    this.localStream.addTrack(videoTrack);
                    // Add to peer connection
                    if (this.peerConnection) {
                        this.peerConnection.addTrack(videoTrack, this.localStream);
                        // Renegotiate
                        await this.createOffer();
                    }
                    runInAction(() => { this.isCameraOn = true; });
                }
            } catch (e) {
                console.error("[VoiceCall] Camera error:", e);
            }
        }
    }

    // ==================== INTERNAL ====================

    private joinSignalingChannel(callId: string): void {
        const channelName = `call:${callId}`;

        this.signalingChannel = supabase.channel(channelName);

        // Listen for callee "ready" signal (callee → caller)
        this.signalingChannel.on("broadcast", { event: "callee-ready" }, async () => {
            if (this.currentUserId !== this.callInfo?.callerId) return;
            console.log("[VoiceCall] Callee is ready, sending offer");
            // Cancel fallback timeout
            if (this._calleeReadyTimeout) {
                clearTimeout(this._calleeReadyTimeout);
                this._calleeReadyTimeout = null;
            }
            await this.createPeerConnection();
            await this.createOffer();
        });

        // Listen for SDP offers (caller → callee)
        this.signalingChannel.on("broadcast", { event: "offer" }, async (payload: any) => {
            if (this.currentUserId === this.callInfo?.callerId) return; // Caller doesn't process own offer

            const offer = payload.payload.offer;
            console.log("[VoiceCall] Received offer");

            await this.createPeerConnection();
            if (!this.peerConnection) return;

            await this.peerConnection.setRemoteDescription(new RTCSessionDescription(offer));

            // Create answer
            const answer = await this.peerConnection.createAnswer();
            await this.peerConnection.setLocalDescription(answer);

            // Send answer back
            this.signalingChannel.send({
                type: "broadcast",
                event: "answer",
                payload: { answer: this.peerConnection.localDescription },
            });

            runInAction(() => {
                this.status = "connecting";
            });
        });

        // Listen for SDP answers (callee → caller)
        this.signalingChannel.on("broadcast", { event: "answer" }, async (payload: any) => {
            if (this.currentUserId === this.callInfo?.calleeId) return; // Callee doesn't process own answer

            const answer = payload.payload.answer;
            console.log("[VoiceCall] Received answer");

            if (this.peerConnection) {
                await this.peerConnection.setRemoteDescription(new RTCSessionDescription(answer));

                runInAction(() => {
                    this.status = "connecting";
                });
            }
        });

        // Listen for ICE candidates
        this.signalingChannel.on("broadcast", { event: "ice-candidate" }, async (payload: any) => {
            const candidate = payload.payload.candidate;
            if (candidate && this.peerConnection) {
                try {
                    await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
                } catch (err) {
                    console.warn("[VoiceCall] Failed to add ICE candidate:", err);
                }
            }
        });

        // Listen for call ended
        this.signalingChannel.on("broadcast", { event: "call-ended" }, () => {
            console.log("[VoiceCall] Call ended by remote");
            this.cleanup();
            runInAction(() => {
                this.status = "idle";
                this.callInfo = null;
                this.duration = 0;
            });
        });

        // Subscribe to the signaling channel
        this.signalingChannel.subscribe(async (status: string) => {
            if (status === "SUBSCRIBED") {
                if (this.currentUserId === this.callInfo?.calleeId) {
                    // Callee: signal readiness so caller can send offer
                    console.log("[VoiceCall] Subscribed as callee, sending ready signal");
                    this.signalingChannel.send({
                        type: "broadcast",
                        event: "callee-ready",
                        payload: {},
                    });
                } else if (this.currentUserId === this.callInfo?.callerId) {
                    // Caller: wait for callee-ready, but fallback after 3 seconds
                    this._calleeReadyTimeout = setTimeout(async () => {
                        if (this.status === "outgoing" && !this.peerConnection) {
                            console.log("[VoiceCall] Callee-ready timeout, sending offer directly");
                            await this.createPeerConnection();
                            await this.createOffer();
                        }
                    }, 5000);
                }
            }
        });
    }

    private async createPeerConnection(): Promise<void> {
        if (this.peerConnection) return;

        this.peerConnection = new RTCPeerConnection(STUN_SERVERS);

        // Add local audio track
        if (this.localStream) {
            this.localStream.getTracks().forEach(track => {
                this.peerConnection!.addTrack(track, this.localStream!);
            });
        }

        // Handle remote stream
        this.peerConnection.ontrack = (event) => {
            console.log("[VoiceCall] Got remote track");
            runInAction(() => {
                this.remoteStream = event.streams[0] || new MediaStream([event.track]);
            });
        };

        // Handle ICE candidates
        this.peerConnection.onicecandidate = (event) => {
            if (event.candidate && this.signalingChannel) {
                this.signalingChannel.send({
                    type: "broadcast",
                    event: "ice-candidate",
                    payload: { candidate: event.candidate },
                });
            }
        };

        // Connection state changes
        this.peerConnection.onconnectionstatechange = () => {
            const state = this.peerConnection?.connectionState;
            console.log("[VoiceCall] Connection state:", state);

            if (state === "connected") {
                // Cancel reconnect timeout if we recovered
                if (this._reconnectTimeout) {
                    clearTimeout(this._reconnectTimeout);
                    this._reconnectTimeout = null;
                }
                runInAction(() => {
                    this.status = "connected";
                });
                this.startDurationTimer();
            } else if (state === "failed" || state === "closed") {
                this.endCall();
            } else if (state === "disconnected") {
                // Wait before ending — connection may recover
                if (!this._reconnectTimeout) {
                    this._reconnectTimeout = setTimeout(() => {
                        this._reconnectTimeout = null;
                        this.endCall();
                    }, 10000);
                }
            }
        };

        this.peerConnection.oniceconnectionstatechange = () => {
            const state = this.peerConnection?.iceConnectionState;
            console.log("[VoiceCall] ICE state:", state);

            if (state === "connected" || state === "completed") {
                // Cancel reconnect timeout if ICE recovered
                if (this._reconnectTimeout) {
                    clearTimeout(this._reconnectTimeout);
                    this._reconnectTimeout = null;
                }
                runInAction(() => {
                    this.status = "connected";
                });
                this.startDurationTimer();
            } else if (state === "failed") {
                this.endCall();
            }
        };
    }

    private async createOffer(): Promise<void> {
        if (!this.peerConnection) return;

        const offer = await this.peerConnection.createOffer();
        await this.peerConnection.setLocalDescription(offer);

        // Send offer via signaling
        this.signalingChannel.send({
            type: "broadcast",
            event: "offer",
            payload: { offer: this.peerConnection.localDescription },
        });
    }

    private subscribeToCall(callId: string, userId: string): void {
        this.callSubscription = supabase
            .channel(`call-status:${callId}`)
            .on(
                "postgres_changes",
                {
                    event: "UPDATE",
                    schema: "public",
                    table: "calls",
                    filter: `id=eq.${callId}`,
                },
                (payload: any) => {
                    const newStatus = payload.new?.status;
                    console.log("[VoiceCall] Call status updated:", newStatus);

                    if (newStatus === "rejected" || newStatus === "ended") {
                        this.sendBroadcast("call-ended", {});
                        this.cleanup();
                        runInAction(() => {
                            this.status = "idle";
                            this.callInfo = null;
                            this.duration = 0;
                        });
                    }
                },
            )
            .subscribe();
    }

    private sendBroadcast(event: string, payload: any): void {
        if (this.signalingChannel) {
            this.signalingChannel.send({
                type: "broadcast",
                event,
                payload,
            });
        }
    }

    private startDurationTimer(): void {
        this.stopDurationTimer();
        const startTime = Date.now();
        this.durationInterval = setInterval(() => {
            runInAction(() => {
                this.duration = Math.floor((Date.now() - startTime) / 1000);
            });
        }, 1000);
    }

    private stopDurationTimer(): void {
        if (this.durationInterval) {
            clearInterval(this.durationInterval);
            this.durationInterval = null;
        }
    }

    private cleanup(): void {
        // Close peer connection
        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
        }

        // Stop local stream
        if (this.localStream) {
            this.localStream.getTracks().forEach(track => track.stop());
            this.localStream = null;
        }

        // Unsubscribe from channels
        if (this.signalingChannel) {
            supabase.removeChannel(this.signalingChannel);
            this.signalingChannel = null;
        }

        if (this.callSubscription) {
            supabase.removeChannel(this.callSubscription);
            this.callSubscription = null;
        }

        this.stopDurationTimer();

        if (this._calleeReadyTimeout) {
            clearTimeout(this._calleeReadyTimeout);
            this._calleeReadyTimeout = null;
        }

        if (this._reconnectTimeout) {
            clearTimeout(this._reconnectTimeout);
            this._reconnectTimeout = null;
        }

        runInAction(() => {
            this.remoteStream = null;
            this.isMuted = false;
            this.isDeafened = false;
            this.error = null;
        });
    }

    /**
     * Format duration as MM:SS
     */
    formatDuration(): string {
        const mins = Math.floor(this.duration / 60);
        const secs = this.duration % 60;
        return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    }
}

// Singleton
export const voiceCallService = new VoiceCallService();

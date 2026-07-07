/**
 * VoiceChannelService — Multi-peer WebRTC mesh voice/video/screen
 *
 * Architecture:
 * - Audio: P2P mesh, every user hears every other
 * - Video: camera + screen share, rebuilt on every video state change
 * - Speaking detection: AnalyserNode on each remote audio track
 * - Signaling: Supabase Realtime broadcast
 * - Presence: voice_sessions table
 *
 * Key design decision: when video state changes (camera/screen toggle),
 * ALL peer connections are destroyed and rebuilt from scratch.
 * This guarantees the new tracks appear in the fresh SDP offers.
 */

import { action, makeAutoObservable, runInAction } from "mobx";

import { supabase } from "../supabase";
import { db } from "../supabase/database";

const STUN: RTCConfiguration = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
    ],
};

const SPEAKING_THRESHOLD = 25;
const SPEAKING_CLEAR_DELAY = 600;

export interface VoiceSession {
    userId: string;
    channelId: string;
    joinedAt: string;
    isMuted: boolean;
    isDeafened: boolean;
    hasVideo: boolean;
    hasScreen: boolean;
}

interface Peer {
    userId: string;
    pc: RTCPeerConnection;
}

class VoiceChannelService {
    currentChannelId: string | null = null;
    localStream: MediaStream | null = null;
    localVideoStream: MediaStream | null = null;
    isMuted = false;
    isDeafened = false;
    isCameraOn = false;
    isScreenSharing = false;
    sessions: Map<string, VoiceSession[]> = new Map();
    remoteStreams: Map<string, MediaStream> = new Map();
    speakingUsers: Set<string> = new Set();

    private remoteVideoEls: Map<string, HTMLVideoElement> = new Map();
    private peers: Map<string, Peer> = new Map();
    private signalChannel: any = null;
    private dbSub: any = null;
    private uid: string = "";
    private _presenceInterval: ReturnType<typeof setInterval> | null = null;
    private _audioContexts: Map<string, AudioContext> = new Map();
    private _audioSources: Map<string, MediaStreamAudioSourceNode> = new Map();
    private _analyserTimeouts: Map<string, ReturnType<typeof setTimeout>> = new Map();
    private _analyserCheckId: number = 0;
    private _channelId: string = "";
    private _userId: string = "";

    constructor() {
        makeAutoObservable(this, {
            localStream: false,
            peers: false,
            signalChannel: false,
            dbSub: false,
            uid: false,
            remoteVideoEls: false,
            _presenceInterval: false,
            _audioContexts: false,
            _audioSources: false,
            _analyserTimeouts: false,
            _analyserCheckId: false,
            _channelId: false,
            _userId: false,
            joinChannel: action,
            leaveChannel: action,
            toggleMute: action,
            toggleDeafen: action,
            toggleCamera: action,
            toggleScreenShare: action,
        });
    }

    get isConnected() { return this.currentChannelId !== null; }

    // ==================== JOIN / LEAVE ====================

    async joinChannel(channelId: string, userId: string): Promise<void> {
        if (this.currentChannelId) await this.leaveChannel(userId);
        this.uid = userId;
        this._channelId = channelId;
        this._userId = userId;

        try {
            this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (err: any) {
            throw new Error("Mikrofon izni verilmedi: " + err.message);
        }

        await db.joinVoiceChannel(userId, channelId);

        runInAction(() => {
            this.currentChannelId = channelId;
            this.isMuted = false;
            this.isDeafened = false;
            this.isCameraOn = false;
            this.isScreenSharing = false;
        });

        await this.loadSessions(channelId);
        this.setupSignaling(channelId, userId);
        this.startSpeakingDetection();

        await new Promise(r => setTimeout(r, 400));
        this.emit("user-joined", { userId });
        this.loadSessions(channelId);

        if (this._presenceInterval) clearInterval(this._presenceInterval);
        this._presenceInterval = setInterval(() => {
            if (this.currentChannelId) this.loadSessions(this.currentChannelId);
        }, 5000);

        console.log(`[VC] Joined. ${this.currentSessions.filter(s => s.userId !== userId).length} users in channel.`);
    }

    async leaveChannel(userId: string): Promise<void> {
        if (!this.currentChannelId) return;
        const ch = this.currentChannelId;

        this.emit("user-left", { userId });
        try { await db.leaveVoiceChannel(userId, ch); } catch {}

        this.destroyAllPeers();
        this.cleanupLocal();
        this.unsubscribe();
        this.stopSpeakingDetection();

        if (this._presenceInterval) { clearInterval(this._presenceInterval); this._presenceInterval = null; }

        runInAction(() => {
            this.currentChannelId = null;
            this.isMuted = false;
            this.isDeafened = false;
            this.isCameraOn = false;
            this.isScreenSharing = false;
            this.speakingUsers.clear();
        });

        const s = this.sessions.get(ch) || [];
        this.sessions.set(ch, s.filter(x => x.userId !== userId));
    }

    get currentSessions(): VoiceSession[] {
        return this.currentChannelId ? (this.sessions.get(this.currentChannelId) || []) : [];
    }

    // ==================== CONTROLS ====================

    toggleMute(): void {
        if (!this.localStream) return;
        const t = this.localStream.getAudioTracks()[0];
        if (t) {
            t.enabled = !t.enabled;
            runInAction(() => { this.isMuted = !t.enabled; });
            this.emitState();
            this.updateDbState();
        }
    }

    toggleDeafen(): void {
        runInAction(() => { this.isDeafened = !this.isDeafened; });
        if (this.isDeafened && !this.isMuted) this.toggleMute();
        else if (!this.isDeafened && this.isMuted) this.toggleMute();

        this.remoteVideoEls.forEach(el => {
            el.muted = this.isDeafened;
        });
        this.remoteStreams.forEach(stream => {
            stream.getAudioTracks().forEach(t => { t.enabled = !this.isDeafened; });
        });

        this.emitState();
        this.updateDbState();
    }

    async toggleCamera(): Promise<void> {
        if (this.isScreenSharing) return;

        if (this.isCameraOn) {
            // Turn off camera
            if (this.localVideoStream) {
                this.localVideoStream.getTracks().forEach(t => t.stop());
                this.localVideoStream = null;
            }
            runInAction(() => { this.isCameraOn = false; });
            this.emitState();
        } else {
            // Turn on camera
            try {
                const videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
                runInAction(() => {
                    this.localVideoStream = videoStream;
                    this.isCameraOn = true;
                });
                this.emitState();
            } catch (err) {
                console.warn("[VC] Camera error:", err);
                return;
            }
        }

        // Rebuild all peers with new tracks
        await this.rebuildAllPeers();
    }

    async toggleScreenShare(): Promise<void> {
        if (this.isScreenSharing) {
            // Stop screen share
            if (this.localVideoStream) {
                this.localVideoStream.getTracks().forEach(t => t.stop());
                this.localVideoStream = null;
            }

            if (this.isCameraOn) {
                // Switch back to camera
                try {
                    const cam = await navigator.mediaDevices.getUserMedia({ video: true });
                    runInAction(() => { this.localVideoStream = cam; });
                } catch {
                    runInAction(() => { this.isCameraOn = false; });
                }
            }

            runInAction(() => { this.isScreenSharing = false; });
            this.emitState();
        } else {
            // Start screen share
            try {
                const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
                const screenTrack = screenStream.getVideoTracks()[0];
                // Check if screen stream has audio (system audio)
                const screenAudioTracks = screenStream.getAudioTracks();

                screenTrack.onended = () => {
                    if (!this.isScreenSharing) return;
                    // Directly clean up screen share state
                    if (this.localVideoStream) {
                        this.localVideoStream.getTracks().forEach(t => t.stop());
                        this.localVideoStream = null;
                    }
                    if (this.isCameraOn) {
                        navigator.mediaDevices.getUserMedia({ video: true }).then(cam => {
                            runInAction(() => { this.localVideoStream = cam; });
                            this.rebuildAllPeers();
                        }).catch(() => {
                            runInAction(() => { this.isCameraOn = false; });
                            this.rebuildAllPeers();
                        });
                    } else {
                        this.rebuildAllPeers();
                    }
                    runInAction(() => { this.isScreenSharing = false; });
                    this.emitState();
                };

                // Stop any existing video stream
                if (this.localVideoStream) {
                    this.localVideoStream.getTracks().forEach(t => t.stop());
                }

                runInAction(() => {
                    this.localVideoStream = screenStream;
                    this.isScreenSharing = true;
                    this.isCameraOn = false;
                });
                this.emitState();
            } catch (err) {
                console.warn("[VC] Screen share error:", err);
                return;
            }
        }

        // Rebuild all peers with new tracks — this is the key
        // replaceTrack alone does NOT fire ontrack on the receiver
        await this.rebuildAllPeers();
    }

    // ==================== PEER REBUILD ====================

    /**
     * Destroy all existing peer connections and rebuild them from scratch.
     * This is the ONLY reliable way to ensure new video tracks appear on
     * the remote side. replaceTrack() does NOT fire ontrack on the receiver.
     */
    private async rebuildAllPeers() {
        const peerIds = [...this.peers.keys()];
        console.log(`[VC] Rebuilding ${peerIds.length} peers for video change`);

        // Destroy all existing peers
        this.destroyAllPeers();

        // Rebuild each peer from scratch
        for (const peerId of peerIds) {
            await this.createOfferFor(peerId);
        }
    }

    // ==================== SPEAKING DETECTION ====================

    private startSpeakingDetection() {
        this.stopSpeakingDetection();
        const checkId = ++this._analyserCheckId;
        const check = () => {
            if (checkId !== this._analyserCheckId) return;
            if (!this.currentChannelId) return;

            // Clean up audio contexts for users who left
            this._audioContexts.forEach((ctx, uid) => {
                if (!this.remoteStreams.has(uid)) {
                    try { ctx.close(); } catch {}
                    this._audioContexts.delete(uid);
                    this._audioSources.delete(uid);
                    runInAction(() => { this.speakingUsers.delete(uid); });
                }
            });

            this.remoteStreams.forEach((stream, userId) => {
                this.checkAudioLevel(userId, stream);
            });
            requestAnimationFrame(check);
        };
        setTimeout(() => {
            if (checkId !== this._analyserCheckId) return;
            if (this.currentChannelId) check();
        }, 500);
    }

    private checkAudioLevel(userId: string, stream: MediaStream) {
        const audioTracks = stream.getAudioTracks();
        if (audioTracks.length === 0) {
            if (this.speakingUsers.has(userId)) {
                runInAction(() => { this.speakingUsers.delete(userId); });
            }
            return;
        }

        let ctx = this._audioContexts.get(userId);
        let source = this._audioSources.get(userId);

        const needsNewSource = !ctx || !source || source.mediaStream !== stream;

        if (needsNewSource) {
            if (ctx) { try { ctx.close(); } catch {} }

            try {
                ctx = new AudioContext();
                source = ctx.createMediaStreamSource(stream);
                const analyser = ctx.createAnalyser();
                analyser.fftSize = 256;
                analyser.smoothingTimeConstant = 0.4;
                source.connect(analyser);
                this._audioContexts.set(userId, ctx);
                this._audioSources.set(userId, source);
                (ctx as any)._analyser = analyser;
            } catch {
                return;
            }
        }

        const analyser = (ctx as any)._analyser;
        if (!analyser) return;

        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);

        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;

        const isSpeaking = avg > SPEAKING_THRESHOLD;

        if (isSpeaking) {
            if (!this.speakingUsers.has(userId)) {
                runInAction(() => { this.speakingUsers.add(userId); });
            }
            const timeout = this._analyserTimeouts.get(userId);
            if (timeout) { clearTimeout(timeout); this._analyserTimeouts.delete(userId); }
        } else {
            if (this.speakingUsers.has(userId) && !this._analyserTimeouts.has(userId)) {
                const timeout = setTimeout(() => {
                    runInAction(() => { this.speakingUsers.delete(userId); });
                    this._analyserTimeouts.delete(userId);
                }, SPEAKING_CLEAR_DELAY);
                this._analyserTimeouts.set(userId, timeout);
            }
        }
    }

    private stopSpeakingDetection() {
        this._analyserCheckId++;
        this._audioContexts.forEach(ctx => {
            try { ctx.close(); } catch {}
        });
        this._audioContexts.clear();
        this._audioSources.clear();
        this._analyserTimeouts.forEach(t => clearTimeout(t));
        this._analyserTimeouts.clear();
        this.speakingUsers.clear();
    }

    // ==================== SIGNALING ====================

    private emit(event: string, payload: any) {
        if (this.signalChannel) this.signalChannel.send({ type: "broadcast", event, payload });
    }

    private emitState() {
        this.emit("state-update", {
            userId: this.uid,
            isMuted: this.isMuted,
            isDeafened: this.isDeafened,
            hasVideo: this.isCameraOn,
            hasScreen: this.isScreenSharing,
        });
    }

    private updateDbState() {
        if (this.currentChannelId && this.uid) {
            db.updateVoiceSessionState(this.uid, this.currentChannelId, this.isMuted, this.isDeafened);
        }
    }

    private setupSignaling(channelId: string, userId: string) {
        this.unsubscribe();

        this.dbSub = supabase
            .channel(`vc-db:${channelId}`)
            .on("postgres_changes", { event: "*", schema: "public", table: "voice_sessions", filter: `channel_id=eq.${channelId}` }, () => {
                this.loadSessions(channelId);
            })
            .subscribe();

        this.signalChannel = supabase.channel(`vc-sig:${channelId}`);

        this.signalChannel.on("broadcast", { event: "user-joined" }, async (p: any) => {
            const joinedId = p.payload.userId;
            if (joinedId === userId) return;
            console.log(`[VC] User joined: ${joinedId}`);
            this.loadSessions(channelId);
            await this.createOfferFor(joinedId);
        });

        this.signalChannel.on("broadcast", { event: "user-left" }, (p: any) => {
            const leftId = p.payload.userId;
            if (leftId === userId) return;
            console.log(`[VC] User left: ${leftId}`);
            this.removePeer(leftId);
            this.loadSessions(channelId);
        });

        this.signalChannel.on("broadcast", { event: "offer" }, async (p: any) => {
            const { from, offer } = p.payload;
            if (from === userId) return;
            console.log(`[VC] Offer from ${from}`);
            await this.handleOffer(from, offer);
        });

        this.signalChannel.on("broadcast", { event: "answer" }, async (p: any) => {
            const { from, answer } = p.payload;
            if (from === userId) return;
            const peer = this.peers.get(from);
            if (peer) {
                try {
                    if (peer.pc.signalingState === "have-local-offer") {
                        await peer.pc.setRemoteDescription(new RTCSessionDescription(answer));
                    }
                } catch (e) { console.warn(`[VC] answer err:`, e); }
            }
        });

        this.signalChannel.on("broadcast", { event: "ice" }, async (p: any) => {
            const { from, candidate } = p.payload;
            if (from === userId) return;
            const peer = this.peers.get(from);
            if (peer && candidate) {
                try { await peer.pc.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
            }
        });

        this.signalChannel.on("broadcast", { event: "state-update" }, (p: any) => {
            const { userId: uid, isMuted, isDeafened, hasVideo, hasScreen } = p.payload;
            if (uid === userId) return;
            const sessions = this.sessions.get(channelId) || [];
            const idx = sessions.findIndex(s => s.userId === uid);
            if (idx >= 0) {
                runInAction(() => {
                    sessions[idx] = { ...sessions[idx], isMuted, isDeafened, hasVideo: !!hasVideo, hasScreen: !!hasScreen };
                    this.sessions.set(channelId, [...sessions]);
                });
            }
        });

        this.signalChannel.subscribe();
    }

    private unsubscribe() {
        if (this.dbSub) { supabase.removeChannel(this.dbSub); this.dbSub = null; }
        if (this.signalChannel) { supabase.removeChannel(this.signalChannel); this.signalChannel = null; }
    }

    // ==================== WEBRTC ====================

    private createPeerFor(targetUserId: string): RTCPeerConnection {
        const pc = new RTCPeerConnection(STUN);

        // Add ALL local tracks
        if (this.localStream) {
            this.localStream.getTracks().forEach(t => pc.addTrack(t, this.localStream!));
        }
        if (this.localVideoStream) {
            this.localVideoStream.getTracks().forEach(t => pc.addTrack(t, this.localVideoStream!));
        }

        pc.ontrack = (ev) => {
            console.log(`[VC] Track from ${targetUserId}: ${ev.track.kind} (${ev.track.label}) streams=${ev.streams.length}`);
            const stream = ev.streams[0] || new MediaStream([ev.track]);

            const existing = this.remoteStreams.get(targetUserId);
            if (existing) {
                const existingTracks = existing.getTracks();
                const newTracks = stream.getTracks();
                for (const nt of newTracks) {
                    const idx = existingTracks.findIndex(et => et.id === nt.id);
                    if (idx >= 0) continue; // Already have this track

                    // Replace track of same kind
                    const oldIdx = existingTracks.findIndex(et => et.kind === nt.kind);
                    if (oldIdx >= 0) {
                        existing.removeTrack(existingTracks[oldIdx]);
                        existingTracks[oldIdx].stop();
                    }
                    existing.addTrack(nt);
                }
                // Create new MediaStream reference to trigger React re-render
                const updated = new MediaStream(existing.getTracks());
                runInAction(() => { this.remoteStreams.set(targetUserId, updated); });
            } else {
                this.attachRemote(targetUserId, stream);
            }
        };

        pc.onicecandidate = (ev) => {
            if (ev.candidate) this.emit("ice", { from: this.uid, candidate: ev.candidate });
        };

        pc.onconnectionstatechange = () => {
            if (pc.connectionState === "failed" || pc.connectionState === "closed") {
                this.removePeer(targetUserId);
            }
        };

        return pc;
    }

    private async createOfferFor(targetUserId: string) {
        this.removePeer(targetUserId);

        const pc = this.createPeerFor(targetUserId);
        this.peers.set(targetUserId, { userId: targetUserId, pc });

        try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            this.emit("offer", { from: this.uid, offer: pc.localDescription });
        } catch (err) {
            console.warn(`[VC] createOfferFor ${targetUserId} failed:`, err);
            this.removePeer(targetUserId);
        }
    }

    private async handleOffer(fromUserId: string, offer: any) {
        // If we already have a peer for this user and it's in a good state,
        // just answer on it instead of destroying and recreating
        const existingPeer = this.peers.get(fromUserId);
        if (existingPeer) {
            try {
                // Only handle if peer is in a state where it can accept an offer
                if (existingPeer.pc.signalingState === "stable" || existingPeer.pc.signalingState === "have-remote-offer") {
                    await existingPeer.pc.setRemoteDescription(new RTCSessionDescription(offer));
                    const answer = await existingPeer.pc.createAnswer();
                    await existingPeer.pc.setLocalDescription(answer);
                    this.emit("answer", { from: this.uid, answer: existingPeer.pc.localDescription });
                    return;
                }
            } catch (err) {
                console.warn(`[VC] handleOffer on existing peer failed, recreating:`, err);
            }
        }

        // Destroy old peer and create fresh one
        this.removePeer(fromUserId);

        const pc = this.createPeerFor(fromUserId);
        this.peers.set(fromUserId, { userId: fromUserId, pc });

        try {
            await pc.setRemoteDescription(new RTCSessionDescription(offer));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            this.emit("answer", { from: this.uid, answer: pc.localDescription });
        } catch (err) {
            console.warn(`[VC] handleOffer for ${fromUserId} failed:`, err);
            this.removePeer(fromUserId);
        }
    }

    // ==================== MEDIA ====================

    private attachRemote(userId: string, stream: MediaStream) {
        this.removeRemote(userId);
        runInAction(() => { this.remoteStreams.set(userId, stream); });

        const video = document.createElement("video");
        video.srcObject = stream;
        video.autoplay = true;
        video.playsInline = true;
        video.muted = this.isDeafened;
        video.id = `vc-remote-${userId}`;
        video.style.display = "none";
        document.body.appendChild(video);
        this.remoteVideoEls.set(userId, video);
    }

    private removeRemote(userId: string) {
        const el = this.remoteVideoEls.get(userId);
        if (el) { el.srcObject = null; el.remove(); this.remoteVideoEls.delete(userId); }
        runInAction(() => { this.remoteStreams.delete(userId); });
    }

    // ==================== CLEANUP ====================

    private removePeer(userId: string) {
        const p = this.peers.get(userId);
        if (p) { p.pc.close(); this.peers.delete(userId); }
        this.removeRemote(userId);
    }

    private destroyAllPeers() {
        this.peers.forEach(p => p.pc.close());
        this.peers.clear();
        this.remoteVideoEls.forEach(el => { el.srcObject = null; el.remove(); });
        this.remoteVideoEls.clear();
        runInAction(() => { this.remoteStreams.clear(); });
    }

    private cleanupLocal() {
        if (this.localStream) { this.localStream.getTracks().forEach(t => t.stop()); this.localStream = null; }
        if (this.localVideoStream) { this.localVideoStream.getTracks().forEach(t => t.stop()); this.localVideoStream = null; }
    }

    // ==================== DB ====================

    async loadSessions(channelId: string) {
        const raw = await db.getVoiceChannelSessions(channelId);
        const prev = this.sessions.get(channelId) || [];
        const prevMap = new Map(prev.map(s => [s.userId, s]));
        const sessions: VoiceSession[] = raw.map((s: any) => {
            const existing = prevMap.get(s.user_id);
            return {
                userId: s.user_id,
                channelId: s.channel_id,
                joinedAt: s.joined_at,
                isMuted: s.is_muted,
                isDeafened: s.is_deafened,
                hasVideo: existing?.hasVideo ?? false,
                hasScreen: existing?.hasScreen ?? false,
            };
        });
        runInAction(() => { this.sessions.set(channelId, sessions); });
    }
}

export const voiceChannelService = new VoiceChannelService();

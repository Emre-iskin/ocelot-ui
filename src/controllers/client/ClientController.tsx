import { action, computed, makeAutoObservable, observable, ObservableMap, runInAction } from "mobx";
import { ulid, decodeTime } from "ulid";

import { injectController } from "../../lib/window";
import { authService, db, supabase, setCachedSession } from "../../lib/supabase";
import type { User, Session, Channel, Message, Profile } from "../../lib/supabase";
import { getDefaultAvatar, getDefaultAvatarFromId } from "../../lib/defaultAvatar";
import { CURRENT_PLATFORM } from "../../lib/platform";

import { state } from "../../mobx/State";
import Auth from "../../mobx/stores/Auth";

const MIME_FROM_EXT: Record<string, string> = {
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif",
    webp: "image/webp", svg: "image/svg+xml", mp4: "video/mp4", webm: "video/webm",
    mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", pdf: "application/pdf",
    zip: "application/zip", json: "application/json", txt: "text/plain",
};
const IMG_EXTS = ["jpg","jpeg","png","gif","webp","bmp","svg","ico"];
const VID_EXTS = ["mp4","webm","mov","avi","mkv"];
const AUD_EXTS = ["mp3","wav","ogg","flac","m4a","aac"];
const TXT_EXTS = ["txt","js","ts","tsx","jsx","py","java","c","cpp","h","css","html","json","xml","md","sql","sh","yaml","yml","toml","ini","cfg","log","csv","rb","go","rs","php","swift","kt"];

function mapAttachments(raw: any[]): any[] {
    return raw.map((att: any, i: number) => {
        const url = typeof att === "string" ? att : att?.url || "";
        const fileName = typeof att === "string" ? (url.split("/").pop()?.split("?")[0] || "file") : (att?.name || "file");
        const fileSize = typeof att === "string" ? 0 : (att?.size || 0);
        const ext = fileName.split(".").pop()?.toLowerCase() || "";
        const metaType = IMG_EXTS.includes(ext) ? "Image" : VID_EXTS.includes(ext) ? "Video" : AUD_EXTS.includes(ext) ? "Audio" : TXT_EXTS.includes(ext) ? "Text" : "File";
        return {
            _id: `${i}_${url.split("/").pop()}`,
            tag: "attachments",
            filename: fileName,
            metadata: metaType === "Image" ? { type: "Image", width: 480, height: 270 }
                : metaType === "Video" ? { type: "Video", width: 480, height: 270 }
                : metaType === "Audio" ? { type: "Audio" }
                : metaType === "Text" ? { type: "Text" }
                : { type: "File" },
            content_type: MIME_FROM_EXT[ext] || "application/octet-stream",
            size: fileSize,
            generateFileURL() { return url; },
        };
    });
}

import { modalController } from "../modals/ModalController";

// ==================== COMPATIBILITY TYPES ====================

type Nullable<T> = T | null | undefined;

interface RevoltUser {
    _id: string;
    username: string;
    discriminator: string;
    display_name: Nullable<string>;
    avatar: Nullable<string>;
    permission: number;
    defaultAvatarURL: string;
    avatarURL: string;
    online: boolean;
    relationship: string;
    bot?: Nullable<{ owner: string }>;
    flags?: Nullable<number>;
    generateAvatarURL: () => string;
    generateDefaultAvatar: () => string;
    fetchProfile: () => Promise<unknown>;
    fetchRelationship: () => Promise<number>;
    addFriend: () => Promise<void>;
    removeFriend: () => Promise<void>;
    unblockUser: () => Promise<void>;
    openDM: () => Promise<RevoltChannel>;
}

interface RevoltServer {
    _id: string;
    name: string;
    owner: string;
    icon: Nullable<{ _id: string; tag: string; filename: string }>;
    channel_ids: string[];
    channels: RevoltChannel[];
    roles?: Record<string, { name: string; rank?: number; hoist?: boolean }>;
    generateIconURL(): string;
    syncMembers(_skipOffline?: boolean): Promise<void>;
    havePermission(_perm: string): boolean;
    member(_userId: string): RevoltMember | undefined;
}

interface RevoltChannel {
    _id: string;
    channel_type: string;
    name: Nullable<string>;
    server_id: Nullable<string>;
    recipients?: string[];
    recipient_ids?: string[];
    recipient?: RevoltUser;
    active?: boolean;
    server?: RevoltServer;
    client?: ClientController;
    isUnread(_notifications?: unknown): boolean;
    getMentions(_notifications?: unknown): unknown[];
    sendMessage(_data: unknown): Promise<unknown>;
    createInvite(): Promise<{ _id: string }>;
}

interface RevoltMember {
    _id: { server: string; user: string };
    nickname: Nullable<string>;
    user: RevoltUser;
    roles?: string[];
    hasPermission(_channel: unknown, _perm: string): boolean;
}

interface RevoltEmoji {
    _id: string;
    name: string;
    url: string;
}

interface RevoltBot {
    _id: string;
    username: string;
    owner: string;
}

interface RevoltConfig {
    revolt: string;
    features: {
        autumn: { url: string };
        viper: { url: string };
        proxy: { url: string };
        captcha: { enabled: boolean; key: string };
    };
}

interface ClientOptions {
    heartbeat: number;
    apiURL: string;
    debug: boolean;
    autoReconnect: boolean;
}

interface MockWebSocketClient {
    connected: boolean;
    ready: boolean;
    ping: number;
    disconnect(): void;
    send(notification: unknown): void;
    connect(): Promise<void>;
}

interface MockAPI {
    get(url: string): Promise<{ data: unknown }>;
    post(url: string, data?: unknown): Promise<{ data: unknown }>;
    delete(url: string): Promise<{ data: unknown }>;
    patch(url: string, data?: unknown): Promise<{ data: unknown }>;
    put(url: string, data?: unknown): Promise<{ data: unknown }>;
}

interface MockBots {
    fetch(id: string): Promise<any>;
    fetchOwned(): Promise<any[]>;
    create(options: { name: string }): Promise<any>;
    edit(id: string, changes: any): Promise<any>;
    delete(id: string): Promise<void>;
    fetchPublic(id: string): Promise<any>;
    invite(id: string, options: any): Promise<void>;
}

// Collection-like wrapper around ObservableMap
class MockCollection<K, V> extends ObservableMap<K, V> {
    private _editCallback?: (data: any) => Promise<void>;

    constructor(entries?: [K, V][]) {
        super();
        if (entries) {
            for (const [k, v] of entries) {
                this.set(k, v);
            }
        }
    }

    setEditCallback(cb: (data: any) => Promise<void>) {
        this._editCallback = cb;
    }

    async edit(data: any) {
        if (this._editCallback) {
            await this._editCallback(data);
        }
    }

    getKey(key: { server: string; user: string }): V | undefined {
        const compositeKey = JSON.stringify(key);
        return this.get(compositeKey as unknown as K);
    }

    hasKey(key: { server: string; user: string }): boolean {
        const compositeKey = JSON.stringify(key);
        return this.has(compositeKey as unknown as K);
    }

    setKey(key: { server: string; user: string }, value: V): this {
        const compositeKey = JSON.stringify(key);
        this.set(compositeKey as unknown as K, value);
        return this;
    }

    deleteKey(key: { server: string; user: string }): boolean {
        const compositeKey = JSON.stringify(key);
        return this.delete(compositeKey as unknown as K);
    }
}

// ==================== CLIENT CONTROLLER ====================

class ClientController {
    private currentUser: User | null;
    private sessions: ObservableMap<string, Session>;
    private current: string | null;
    private _messages: ObservableMap<string, Message[]>;
    private _servers: MockCollection<string, RevoltServer>;
    private _channels: MockCollection<string, RevoltChannel>;
    private _readReceipts: ObservableMap<string, ObservableMap<string, { message_id: string; read_at: string }>>;

    // EventEmitter shim for revolt.js compat
    private _listeners: Record<string, Function[]> = {};

    addListener(event: string, fn: Function) {
        if (!this._listeners[event]) this._listeners[event] = [];
        this._listeners[event].push(fn);
    }

    removeListener(event: string, fn: Function) {
        if (!this._listeners[event]) return;
        this._listeners[event] = this._listeners[event].filter((f) => f !== fn);
    }

    emit(event: string, ...args: any[]) {
        const fns = this._listeners[event];
        if (fns) {
            for (const fn of fns) {
                try { fn(...args); } catch (e) { console.error(`[emit ${event}]`, e); }
            }
        }
    }
    private _members: MockCollection<string, RevoltMember>;
    private _users: MockCollection<string, RevoltUser>;
    private _emojis: MockCollection<string, RevoltEmoji>;
    channels: ObservableMap<string, any> & { exists(key: string): boolean };

    constructor() {
        this.currentUser = null;
        this.sessions = new ObservableMap();
        this.current = null;
        const channelsMap: any = new ObservableMap<string, any>();
        channelsMap.exists = (key: string) => channelsMap.has(key);
        this.channels = channelsMap;
        this._messages = new ObservableMap();
        this._servers = new MockCollection();
        this._members = new MockCollection();
        this._users = new MockCollection();
        this._emojis = new MockCollection();
        this._readReceipts = new ObservableMap();

        // Users collection edit callback for avatar/banner updates
        const self = this;
        this._users.setEditCallback(async (data: any) => {
            if (!self.currentUser) return;
            const updates: any = {};
            if (data.avatar) {
                updates.avatar = data.avatar;
            }
            if (data.remove?.includes("Avatar")) {
                updates.avatar = null;
            }
            if (data.remove?.includes("ProfileBackground")) {
                updates.banner = null;
            }
            if (data.display_name !== undefined) {
                updates.display_name = data.display_name;
            }
            if (data.profile?.background !== undefined) {
                updates.banner = data.profile.background;
            }
            if (data.profile?.content !== undefined) {
                updates.about_me = data.profile.content;
            }
            if (Object.keys(updates).length > 0) {
                console.log("[Profile] Saving updates:", updates);
                // Try update first, insert if not exists
                const { error } = await supabase
                    .from("profiles")
                    .update(updates)
                    .eq("user_id", self.currentUser.id);
                if (error) {
                    console.error("[Profile] Update failed:", error.message);
                    const { error: insertError } = await supabase.from("profiles").insert({
                        user_id: self.currentUser.id,
                        username: self.currentUser.username || "Unknown",
                        discriminator: self.currentUser.discriminator || "0001",
                        ...updates,
                    });
                    if (insertError) {
                        console.error("[Profile] Insert also failed:", insertError.message);
                    }
                }
                runInAction(() => {
                    self.currentUser = { ...self.currentUser!, ...updates } as any;
                    // Refresh the user object in the map
                    const existing = self._users.get(self.currentUser.id);
                    if (existing) {
                        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
                        const defaultAvatar = `${supabaseUrl}/storage/v1/object/public/avatars/default`;
                        if (updates.avatar !== undefined) {
                            existing.avatar = updates.avatar;
                            existing.avatarURL = updates.avatar || defaultAvatar;
                        }
                        if (updates.display_name !== undefined) existing.display_name = updates.display_name;
                        if (updates.banner !== undefined) (existing as any).banner = updates.banner;
                        if (updates.about_me !== undefined) (existing as any).about = updates.about_me;
                    }
                });
            }
        });

        makeAutoObservable(this, {
            _lastSignInUserId: false,
            _presenceSubscription: false,
            _listeners: false,
            addListener: false,
            removeListener: false,
            emit: false,
        });

        // Add createServer method to servers collection (revolt.js compat)
        (this._servers as any).createServer = async (opts: { name: string }) => {
            return this.createServer(opts.name);
        };

        this.login = this.login.bind(this);
        this.register = this.register.bind(this);
        this.logoutCurrent = this.logoutCurrent.bind(this);

        injectController("client", this);

        supabase.auth.onAuthStateChange(async (event: string, session: unknown) => {
            const s = session as { user?: { id: string; user_metadata?: Record<string, string>; email?: string; created_at?: string } } | null;
            setCachedSession(session as Session | null);
            if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && s?.user) {
                await this.handleSignIn(s.user);
            } else if (event === "SIGNED_OUT") {
                this.handleSignOut();
            }
        });
    }

    // ==================== COMPATIBILITY GETTERS ====================

    get user(): Nullable<RevoltUser> {
        if (!this.currentUser) return undefined;
        return this.mapUserToRevolt(this.currentUser, "Self");
    }

    get users(): MockCollection<string, RevoltUser> {
        return this._users;
    }

    get servers(): MockCollection<string, RevoltServer> {
        return this._servers;
    }

    get members(): MockCollection<string, RevoltMember> {
        return this._members;
    }

    get emojis(): MockCollection<string, RevoltEmoji> {
        return this._emojis;
    }

    get session(): string | undefined {
        if (!this.current) return undefined;
        const s = this.sessions.get(this.current);
        return s?.access_token;
    }

    get api(): MockAPI {
        const route = (url: string): string | null => {
            if (url.includes("/users")) return "profiles";
            return null;
        };

        return {
            get: async (url: string) => {
                if (url.includes("/auth")) return { data: {} };
                const table = route(url);
                if (!table) return { data: {} };
                const { data, error } = await supabase.from(table).select("*");
                if (error) throw error;
                return { data };
            },
            post: async (url: string, body?: unknown) => {
                if (url.includes("/auth")) return { data: {} };
                if (url.includes("/users/friend")) {
                    const b = body as { username?: string };
                    if (b?.username) {
                        const username = b.username.split("#")[0];
                        const { data: profiles } = await supabase
                            .from("profiles")
                            .select("user_id")
                            .eq("username", username)
                            .maybeSingle();
                        if (profiles) {
                            await authService.addFriend(profiles.user_id);
                            // Update relationship in local collection
                            const existing = this._users.get(profiles.user_id);
                            if (existing) {
                                runInAction(() => { existing.relationship = "Friend"; });
                            }
                        }
                    }
                    return { data: {} };
                }
                if (url.includes("/servers/create")) {
                    const b = body as { name?: string };
                    if (b?.name && this.currentUser) {
                        const server = await db.createServer(b.name, this.currentUser.id);
                        const channelsData = await db.getServerChannels(server.id);
                        const channelIds = channelsData.map(c => c.id);
                        const revoltServer = this.mapServerToRevolt(server, channelIds);
                        runInAction(() => {
                            this._servers.set(server.id, revoltServer);
                            for (const ch of channelsData) {
                                this.channels.set(ch.id, this.mapChannelToRevolt(ch));
                            }
                        });
                        return { data: { _id: server.id, server: revoltServer, channels: channelsData } };
                    }
                }
                if (url.includes("/servers/") && url.includes("/channels")) {
                    const b = body as { name?: string; channel_type?: string };
                    const serverId = url.split("/")[2];
                    if (b?.name && serverId) {
                        const channel = await db.createChannel(serverId, b.name, (b.channel_type as any) || "text");
                        const existing = this._servers.get(serverId);
                        if (existing) {
                            runInAction(() => {
                                existing.channel_ids.push(channel.id);
                                this.channels.set(channel.id, this.mapChannelToRevolt(channel));
                            });
                        }
                        return { data: channel };
                    }
                }
                if (url.includes("/servers/") && url.includes("/bans")) {
                    const serverId = url.split("/")[2];
                    const b = body as { user_id?: string; reason?: string };
                    if (serverId && b?.user_id) {
                        await db.banServerMember(serverId, b.user_id, b.reason);
                        return { data: null };
                    }
                }
                if (url.includes("/servers/") && url.includes("/invites")) {
                    const serverId = url.split("/")[2];
                    if (serverId) {
                        return { data: { code: "Testers" } };
                    }
                }
                const table = route(url);
                if (!table) return { data: {} };
                const { data, error } = await supabase.from(table).insert(body as Record<string, unknown>).select();
                if (error) throw error;
                return { data };
            },
            delete: async (url: string) => {
                if (url.includes("/servers/") && url.includes("/members/")) {
                    const parts = url.split("/");
                    const serverId = parts[2];
                    const memberId = parts[4];
                    if (serverId && memberId) {
                        await db.kickServerMember(serverId, memberId);
                        runInAction(() => {
                            this._members.delete(JSON.stringify({ server: serverId, user: memberId }) as unknown as string);
                        });
                        return { data: null };
                    }
                }
                if (url.includes("/servers/") && url.includes("/bans/")) {
                    const parts = url.split("/");
                    const serverId = parts[2];
                    const userId = parts[4];
                    if (serverId && userId) {
                        await db.unbanServerMember(serverId, userId);
                        return { data: null };
                    }
                }
                if (url.includes("/servers/") && url.includes("/invites/")) {
                    const parts = url.split("/");
                    const inviteCode = parts[4];
                    if (inviteCode) {
                        await db.deleteServerInvite(inviteCode);
                        return { data: null };
                    }
                }
                if (url.includes("/servers/")) {
                    const serverId = url.split("/")[2];
                    if (serverId && !url.includes("/members")) {
                        await supabase.from("servers").delete().eq("id", serverId);
                        runInAction(() => {
                            this._servers.delete(serverId);
                        });
                        return { data: null };
                    }
                }
                if (url.includes("/users/") && url.includes("/friend")) {
                    const userId = url.split("/")[2];
                    if (userId) {
                        await authService.findAndRemoveFriend(userId);
                        runInAction(() => {
                            this._users.delete(userId);
                        });
                        return { data: null };
                    }
                }
                const table = route(url);
                if (!table) return { data: null };
                const { error } = await supabase.from(table).delete();
                if (error) throw error;
                return { data: null };
            },
            patch: async (url: string, body?: unknown) => {
                if (url.includes("/auth")) return { data: {} };
                if (url.includes("/servers/") && url.includes("/roles/ranks")) {
                    // Role reorder
                    const b = body as { ranks?: string[] };
                    if (b?.ranks) {
                        for (let i = 0; i < b.ranks.length; i++) {
                            await db.setServerRoleRank(b.ranks[i], i);
                        }
                        return { data: null };
                    }
                }
                if (url.includes("/servers/") && !url.includes("/channels")) {
                    const serverId = url.split("/")[2];
                    const b = body as Record<string, unknown>;
                    if (serverId && b) {
                        const { error } = await supabase.from("servers").update(b).eq("id", serverId);
                        if (error) throw error;
                        const existing = this._servers.get(serverId);
                        if (existing && b.name) {
                            runInAction(() => { existing.name = b.name as string; });
                        }
                        return { data: existing };
                    }
                }
                if (url.includes("/channels/")) {
                    const channelId = url.split("/")[2];
                    const b = body as Record<string, unknown>;
                    if (channelId && b) {
                        const { error } = await supabase.from("channels").update(b).eq("id", channelId);
                        if (error) throw error;
                        const existing = this.channels.get(channelId);
                        if (existing && b.name) {
                            runInAction(() => { existing.name = b.name as string; });
                        }
                        return { data: existing };
                    }
                }
                if (url.includes("/users/@me/username")) {
                    const b = body as { username?: string };
                    if (b?.username && this.currentUser) {
                        const { error } = await supabase
                            .from("profiles")
                            .update({ username: b.username })
                            .eq("user_id", this.currentUser.id);
                        if (error) throw error;
                        runInAction(() => { this.currentUser!.username = b.username!; });
                        return { data: {} };
                    }
                }
                const table = route(url);
                if (!table) return { data: {} };
                const { data, error } = await supabase.from(table).update(body as Record<string, unknown>).select();
                if (error) throw error;
                return { data };
            },
            put: async (url: string, body?: unknown) => {
                if (url.includes("/auth")) return { data: {} };
                const table = route(url);
                if (!table) return { data: {} };
                const { data, error } = await supabase.from(table).upsert(body as Record<string, unknown>).select();
                if (error) throw error;
                return { data };
            },
        };
    }

    get websocket(): MockWebSocketClient {
        return {
            connected: true,
            ready: true,
            ping: 0,
            disconnect() {},
            send() {},
            async connect() {},
        };
    }

    async syncSetSettings(data: Record<string, any>) {
        if (!this.currentUser) {
            console.warn("[syncSetSettings] No currentUser");
            return;
        }
        for (const [key, value] of Object.entries(data)) {
            const { error } = await supabase.from("user_settings").upsert({
                user_id: this.currentUser.id,
                key,
                value,
            }, { onConflict: "user_id,key" });
            if (error) {
                console.error(`[syncSetSettings] Error saving "${key}":`, error.message);
            } else {
                console.log(`[syncSetSettings] OK key="${key}"`);
            }
        }
    }

    async syncFetchSettings(keys: string[]): Promise<Record<string, [number, string]>> {
        if (!this.currentUser) {
            console.warn("[syncFetchSettings] No currentUser");
            return {};
        }
        const result: Record<string, [number, string]> = {};
        const { data, error } = await supabase
            .from("user_settings")
            .select("key, value")
            .eq("user_id", this.currentUser.id)
            .in("key", keys);
        if (error) {
            console.error("[syncFetchSettings] Error:", error.message);
            return {};
        }
        console.log("[syncFetchSettings] Got", data?.length ?? 0, "rows");
        for (const row of data || []) {
            result[row.key] = [0, JSON.stringify(row.value)];
        }
        return result;
    }

    get configuration(): RevoltConfig {
        return {
            revolt: "ocelot",
            features: {
                autumn: { url: "" },
                viper: { url: "" },
                proxy: { url: "" },
                captcha: { enabled: false, key: "" },
            },
        };
    }

    get options(): ClientOptions {
        return {
            heartbeat: 30,
            apiURL: "",
            debug: false,
            autoReconnect: true,
        };
    }

    get bots(): MockBots {
        const self = this;
        return {
            async fetch(id: string) {
                const bot = await db.getBot(id);
                if (!bot) throw new Error("Bot not found");
                const userObj = self._users.get(bot.owner_id) || self.mapUserToRevolt({
                    id: bot.owner_id, username: "Unknown", discriminator: "0000",
                } as User, "None");
                return {
                    _id: bot.id,
                    username: bot.name,
                    owner: bot.owner_id,
                    token: bot.token,
                    public: bot.public,
                    interactions_url: bot.interactions_url,
                    user: userObj,
                };
            },
            async fetchOwned() {
                if (!self.currentUser) return [];
                try {
                    const bots = await db.getBotsByOwner(self.currentUser.id);
                    return bots.map((bot: any) => ({
                        _id: bot.id,
                        username: bot.name,
                        owner: bot.owner_id,
                        token: bot.token,
                        public: bot.public,
                        interactions_url: bot.interactions_url,
                        description: bot.description,
                        avatar: bot.avatar,
                        created_at: bot.created_at,
                        user: self._users.get(bot.owner_id) || self.mapUserToRevolt({
                            id: bot.owner_id, username: bot.name, discriminator: "0000",
                        } as User, "None"),
                    }));
                } catch {
                    return [];
                }
            },
            async create({ name }: { name: string }) {
                if (!self.currentUser) throw new Error("Not authenticated");
                const bot = await db.createBot(self.currentUser.id, name);
                const botUser = self.mapUserToRevolt({
                    id: bot.id, username: bot.name, discriminator: "0001",
                    createdAt: bot.created_at,
                } as User, "None");
                runInAction(() => {
                    (botUser as any).bot = { owner: self.currentUser!.id };
                    self._users.set(bot.id, botUser);
                });
                return {
                    bot: {
                        _id: bot.id,
                        username: bot.name,
                        owner: bot.owner_id,
                        token: bot.token,
                        public: bot.public,
                        interactions_url: bot.interactions_url,
                        user: botUser,
                    },
                };
            },
            async edit(id: string, changes: any) {
                const updateData: any = {};
                if (changes.name) updateData.name = changes.name;
                if (typeof changes.public === "boolean") updateData.public = changes.public;
                if (changes.interactions_url) updateData.interactions_url = changes.interactions_url;
                if (changes.remove?.includes("InteractionsURL")) updateData.interactions_url = null;
                if (changes.remove?.includes("Token")) {
                    const newToken = await db.resetBotToken(id);
                    return { bot: { _id: id, token: newToken } };
                }
                const bot = await db.editBot(id, updateData);
                return { bot: { _id: bot.id, username: bot.name, public: bot.public, interactions_url: bot.interactions_url } };
            },
            async delete(id: string) {
                await db.deleteBot(id);
            },
            async fetchPublic(id: string) {
                const bot = await db.getBot(id);
                if (!bot) throw new Error("Bot not found");
                return { _id: bot.id, username: bot.name, avatar: bot.avatar, description: bot.description };
            },
            async invite(_id: string, _options: any) {
                // Not needed for Supabase backend
            },
        };
    }

    getAvailableClient(): ClientController | undefined {
        return this.currentUser ? this : undefined;
    }

    get unreads() {
        const self = this;
        return {
            markRead(channelId: string, messageId: string, _a?: boolean, _b?: boolean) {
                if (!self.currentUser) return;
                db.markChannelRead(channelId, self.currentUser.id, messageId).catch(() => {});
                // Update app badge after marking read
                setTimeout(() => {
                    let totalUnread = 0;
                    for (const ch of self.channels.values()) {
                        if (ch.isUnread()) totalUnread++;
                    }
                    try {
                        if ("setAppBadge" in navigator) {
                            if (totalUnread > 0) {
                                (navigator as any).setAppBadge(totalUnread);
                            } else {
                                (navigator as any).clearAppBadge();
                            }
                        }
                    } catch {}
                }, 100);
            },
            markMultipleRead(_channelIds: string[]) {},
        };
    }

    generateFileURL(
        attachment?: { tag?: string; _id?: string; content_type?: string; metadata?: unknown; generateFileURL?: () => string } | string,
        options?: { max_side?: number },
        _animate?: boolean,
    ): string | undefined {
        if (typeof attachment === "string") {
            return attachment || undefined;
        }
        if (typeof attachment?.generateFileURL === "function") {
            return attachment.generateFileURL();
        }
        if (!attachment?._id) return undefined;
        if (attachment._id.startsWith("http")) return attachment._id;
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const bucket = attachment.tag?.toLowerCase() === "avatars"
            ? "avatars"
            : attachment.tag?.toLowerCase() === "banners"
                ? "banners"
                : "attachments";
        return `${supabaseUrl}/storage/v1/object/public/${bucket}/${attachment._id}`;
    }

    proxyFile(url: string): string | undefined {
        if (!url) return undefined;
        if (url.startsWith("http")) return url;
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        return `${supabaseUrl}/storage/v1/object/public/attachments/${url}`;
    }

    // ==================== HELPER METHODS ====================

    private mapUserToRevolt(user: User, relationship: string = "None"): RevoltUser {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const self = this;
        const obj: any = observable.object({
            _id: user.id,
            username: user.username,
            discriminator: user.discriminator,
            display_name: user.displayName || null,
            avatar: user.avatar || null,
            custom_status: user.custom_status || null,
            avatar_frame_id: user.avatar_frame_id || null,
            permission: -1,
            get defaultAvatarURL() { return getDefaultAvatar(user.discriminator || "0001"); },
            online: true,
            relationship,
            bot: null,
            flags: null,
            get status() { return { text: obj.custom_status || undefined }; },
            generateDefaultAvatar() { return getDefaultAvatar(user.discriminator || "0001"); },
            async fetchProfile() {
                console.log("[fetchProfile] Loading profile for user:", user.id);
                const { data, error } = await supabase
                    .from("profiles")
                    .select("about_me, banner")
                    .eq("user_id", user.id)
                    .single();
                if (error) {
                    console.error("[fetchProfile] Error:", error.message);
                    return {};
                }
                console.log("[fetchProfile] Got data:", data);
                return {
                    content: data?.about_me || undefined,
                    background: data?.banner || undefined,
                };
            },
            fetchRelationship() { return Promise.resolve(0); },
            fetchMutual() { return Promise.resolve([]); },
            addFriend() {
                return authService.addFriend(user.id).then(() => {
                    runInAction(() => {
                        const existing = self._users.get(user.id);
                        if (existing) {
                            existing.relationship = "Friend";
                        } else {
                            self._users.set(user.id, self.mapUserToRevolt(user, "Friend"));
                        }
                    });
                });
            },
            removeFriend() {
                return authService.findAndRemoveFriend(user.id).then(() => {
                    runInAction(() => {
                        self._users.delete(user.id);
                    });
                });
            },
            unblockUser() {
                return Promise.resolve();
            },
            openDM() {
                const channels = [...self.channels.values()];
                const dm = channels.find(
                    (c: any) => c.channel_type === "DirectMessage" && c.recipient_ids?.includes(user.id),
                );
                if (dm) return Promise.resolve(dm);
                return db.createDMChannel(self.currentUser!.id, user.id).then((ch: any) => {
                    const revoltCh = self.mapChannelToRevolt(ch);
                    self.channels.set(ch.id, revoltCh);
                    return revoltCh;
                });
            },
        } as RevoltUser);

        // avatarURL must be a getter so it picks up avatar changes
        Object.defineProperty(obj, "avatarURL", {
            get() {
                return obj.avatar || getDefaultAvatar(user.discriminator || "0001");
            },
            enumerable: true,
        });
        obj.generateAvatarURL = function() {
            return obj.avatar || getDefaultAvatar(user.discriminator || "0001");
        };

        return obj;
    }

    private mapChannelToRevolt(channel: Channel): RevoltChannel {
        const self = this;
        const channelType = channel.type === "text" ? "TextChannel"
            : channel.type === "voice" ? "VoiceChannel"
            : channel.type === "dm" ? "DirectMessage"
            : channel.type === "group" ? "Group"
            : "TextChannel";

        // Resolve recipient for DMs
        let recipient: RevoltUser | undefined;
        let recipient_ids: string[] | undefined;
        if (channelType === "DirectMessage" && channel.id) {
            // For DMs, find the other user from channel_members
            // (loaded during getUserDMChannels)
            recipient_ids = [];
        }
        if (channelType === "Group" && channel.id) {
            recipient_ids = [];
        }

        // Find recipient user from the channel's stored data
        const dmData = (channel as any)._dm_recipients;

        const revoltChannel: RevoltChannel = {
            _id: channel.id,
            channel_type: channelType,
            name: channel.name,
            server_id: channel.server_id,
            active: true,
            get last_message_id_or_past() {
                return (channel as any)._last_msg_id || new Date(0).toISOString();
            },
            get client() { return self; },
            get server() {
                if (!channel.server_id) return undefined;
                return self._servers.get(channel.server_id);
            },
            set server(_val: any) { /* no-op: server is derived from server_id */ },
            get recipient_ids() {
                const stored = (channel as any)._dm_recipients;
                return stored || recipient_ids || [];
            },
            set recipient_ids(val: any) {
                (channel as any)._dm_recipients = val;
            },
            typing: [],
            isUnread(_notifications?: unknown) {
                if (!self.currentUser) return false;
                const channelRead = self._readReceipts.get(channel.id);
                if (!channelRead) return true;
                const read = channelRead.get(self.currentUser.id);
                if (!read) return true;
                // Use cached last message ID
                const cached = (channel as any)._last_msg_id;
                if (!cached) return false;
                return read.message_id < cached;
            },
            getMentions(_notifications?: unknown) {
                return [];
            },
            havePermission(_perm: string) { return true; },
            sendMessage(data: any) {
                const content = typeof data === "string" ? data : data?.content || "";
                const attachments = data?.attachments || [];
                return self.sendMessage(channel.id, content, attachments);
            },
            async fetchMessagesWithUsers(options: any = {}): Promise<{ messages: any[]; users: any[]; members?: any[] }> {
                const result = await db.getChannelMessagesWithUsers(channel.id, {
                    limit: options.limit || 50,
                    before: options.before,
                    after: options.after,
                });

                const mappedMessages = result.messages.map((msg: any) => {
                    const authorUser = self._users.get(msg.author_id) || self.mapUserToRevolt({
                        id: msg.author_id, username: "Unknown", discriminator: "0000",
                        createdAt: msg.created_at,
                    } as User, "None");

                    // Use message id directly (should be ULID from sendMessage)
                    // If it's a UUID (old data), generate a ULID from created_at
                    let msgId = msg.id;
                    try {
                        // Try to decode as ULID - will throw if it's a UUID
                        decodeTime(msgId);
                    } catch {
                        // Generate ULID from created_at timestamp
                        msgId = ulid(new Date(msg.created_at).getTime());
                    }

                    return {
                        _id: msgId,
                        channel_id: msg.channel_id,
                        author_id: msg.author_id,
                        content: msg.content,
                        edited: msg.edited_at || undefined,
                        system: undefined,
                        attachments: (msg.attachments && Array.isArray(msg.attachments) && msg.attachments.length > 0)
                            ? mapAttachments(msg.attachments) : undefined,
                        embeds: undefined,
                        mention_ids: undefined,
                        reply_ids: undefined,
                        masquerade: undefined,
                        interactions: undefined,
                        reactions: observable.map(
                            Object.fromEntries(
                                Object.entries(msg.reactions || {}).map(
                                    ([emoji, users]) => [emoji, new Set(users as string[])],
                                ),
                            ),
                        ),
                        nonce: undefined,
                        webhook: undefined,
                        client: self,
                        get channel() { return self.channels.get(msg.channel_id); },
                        get author() { return self._users.get(msg.author_id); },
                        get member() { return undefined; },
                        get avatarURL() { return authorUser?.avatarURL; },
                        get animatedAvatarURL() { return authorUser?.avatarURL; },
                        get roleColour() { return undefined; },
                        get asSystemMessage() { return { type: "none" }; },
                        get hasAttachments() { return Array.isArray((this as any).attachments) && (this as any).attachments.length > 0; },
                        get hasEmbeds() { return false; },
                        get hasReactions() { return (this.reactions as any)?.size > 0; },
                        generateMasqAvatarURL() { return undefined; },
                        generateAvatarURL() { return (authorUser as any)?.avatarURL || ""; },
                        generateDefaultAvatar() { return ""; },
                        edit({ content }: { content: string }) {
                            return self.editMessage(msgId, content).then((updated: any) => {
                                this.content = updated.content;
                                this.edited = updated.edited_at || new Date().toISOString();
                                return this;
                            });
                        },
                        delete() {
                            return self.deleteMessage(msgId);
                        },
                        react(emoji: string) {
                            const mappedMsgId = msgId;
                            return db.reactToMessage(mappedMsgId, self.currentUser!.id, emoji).then(() => {
                                const reactions = this.reactions as any;
                                if (!reactions.get(emoji)) {
                                    reactions.set(emoji, new Set<string>());
                                }
                                reactions.get(emoji).add(self.currentUser!.id);
                            });
                        },
                        unreact(emoji: string) {
                            const mappedMsgId = msgId;
                            return db.unreactFromMessage(mappedMsgId, self.currentUser!.id, emoji).then(() => {
                                const reactions = this.reactions as any;
                                const set = reactions.get(emoji);
                                if (set) {
                                    set.delete(self.currentUser!.id);
                                    if (set.size === 0) reactions.delete(emoji);
                                }
                            });
                        },
                    };
                });

                const mappedUsers = result.users.map((u: any) => {
                    const existing = self._users.get(u.user_id);
                    if (existing) return existing;
                    return self.mapUserToRevolt({
                        ...u,
                        id: u.user_id,
                        email: `${u.username}@local.local`,
                        provider: "email",
                        confirmed: true,
                        confirmation_sent_at: null,
                        created_at: u.created_at,
                        updated_at: u.updated_at,
                    });
                });

                return { messages: mappedMessages, users: mappedUsers };
            },
            createInvite() {
                const serverId = channel.server_id;
                if (serverId && self.currentUser) {
                    // Generate a random 5-digit numeric code (e.g. 13402)
                    const code = Math.floor(10000 + Math.random() * 90000).toString();
                    return supabase
                        .from("server_invites")
                        .insert({
                            code,
                            server_id: serverId,
                            creator_id: self.currentUser.id,
                        })
                        .select("code")
                        .single()
                        .then(({ data }) => ({ _id: data?.code || code }));
                }
                return Promise.resolve({ _id: "unknown" });
            },
            async delete(_leave_silently?: boolean) {
                if (channelType === "Group") {
                    await db.removeUserFromChannel(channel.id, self.currentUser!.id);
                } else {
                    await db.deleteChannel(channel.id);
                }
                runInAction(() => {
                    self.channels.delete(channel.id);
                });
            },
            async addMember(user_id: string) {
                const { error } = await supabase.from("channel_members").insert({ channel_id: channel.id, user_id });
                if (error) throw error;

                // Update local _dm_recipients
                const current = (channel as any)._dm_recipients || [];
                if (!current.includes(user_id)) {
                    (channel as any)._dm_recipients = [...current, user_id];
                }

                // Fetch profile if needed
                if (!self._users.has(user_id)) {
                    try {
                        const { data } = await supabase
                            .from("profiles")
                            .select("*")
                            .eq("user_id", user_id)
                            .single();
                        if (data) {
                            self._users.set(user_id, self.mapUserToRevolt(data, "None"));
                        }
                    } catch {}
                }
            },
            async removeMember(user_id: string) {
                await db.removeUserFromChannel(channel.id, user_id);

                // Update local _dm_recipients
                const current = (channel as any)._dm_recipients || [];
                (channel as any)._dm_recipients = current.filter((id: string) => id !== user_id);
            },
            async searchWithUsers(options: { query: string; sort?: string }) {
                const { query, sort } = options;
                const isLatest = sort !== "Oldest" && sort !== "Relevance";
                const result = await db.getChannelMessagesWithUsers(channel.id, {
                    limit: 50,
                });
                const filtered = result.messages.filter(
                    (m: any) => m.content && m.content.toLowerCase().includes(query.toLowerCase()),
                );
                if (isLatest) {
                    filtered.sort((a: any, b: any) => b.created_at.localeCompare(a.created_at));
                } else {
                    filtered.sort((a: any, b: any) => a.created_at.localeCompare(b.created_at));
                }
                const mappedMessages = filtered.map((msg: any) => {
                    const authorUser = self._users.get(msg.author_id) || self.mapUserToRevolt({
                        id: msg.author_id, username: "Unknown", discriminator: "0000",
                        createdAt: msg.created_at,
                    } as User, "None");
                    return {
                        _id: msg.id,
                        nonce: undefined,
                        content: msg.content,
                        author: authorUser,
                        channel: undefined,
                        channel_id: channel.id,
                        created_at: new Date(msg.created_at),
                        edited_at: msg.updated_at !== msg.created_at ? new Date(msg.updated_at) : undefined,
                        attachments: [],
                        embeds: [],
                        reactions: new Map(),
                        mentions: [],
                        reply_ids: [],
                        webhook: undefined,
                    };
                });
                return { messages: mappedMessages, users: result.users };
            },
        };

        // Set recipient for DM channels (as getter so avatar changes are picked up)
        const dmRecipientIds = dmData || recipient_ids || [];
        if (dmRecipientIds.length > 0) {
            const otherUserId = dmRecipientIds.find((id: string) => id !== this.currentUser?.id) || dmRecipientIds[0];
            if (otherUserId) {
                Object.defineProperty(revoltChannel, "recipient", {
                    get: () => this._users.get(otherUserId),
                    enumerable: true,
                    configurable: true,
                });
                Object.defineProperty(revoltChannel, "recipients", {
                    get: () => dmRecipientIds.map((id: string) => this._users.get(id)).filter(Boolean),
                    enumerable: true,
                    configurable: true,
                });
            }
        }

        // Attach server back-reference if in a server
        if (channel.server_id) {
            const server = this._servers.get(channel.server_id);
            if (server) {
                revoltChannel.server = server;
            }
        }

        return revoltChannel;
    }

    private mapServerToRevolt(server: { id: string; name: string; owner_id: string; icon: string | null; member_count?: number }, channelIds: string[] = [], memberCount?: number): RevoltServer {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const self = this;
        const iconUrl = server.icon
            ? (server.icon.startsWith("http") ? server.icon : `${supabaseUrl}/storage/v1/object/public/icons/${server.icon}`)
            : `${window.location.origin}/assets_default/logo.jpg`;

        return {
            _id: server.id,
            name: server.name,
            owner: server.owner_id,
            member_count: memberCount ?? server.member_count ?? 0,
            icon: server.icon ? { _id: server.icon, tag: "attachment", filename: server.icon } : null,
            system_messages: null,
            categories: null,
            flags: 0,
            channel_ids: channelIds,
            channels: channelIds.map((id) => this.channels.get(id))
                .filter(Boolean)
                .map((c) => this.mapChannelToRevolt(c!)),
            get client() { return self; },
            roles: {} as Record<string, any>,
            get orderedRoles() {
                const roleMap = (this as any).roles || {};
                return Object.entries(roleMap)
                    .map(([id, data]: [string, any]) => ({
                        id,
                        name: data.name || "Unknown",
                        colour: data.colour,
                        rank: data.rank ?? 0,
                        hoist: data.hoist ?? false,
                        permissions: data.permissions ?? 0,
                    }))
                    .sort((a: any, b: any) => (b.rank ?? 0) - (a.rank ?? 0));
            },
            isUnread() { return false; },
            getMentions() { return []; },
            generateIconURL(_options?: any, _a?: boolean) { return iconUrl; },
            generateBannerURL(_options?: any) { return undefined; },
            async createChannel(data: { type?: string; name: string }) {
                const channelType = data.type === "Voice" ? "voice" : "text";
                const channel = await db.createChannel(server.id, data.name, channelType);
                const mapped = self.mapChannelToRevolt(channel);

                runInAction(() => {
                    self.channels.set(channel.id, mapped);

                    // Add to server's channel list
                    const srv = self._servers.get(server.id);
                    if (srv) {
                        self._servers.set(server.id, {
                            ...srv,
                            channel_ids: [...(srv.channel_ids || []), channel.id],
                            channels: [...(srv.channels || []), mapped],
                        });
                    }
                });

                return mapped;
            },
            async syncMembers(_skipOffline?: boolean) {
                // Load all server members from Supabase
                let members: any[] | null = null;

                // Try with roles column first
                const result = await supabase
                    .from("server_members")
                    .select("user_id, server_id, roles")
                    .eq("server_id", server.id);
                members = result.data;

                // Fallback without roles
                if (result.error || !members) {
                    const fallback = await supabase
                        .from("server_members")
                        .select("user_id, server_id")
                        .eq("server_id", server.id);
                    members = fallback.data;
                }

                if (!members || members.length === 0) return;

                // Batch-fetch profiles for members not yet loaded
                const missingUserIds = members
                    .filter((m: any) => !self._users.has(m.user_id))
                    .map((m: any) => m.user_id);

                if (missingUserIds.length > 0) {
                    const { data: profiles } = await supabase
                        .from("profiles")
                        .select("user_id, username, discriminator, display_name, avatar, status")
                        .in("user_id", missingUserIds);

                    const profileMap: Record<string, any> = {};
                    if (profiles) {
                        for (const p of profiles) {
                            profileMap[p.user_id] = p;
                        }
                    }

                    // Batch-fetch presence
                    const { data: presenceData } = await supabase
                        .from("user_presence")
                        .select("user_id, online")
                        .in("user_id", missingUserIds);

                    const presenceMap: Record<string, boolean> = {};
                    if (presenceData) {
                        for (const p of presenceData) {
                            presenceMap[p.user_id] = p.online;
                        }
                    }

                    for (const userId of missingUserIds) {
                        const profile = profileMap[userId];
                        if (profile) {
                            const user: User = {
                                id: userId,
                                username: profile.username,
                                discriminator: profile.discriminator,
                                displayName: profile.display_name,
                                avatar: profile.avatar || undefined,
                                custom_status: profile.status || undefined,
                                createdAt: new Date().toISOString(),
                            };
                            const mapped = self.mapUserToRevolt(user, "None");
                            mapped.online = presenceMap[userId] ?? false;
                            self._users.set(userId, mapped);
                        }
                    }
                }

                // Also update profiles for users already in _users but with "Unknown" username
                const staleUserIds = members
                    .filter((m: any) => {
                        const existing = self._users.get(m.user_id);
                        return existing && (existing.username === "Unknown" || !existing.username);
                    })
                    .map((m: any) => m.user_id);

                if (staleUserIds.length > 0) {
                    const { data: staleProfiles } = await supabase
                        .from("profiles")
                        .select("user_id, username, discriminator, display_name, avatar, status")
                        .in("user_id", staleUserIds);

                    for (const p of staleProfiles || []) {
                        runInAction(() => {
                            const existing = self._users.get(p.user_id);
                            if (existing) {
                                existing.username = p.username;
                                existing.discriminator = p.discriminator;
                                existing.display_name = p.display_name;
                                if (p.avatar) existing.avatar = p.avatar;
                            }
                        });
                    }
                }

                // Fetch presence for all members
                const { data: presenceData } = await supabase
                    .from("user_presence")
                    .select("user_id, online")
                    .in("user_id", members.map((m: any) => m.user_id));

                const presenceMap: Record<string, boolean> = {};
                if (presenceData) {
                    for (const p of presenceData) {
                        presenceMap[p.user_id] = p.online;
                    }
                }

                runInAction(() => {
                    for (const m of members) {
                        const key = JSON.stringify({ server: m.server_id, user: m.user_id });
                        const user = self._users.get(m.user_id);
                        if (user) {
                            user.online = presenceMap[m.user_id] ?? false;
                        }
                        if (!self._members.has(key)) {
                            const member = self.mapMemberToRevolt(m, user);
                            member.roles = m.roles || [];
                            self._members.set(key, member);
                        } else {
                            // Update roles on existing member
                            const existing = self._members.get(key);
                            if (existing) {
                                existing.roles = m.roles || [];
                            }
                        }
                    }
                });
            },
            havePermission(_perm: string) { return true; },
            member(userId: string) {
                return self._members.get(JSON.stringify({ server: server.id, user: userId }));
            },
            async edit(changes: any) {
                const update: Record<string, any> = {};
                if (changes.name !== undefined) update.name = changes.name;
                if (changes.icon !== undefined) update.icon = changes.icon;
                if (changes.description !== undefined) update.description = changes.description;
                if (changes.banner !== undefined) update.banner = changes.banner;
                if (changes.remove) {
                    for (const field of changes.remove) {
                        if (field === "Icon") update.icon = null;
                        if (field === "Banner") update.banner = null;
                    }
                }
                if (Object.keys(update).length > 0) {
                    // Try update — some columns may not exist (dropped by minimal_storage.sql)
                    let { error } = await supabase.from("servers").update(update).eq("id", server.id);
                    if (error && (error.message?.includes("column") || error.message?.includes("does not exist"))) {
                        // Retry without missing columns
                        const safeUpdate: Record<string, any> = {};
                        if (update.name !== undefined) safeUpdate.name = update.name;
                        if (update.icon !== undefined) safeUpdate.icon = update.icon;
                        if (Object.keys(safeUpdate).length > 0) {
                            ({ error } = await supabase.from("servers").update(safeUpdate).eq("id", server.id));
                        }
                    }
                    if (error) throw error;
                    // Update local state
                    const local = self._servers.get(server.id);
                    if (local) {
                        runInAction(() => {
                            if (update.name !== undefined) local.name = update.name;
                            if (update.icon !== undefined) {
                                local.icon = update.icon ? { _id: update.icon, tag: "attachment", filename: update.icon } : null;
                            }
                        });
                    }
                }
            },
            async fetchInvites() {
                const { data: invites, error } = await supabase
                    .from("server_invites")
                    .select("id, code, server_id, creator_id, created_at")
                    .eq("server_id", server.id);

                if (error || !invites) return [];

                // Map to format expected by Invites settings page
                return invites.map(inv => ({
                    _id: inv.code,
                    code: inv.code,
                    creator: inv.creator_id,
                    channel: null,
                }));
            },
            async delete(_silently?: boolean) {
                if (!self.currentUser) throw new Error("Not authenticated");
                if (self.currentUser.id === server.owner_id) {
                    await self.deleteServer(server.id);
                } else {
                    await self.leaveServer(server.id);
                }
            },
            setPermissions(roleId: string, permissions: any) {
                return db.setServerRolePermissions(roleId, permissions).then(() => {
                    runInAction(() => {
                        const s = self._servers.get(server.id);
                        if (s?.roles?.[roleId]) {
                            s.roles[roleId].permissions = permissions;
                        }
                    });
                });
            },
            editRole(roleId: string, changes: any) {
                return db.updateServerRole(roleId, changes).then(() => {
                    runInAction(() => {
                        const s = self._servers.get(server.id);
                        if (s?.roles?.[roleId]) {
                            Object.assign(s.roles[roleId], changes);
                        }
                    });
                });
            },
            async deleteRole(roleId: string) {
                await db.deleteServerRole(roleId);
                // Remove from local server roles
                runInAction(() => {
                    const s = self._servers.get(server.id);
                    if (s?.roles) {
                        delete s.roles[roleId];
                    }
                });
            },
            async createRole(name: string) {
                const role = await db.createServerRole(server.id, name);
                runInAction(() => {
                    const s = self._servers.get(server.id);
                    if (s?.roles) {
                        s.roles[role.id] = {
                            name: role.name,
                            colour: role.colour,
                            rank: role.rank ?? 0,
                            hoist: role.hoist ?? false,
                            permissions: role.permissions ?? 0,
                        };
                    }
                });
                return role;
            },
            async unbanUser(userId: string) {
                await db.unbanServerMember(server.id, userId);
            },
            subscribe() { /* no-op */ },
            async fetchBans() {
                try {
                    const result = await db.getServerBans(server.id);
                    return result;
                } catch {
                    return { bans: [], users: {} as Record<string, any> };
                }
            },
            async fetchMembers() {
                // Load all server members from Supabase
                const { data: members } = await supabase
                    .from("server_members")
                    .select("user_id, server_id, roles")
                    .eq("server_id", server.id);

                if (!members) return { members: [] };

                // Batch-fetch profiles for members not yet loaded
                const missingUserIds = members
                    .filter((m: any) => !self._users.has(m.user_id))
                    .map((m: any) => m.user_id);

                if (missingUserIds.length > 0) {
                    const { data: profiles } = await supabase
                        .from("profiles")
                        .select("user_id, username, discriminator, display_name, avatar, status")
                        .in("user_id", missingUserIds);

                    for (const p of profiles || []) {
                        self._users.set(p.user_id, self.mapUserToRevolt({
                            id: p.user_id,
                            username: p.username,
                            discriminator: p.discriminator,
                            displayName: p.display_name,
                            avatar: p.avatar,
                            custom_status: p.status || undefined,
                        } as User, "None"));
                    }
                }

                // Update stale users (those with "Unknown" username)
                const staleUserIds = members
                    .filter((m: any) => {
                        const existing = self._users.get(m.user_id);
                        return existing && (existing.username === "Unknown" || !existing.username);
                    })
                    .map((m: any) => m.user_id);

                if (staleUserIds.length > 0) {
                    const { data: staleProfiles } = await supabase
                        .from("profiles")
                        .select("user_id, username, discriminator, display_name, avatar, status")
                        .in("user_id", staleUserIds);

                    for (const p of staleProfiles || []) {
                        runInAction(() => {
                            const existing = self._users.get(p.user_id);
                            if (existing) {
                                existing.username = p.username;
                                existing.discriminator = p.discriminator;
                                existing.display_name = p.display_name;
                                if (p.avatar) existing.avatar = p.avatar;
                            }
                        });
                    }
                }

                // Update roles on existing members and create new ones
                for (const m of members) {
                    const key = JSON.stringify({ server: m.server_id, user: m.user_id });
                    const existing = self._members.get(key);
                    if (existing) {
                        runInAction(() => {
                            existing.roles = m.roles || [];
                        });
                    } else {
                        const user = self._users.get(m.user_id);
                        const newMember = self.mapMemberToRevolt(m, user);
                        newMember.roles = m.roles || [];
                        self._members.set(key, newMember);
                    }
                }

                const memberArray = Array.from(self._members.values()).filter(
                    (m: any) => m._id?.server === server.id
                );
                return { members: memberArray };
            },
        };
    }

    private mapMemberToRevolt(member: { user_id: string; server_id: string }, user?: RevoltUser): RevoltMember {
        const self = this;
        const emptyRoles: [string, { colour?: string }][] = [];
        const serverId = member.server_id;
        const userId = member.user_id;
        const fallbackUser = {
            _id: userId,
            username: "Unknown",
            discriminator: "0000",
            display_name: null,
            avatar: null,
            permission: 0,
            defaultAvatarURL: getDefaultAvatar("0000"),
            avatarURL: "",
            online: false,
            relationship: "None",
            bot: null,
            flags: null,
            generateAvatarURL() { return ""; },
            generateDefaultAvatar() { return getDefaultAvatar("0000"); },
            fetchProfile() { return Promise.resolve({}); },
            fetchRelationship() { return Promise.resolve(0); },
            addFriend() { return Promise.resolve(); },
            removeFriend() { return Promise.resolve(); },
            unblockUser() { return Promise.resolve(); },
            openDM() { return Promise.resolve({} as RevoltChannel); },
        } as any;
        return {
            _id: { server: member.server_id, user: member.user_id },
            nickname: null,
            roles: [] as string[],
            get orderedRoles() { return emptyRoles; },
            hasPermission(_channel: unknown, _perm: string) { return true; },
            get server() { return self._servers.get(serverId); },
            get user() {
                return self._users.get(userId) || fallbackUser;
            },
        };
    }

    // ==================== INTERNAL LIFECYCLE ====================

    private _lastSignInUserId: string | null = null;
    private _cleanupInterval: number | null = null;
    private _presenceSubscription: any = null;
    private _readReceiptSubscription: any = null;
    private _friendRequestSubscription: any = null;
    private _serverMembersSubscription: any = null;
    private _userPlatforms: ObservableMap<string, string> = observable.map();
    private _presenceHeartbeat: number | null = null;
    private _globalPushChannel: any = null;
    private _channelMembersSubscription: any = null;
    private _presenceSetupInProgress: boolean = false;

    private async handleSignIn(supaUser: { id: string; user_metadata?: Record<string, string>; email?: string; created_at?: string }) {
        const userId = supaUser.id;
        // Skip if same user already being processed or already signed in
        if (this._presenceSetupInProgress) {
            return;
        }
        if (this._lastSignInUserId === userId && this.currentUser) {
            return;
        }
        this._lastSignInUserId = userId;
        this._presenceSetupInProgress = true;
        console.log("[handleSignIn] called for", userId);
        try {
            const meta = supaUser.user_metadata;
            const email = supaUser.email || "";

            const user: User = {
                id: userId,
                username: meta?.username || email.split("@")[0] || "User",
                discriminator: meta?.discriminator || "0001",
                displayName: meta?.display_name || meta?.username || email.split("@")[0],
                avatar: meta?.avatar || undefined,
                createdAt: supaUser.created_at || new Date().toISOString(),
            };
            console.log("[handleSignIn] setting user data:", user.username);
            runInAction(() => this.setUserData(user, userId));

            // Set user online
            db.updatePresence(userId, true).catch(() => {});

            // Clean up previous presence subscription
            if (this._presenceSubscription) {
                supabase.removeChannel(this._presenceSubscription);
                this._presenceSubscription = null;
            }

            // Track own presence on page unload
            window.addEventListener("beforeunload", () => {
                if (this.currentUser) {
                    db.updatePresence(this.currentUser.id, false).catch(() => {});
                }
            });

            // Subscribe to user_presence TABLE changes via Realtime
            // This is more reliable than Supabase Realtime Presence channels
            this._presenceSubscription = supabase
                .channel("user_presence_changes")
                .on(
                    "postgres_changes",
                    { event: "UPDATE", schema: "public", table: "user_presence" },
                    (payload: any) => {
                        const data = payload.new;
                        if (!data) return;
                        runInAction(() => {
                            const user = this._users.get(data.user_id);
                            if (user && data.user_id !== userId) {
                                user.online = data.online === true;
                            }
                        });
                    },
                )
                .on(
                    "postgres_changes",
                    { event: "INSERT", schema: "public", table: "user_presence" },
                    (payload: any) => {
                        const data = payload.new;
                        if (!data) return;
                        runInAction(() => {
                            const user = this._users.get(data.user_id);
                            if (user && data.user_id !== userId) {
                                user.online = data.online === true;
                            }
                        });
                    },
                )
                .subscribe();

            // Periodic heartbeat — refresh own presence every 15s
            if (this._presenceHeartbeat) {
                clearInterval(this._presenceHeartbeat);
            }
            this._presenceHeartbeat = window.setInterval(() => {
                if (this.currentUser) {
                    db.updatePresence(this.currentUser.id, true).catch(() => {});
                }
            }, 15000);

            // Subscribe to read receipts globally for sidebar status
            if (this._readReceiptSubscription) {
                supabase.removeChannel(this._readReceiptSubscription);
            }
            this._readReceiptSubscription = supabase
                .channel("read_receipts_global")
                .on(
                    "postgres_changes",
                    { event: "*", schema: "public", table: "message_read_receipts" },
                    (payload: any) => {
                        const data = payload.new;
                        if (!data) return;
                        this.updateReadReceipt(data.channel_id, data.user_id, data.last_read_message_id, data.updated_at);
                    },
                )
                .subscribe();

            // Realtime friend requests
            if (this._friendRequestSubscription) {
                supabase.removeChannel(this._friendRequestSubscription);
            }
            this._friendRequestSubscription = supabase
                .channel("friend-requests-global")
                .on(
                    "postgres_changes",
                    { event: "*", schema: "public", table: "friends" },
                    async (payload: any) => {
                        try {
                            await this.refreshFriendshipState();
                        } catch (e) {
                            console.warn("[FriendRequestRealtime] refresh error:", e);
                        }
                    },
                )
                .subscribe();

            // Realtime server members (when someone joins/leaves)
            if (this._serverMembersSubscription) {
                supabase.removeChannel(this._serverMembersSubscription);
            }
            this._serverMembersSubscription = supabase
                .channel("server-members-global")
                .on(
                    "postgres_changes",
                    { event: "INSERT", schema: "public", table: "server_members" },
                    async (payload: any) => {
                        const data = payload.new;
                        if (!data || data.user_id === this.currentUser?.id) return;
                        // Fetch profile and add to local collection
                        try {
                            const { data: profile } = await supabase
                                .from("profiles")
                                .select("*")
                                .eq("user_id", data.user_id)
                                .single();
                            if (profile) {
                                runInAction(() => {
                                    if (!this._users.has(data.user_id)) {
                                        this._users.set(data.user_id, this.mapUserToRevolt(this.mapProfileToUser(profile)));
                                    }
                                    const key = JSON.stringify({ server: data.server_id, user: data.user_id }) as unknown as string;
                                    if (!this._members.has(key)) {
                                        this._members.set(key, this.mapMemberToRevolt(data));
                                    }
                                });
                            }
                        } catch (e) {
                            console.warn("[ServerMembersRealtime] INSERT error:", e);
                        }
                    },
                )
                .on(
                    "postgres_changes",
                    { event: "DELETE", schema: "public", table: "server_members" },
                    (payload: any) => {
                        const data = payload.old;
                        if (!data) return;
                        runInAction(() => {
                            const key = JSON.stringify({ server: data.server_id, user: data.user_id }) as unknown as string;
                            this._members.delete(key);
                        });
                    },
                )
                .subscribe();

            // Load full data in background (don't block UI)
            this.loadUserData().catch(e => console.error("[loadUserData] background error:", e));

            // Load settings from Supabase (theme, appearance etc.)
            state.sync.pull(this).catch(console.error);

            // Auto-enable admin for EmreZenzei#0001
            if (user.username === "EmreZenzei" && user.discriminator === "0001") {
                state.experiments?.enable?.("admin_beta");
            }

            // Request notification permission if desktop notifications enabled
            if (state.settings?.get?.("notifications:desktop") && "Notification" in window && Notification.permission === "default") {
                Notification.requestPermission();
            }

            // Initialize native FCM push notifications (Android)
            try {
                console.log("[FCM] Checking native app...");
                const { initNativePushNotifications, isNativeApp } = await import("../../lib/push");
                const isNative = isNativeApp();
                console.log("[FCM] isNativeApp:", isNative, "Capacitor:", !!(window as any).Capacitor);
                if (isNative) {
                    initNativePushNotifications(userId, (data) => {
                        if (data.channel_id) {
                            window.location.hash = "";
                            (window as any).history?.pushState?.({}, "", `/channel/${data.channel_id}`);
                        }
                    });
                }
            } catch (fcmErr) {
                console.error("[FCM] Init error:", fcmErr);
            }

            // Upgrade profile in background
            this._upgradeProfile(userId, user).catch(() => {});
        } catch (e) {
            console.error("[handleSignIn] error:", e);
        } finally {
            this._presenceSetupInProgress = false;
        }
    }

    private async _upgradeProfile(userId: string, fallbackUser: User) {
        console.log("[upgradeProfile] querying profiles table...");
        const profileResult = await supabase
            .from("profiles")
            .select("*")
            .eq("user_id", userId)
            .limit(1);
        console.log("[upgradeProfile] profile query completed");

        let profile = profileResult.data?.[0] ?? null;

        if (!profile) {
            console.log("[upgradeProfile] no profile, creating...");
            const username = fallbackUser.username;
            const discriminator = await authService.generateDiscriminator(username);

            const { data: newProfile } = await supabase
                .from("profiles")
                .upsert({
                    user_id: userId,
                    username,
                    discriminator,
                    display_name: username,
                })
                .select()
                .limit(1);

            profile = newProfile?.[0] ?? null;
            console.log("[upgradeProfile] profile created:", !!profile);
        }

        if (profile) {
            runInAction(() => {
                if (this.currentUser?.id === userId) {
                    this.currentUser = {
                        ...this.currentUser,
                        username: profile!.username,
                        discriminator: profile!.discriminator,
                        displayName: profile!.display_name || this.currentUser.displayName,
                        avatar: profile!.avatar || this.currentUser.avatar,
                        custom_status: (profile as any).status || this.currentUser.custom_status,
                    };
                }
                // Update the mapped user in _users collection
                const existing = this._users.get(userId);
                if (existing) {
                    if ((profile as any).status) existing.custom_status = (profile as any).status;
                    if (profile!.username) existing.username = profile!.username;
                    if (profile!.discriminator) existing.discriminator = profile!.discriminator;
                    if (profile!.display_name) existing.display_name = profile!.display_name;
                    if (profile!.avatar) existing.avatar = profile!.avatar;
                }
            });
            console.log("[upgradeProfile] profile upgraded");
        }
    }

    @action private setUserData(user: User, userId: string) {
        this.currentUser = user;
        this.current = userId;
    }

    @action private handleSignOut() {
        if (this.currentUser) {
            db.updatePresence(this.currentUser.id, false).catch(() => {});
            // Remove FCM device tokens on logout
            try {
                import("../../lib/push").then(({ removeDeviceTokens }) => {
                    removeDeviceTokens(this.currentUser!.id);
                });
            } catch {}
        }
        if (this._presenceSubscription) {
            supabase.removeChannel(this._presenceSubscription);
            this._presenceSubscription = null;
        }
        if (this._presenceHeartbeat) {
            clearInterval(this._presenceHeartbeat);
            this._presenceHeartbeat = null;
        }
        if (this._readReceiptSubscription) {
            supabase.removeChannel(this._readReceiptSubscription);
            this._readReceiptSubscription = null;
        }
        if (this._friendRequestSubscription) {
            supabase.removeChannel(this._friendRequestSubscription);
            this._friendRequestSubscription = null;
        }
        if (this._serverMembersSubscription) {
            supabase.removeChannel(this._serverMembersSubscription);
            this._serverMembersSubscription = null;
        }
        if (this._cleanupInterval) {
            clearInterval(this._cleanupInterval);
            this._cleanupInterval = null;
        }
        this._lastSignInUserId = null;
        this.currentUser = null;
        this.current = null;
        this.sessions.clear();
        this.channels.clear();
        this._messages.clear();
        this._servers.clear();
        this._members.clear();
        this._users.clear();
    }

    @action pickNextSession() {
        this.switchAccount(
            this.current ?? this.sessions.keys().next().value ?? null,
        );
    }

    @action hydrate(auth: Auth) {
        for (const entry of auth.getAccounts()) {
            this.addSession(entry, "existing");
        }
        this.pickNextSession();
    }

    @computed getActiveSession() {
        if (!this.current) return null;
        return {
            user_id: this.current,
            user: this.currentUser,
            client: this,
            state: "Online",
            emit(_data: unknown) { /* no-op: no WebSocket to reconnect */ },
        };
    }

    @computed getReadyClient() {
        return this.currentUser ? this : undefined;
    }

    @computed getCurrentUser() {
        return this.currentUser;
    }

    @computed isLoggedIn() {
        return this.current !== null;
    }

    @computed isReady() {
        return this.currentUser !== null;
    }

    getUserPlatform(userId: string): string | undefined {
        return this._userPlatforms.get(userId);
    }

    @action addSession(
        entry: { session: Session },
        _knowledge: "new" | "existing",
    ) {
        const user_id = entry.session.user_id;
        this.sessions.set(user_id, entry.session);
        this.pickNextSession();
    }

    async login(credentials: { username: string; password: string }) {
        const result = await authService.login(
            credentials.username,
            credentials.password,
        );

        runInAction(() => {
            this.currentUser = result.user;
            this.current = result.user.id;
            this.sessions.set(result.user.id, result.session);
        });
        state.auth.setSession(result.session);
        await this.loadUserData();
    }

    async register(credentials: { username: string; password: string }) {
        const result = await authService.register(
            credentials.username,
            credentials.password,
        );

        runInAction(() => {
            this.currentUser = result.user;
            this.current = result.user.id;
            this.sessions.set(result.user.id, result.session);
        });
        state.auth.setSession(result.session);
        await this.loadUserData();
    }

    private async loadUserData() {
        if (!this.currentUser) {
            console.error("[loadUserData] No currentUser, aborting");
            return;
        }

        try {
            console.log("[loadUserData] Starting for user:", this.currentUser.id);
            let serversData: any[] = [];
            try {
                serversData = await db.getUserServers(this.currentUser.id);
                console.log("[loadUserData] Servers loaded:", serversData.length);
            } catch (e) {
                console.error("[loadUserData] getUserServers FAILED:", e);
            }
            const currentRevoltUser = this.mapUserToRevolt(this.currentUser, "Self");

            runInAction(() => {
                this._users.set(this.currentUser!.id, currentRevoltUser);
            });
            console.log("[loadUserData] Current user set, channels.size:", this.channels.size, "servers.size:", this._servers.size);

            // Create/load SavedMessages channel
            try {
                const savedMsgsChannel = await db.getOrCreateSavedMessagesChannel(this.currentUser.id);
                const ctrl = this;
                const savedChannel: any = {
                    _id: savedMsgsChannel.id,
                    channel_type: "SavedMessages",
                    name: "Saved Messages",
                    server_id: null,
                    description: null,
                    active: true,
                    recipient_ids: [],
                    typing: [],
                    isUnread() { return false; },
                    getMentions() { return []; },
                    havePermission(_perm: string) { return true; },
                    sendMessage(data: any) {
                        const content = typeof data === "string" ? data : data?.content || "";
                        const attachments = data?.attachments || [];
                        return ctrl.sendMessage(savedMsgsChannel.id, content, attachments);
                    },
                    fetchMessagesWithUsers: async (options: any = {}) => {
                        const result = await db.getChannelMessagesWithUsers(savedMsgsChannel.id, {
                            limit: options.limit || 50,
                            before: options.before,
                            after: options.after,
                        });
                        const mappedMessages = result.messages.map((msg: any) => {
                            let msgId = msg.id;
                            try { decodeTime(msgId); } catch { msgId = ulid(new Date(msg.created_at).getTime()); }
                            const reactionData = msg.reactions || {};
                            return {
                            _id: msgId,
                            channel_id: msg.channel_id,
                            author_id: msg.author_id,
                            content: msg.content,
                            edited: msg.edited_at || undefined,
                            system: undefined,
                            attachments: (msg.attachments && Array.isArray(msg.attachments) && msg.attachments.length > 0)
                                ? mapAttachments(msg.attachments) : undefined,
                            embeds: undefined,
                            mention_ids: undefined,
                            reply_ids: undefined,
                            masquerade: undefined,
                            interactions: undefined,
                            reactions: observable.map(
                                Object.fromEntries(
                                    Object.entries(reactionData).map(
                                        ([emoji, users]) => [emoji, new Set(users as string[])],
                                    ),
                                ),
                            ),
                            nonce: undefined,
                            webhook: undefined,
                            client: ctrl,
                            get channel() { return ctrl.channels.get(msg.channel_id); },
                            get author() { return ctrl._users.get(msg.author_id); },
                            get member() { return undefined; },
                            get avatarURL() { return (ctrl._users.get(msg.author_id) as any)?.avatarURL; },
                            get animatedAvatarURL() { return (ctrl._users.get(msg.author_id) as any)?.avatarURL; },
                            get roleColour() { return undefined; },
                            get asSystemMessage() { return { type: "none" }; },
                            get hasAttachments() { return Array.isArray((this as any).attachments) && (this as any).attachments.length > 0; },
                            get hasEmbeds() { return false; },
                            get hasReactions() { return false; },
                            generateMasqAvatarURL() { return undefined; },
                            react(emoji: string) {
                                return db.reactToMessage(msgId, ctrl.currentUser!.id, emoji).then(() => {
                                    const reactions = this.reactions as any;
                                    if (!reactions.get(emoji)) reactions.set(emoji, new Set<string>());
                                    reactions.get(emoji).add(ctrl.currentUser!.id);
                                });
                            },
                            unreact(emoji: string) {
                                return db.unreactFromMessage(msgId, ctrl.currentUser!.id, emoji).then(() => {
                                    const reactions = this.reactions as any;
                                    const set = reactions.get(emoji);
                                    if (set) { set.delete(ctrl.currentUser!.id); if (set.size === 0) reactions.delete(emoji); }
                                });
                            },
                        };
                        });
                        const mappedUsers = result.users.map((u: any) => {
                            const existing = ctrl._users.get(u.user_id);
                            if (existing) return existing;
                            return ctrl.mapUserToRevolt({
                                ...u, id: u.user_id, createdAt: u.created_at,
                            } as User, "None");
                        });
                        return { messages: mappedMessages, users: mappedUsers };
                    },
                    createInvite() { return Promise.resolve({ _id: "unknown" }); },
                    async delete() {
                        await db.deleteChannel(savedMsgsChannel.id);
                        ctrl.channels.delete(savedMsgsChannel.id);
                    },
                };
                runInAction(() => {
                    this.channels.set(savedMsgsChannel.id, savedChannel);
                });
            } catch (e) {
                console.warn("Failed to create SavedMessages channel:", e);
            }

            for (const server of serversData) {
                try {
                console.log("[loadUserData] Loading channels for server:", server.name, server.id);
                const channelsData = await db.getServerChannels(server.id);
                console.log("[loadUserData]   channels:", channelsData.length);
                const channelIds: string[] = [];

                runInAction(() => {
                    for (const channel of channelsData) {
                        const revoltChannel = this.mapChannelToRevolt(channel);
                        this.channels.set(channel.id, revoltChannel);
                        channelIds.push(channel.id);
                    }
                });

                const members = await db.getServerMembers(server.id);
                console.log("[loadUserData]   members:", members?.length || 0);
                const memberCount = members?.length || 0;

                const revoltServer = this.mapServerToRevolt(server, channelIds, memberCount);
                runInAction(() => {
                    this._servers.set(server.id, revoltServer);
                });
                console.log("[loadUserData]   server mapped:", server.name);

                // Load server roles
                try {
                    const roles = await db.getServerRoles(server.id);
                    runInAction(() => {
                        const roleMap: Record<string, any> = {};
                        for (const r of roles) {
                            roleMap[r.id] = {
                                name: r.name,
                                colour: r.colour,
                                rank: r.rank,
                                hoist: r.hoist,
                                permissions: r.permissions,
                            };
                        }
                        revoltServer.roles = roleMap;
                    });
                } catch (e) {
                    console.warn("Failed to load roles for", server.name, e);
                }

                runInAction(() => {
                    for (const member of members) {
                        const revoltMember = this.mapMemberToRevolt(
                            { user_id: member.id, server_id: server.id },
                        );
                        revoltMember.roles = (member as any).roles || (member as any)._roles || [];
                        this._users.set(member.id, this.mapUserToRevolt(member));
                        this._members.set(
                            JSON.stringify({ server: server.id, user: member.id }) as unknown as string,
                            revoltMember,
                        );
                    }
                });
                } catch (serverErr) {
                    console.error("[loadUserData] Error processing server:", server.name, serverErr);
                }
            }
            console.log("[loadUserData] All servers processed. servers.size:", this._servers.size, "channels.size:", this.channels.size);

            // Load friends BEFORE DMs so recipients can be resolved
            try {
                const friends = await authService.getFriends();
                runInAction(() => {
                    for (const friend of friends) {
                        this._users.set(friend.id, this.mapUserToRevolt(friend, "Friend"));
                    }
                });

                const pending = await authService.getPendingFriendRequests();
                runInAction(() => {
                    for (const req of pending) {
                        if (!this._users.has(req.from.id)) {
                            this._users.set(req.from.id, this.mapUserToRevolt(req.from, "Incoming"));
                        }
                    }
                });

                // Also load outgoing requests
                const outgoing = await authService.getOutgoingFriendRequests();
                runInAction(() => {
                    for (const req of outgoing) {
                        if (!this._users.has(req.to.id)) {
                            this._users.set(req.to.id, this.mapUserToRevolt(req.to, "Outgoing"));
                        }
                    }
                });
            } catch (e) {
                console.warn("Failed to load friends:", e);
            }

            // Now load DMs (friends are already in _users, so recipients resolve)
            console.log("[loadUserData] Loading DM channels...");
            const dmChannels = await db.getUserDMChannels(this.currentUser.id);
            console.log("[loadUserData] DM channels loaded:", dmChannels.length);
            // Load all channel members for DMs in one query
            const dmChannelIds = dmChannels.map(c => c.id);
            const channelMemberMap = new Map<string, string[]>();
            if (dmChannelIds.length > 0) {
                const { data: allMembers } = await supabase
                    .from("channel_members")
                    .select("channel_id, user_id")
                    .in("channel_id", dmChannelIds);
                if (allMembers) {
                    for (const m of allMembers) {
                        const list = channelMemberMap.get(m.channel_id) || [];
                        list.push(m.user_id);
                        channelMemberMap.set(m.channel_id, list);
                    }
                }
            }
            for (const channel of dmChannels) {
                (channel as any)._dm_recipients = channelMemberMap.get(channel.id) || [];
            }
            runInAction(() => {
                for (const channel of dmChannels) {
                    const revoltChannel = this.mapChannelToRevolt(channel);
                    this.channels.set(channel.id, revoltChannel);
                }
            });
            console.log("[loadUserData] DMs set. Final channels.size:", this.channels.size, "servers.size:", this._servers.size);

            // Load presence for all known users
            try {
                const userIds = [...this._users.keys()].filter(id => id !== this.currentUser?.id);
                if (userIds.length > 0) {
                    const presenceMap = await db.getPresence(userIds);
                    runInAction(() => {
                        for (const [userId, presence] of Object.entries(presenceMap)) {
                            const user = this._users.get(userId);
                            if (user) {
                                user.online = presence.online;
                            }
                        }
                    });
                }
            } catch (e) {
                // Non-critical
            }

            // Load read receipts for all DM channels at login
            try {
                for (const ch of dmChannels) {
                    const receipts = await db.getReadReceipts(ch.id);
                    for (const [userId, receipt] of Object.entries(receipts)) {
                        this.updateReadReceipt(ch.id, userId, receipt.message_id, receipt.read_at);
                    }
                }
            } catch (e) {
                // Non-critical
            }

            // Auto-delete messages older than 10 days
            try {
                const { data, error } = await supabase.rpc("rpc_cleanup_old_messages", { days_old: 10 });
                if (!error && data) {
                    console.log(`[Cleanup] Deleted ${data} old messages`);
                }
            } catch (e) {
                // Non-critical, ignore
            }

            // Schedule periodic cleanup every hour
            if (!this._cleanupInterval) {
                this._cleanupInterval = window.setInterval(async () => {
                    try {
                        await supabase.rpc("rpc_cleanup_old_messages", { days_old: 10 });
                    } catch (e) {
                        // Non-critical, ignore
                    }
                }, 60 * 60 * 1000);
            }

            // Global push notification listener - all channels
            this._initGlobalPushListener();

        } catch (error) {
            console.error("Failed to load user data:", error);
        }
    }

    @action logout(user_id: string) {
        // Cleanup global push listener
        if (this._globalPushChannel) {
            supabase.removeChannel(this._globalPushChannel);
            this._globalPushChannel = null;
        }
        // Cleanup channel members subscription
        if (this._channelMembersSubscription) {
            supabase.removeChannel(this._channelMembersSubscription);
            this._channelMembersSubscription = null;
        }

        const session = this.sessions.get(user_id);
        if (session) {
            if (user_id === this.current) {
                this.current = null;
                this.currentUser = null;
            }
            this.sessions.delete(user_id);
            this.pickNextSession();
        }
    }

    @action async logoutCurrent() {
        if (this.current) {
            await authService.logout();
            this.logout(this.current);
        }
    }

    @action switchAccount(user_id: string) {
        this.current = user_id;
        if (!this.currentUser || this.currentUser.id !== user_id) {
            this.currentUser = {
                id: user_id,
                username: "Loading...",
                discriminator: "0001",
                createdAt: new Date().toISOString(),
            };
        }
    }

    /**
     * Global Realtime listener for ALL channels.
     * Sends push notifications + browser notifications for messages
     * when user is NOT currently viewing that channel (searching, another channel, etc.)
     */
    private _initGlobalPushListener() {
        if (this._globalPushChannel) {
            supabase.removeChannel(this._globalPushChannel);
        }

        if (!this.currentUser) return;

        const self = this;
        const channelIds = [...this.channels.keys()];

        if (channelIds.length === 0) return;

        this._globalPushChannel = supabase
            .channel("global-messages")
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "messages",
                },
                async (payload: any) => {
                    const msg = payload.new;
                    if (msg.author_id === self.currentUser?.id) return;

                    const channelId = msg.channel_id;

                    // Cache last message ID for isUnread() check
                    const ch = self.channels.get(channelId);
                    if (ch) (ch as any)._last_msg_id = msg.id;

                    // Check if user is currently viewing this channel
                    const currentPath = window.location.pathname;
                    const isViewingChannel = currentPath.includes(`/channel/${channelId}`) && document.hasFocus();

                    // Get channel and author info
                    const channel = self.channels.get(channelId);
                    const author = self.users.get(msg.author_id);
                    const authorName = author?.display_name || author?.username || "Birisi";
                    const channelName = channel?.name || "DM";

                    // Always play notification sound (even when viewing channel or in voice call)
                    try {
                        state.settings?.sounds?.playSound?.("message");
                    } catch {}

                    // Browser notification if enabled and tab is not focused (works during voice calls too)
                    if (state.settings?.get?.("notifications:desktop") && !document.hasFocus()) {
                        try {
                            new Notification(authorName, {
                                body: (msg.content || "").slice(0, 200),
                                icon: (author as any)?.avatar?.startsWith?.("http") ? (author as any).avatar : undefined,
                                tag: `channel-${channelId}`,
                            });
                        } catch {}
                    }

                    // If user IS viewing this channel, MessageArea will handle rendering
                    if (isViewingChannel) {
                        return;
                    }

                    // Update app badge
                    let totalUnread = 0;
                    for (const ch of self.channels.values()) {
                        if (ch.isUnread()) totalUnread++;
                    }
                    try {
                        if ("setAppBadge" in navigator) {
                            if (totalUnread > 0) {
                                (navigator as any).setAppBadge(totalUnread);
                            } else {
                                (navigator as any).clearAppBadge();
                            }
                        }
                    } catch {}

                    // Send push notification (for when app is closed / browser in background)
                    try {
                        const { sendPushNotification } = await import("../../lib/push");
                        await sendPushNotification({
                            title: channelName,
                            body: `${authorName}: ${(msg.content || "").slice(0, 100)}`,
                            icon: (author as any)?.avatar?.startsWith?.("http") ? (author as any).avatar : undefined,
                            url: `/channels/${channelId}`,
                            tag: `channel-${channelId}`,
                            channel_id: channelId,
                            sender_id: msg.author_id,
                        } as any);
                    } catch {}
                },
            )
            .subscribe();

        // Channel members Realtime - updates group member lists live
        this._initChannelMembersSubscription();
    }

    /**
     * Listen to channel_members changes (INSERT/DELETE) via Realtime.
     * Updates _dm_recipients on group channels so member sidebar updates live.
     */
    private _initChannelMembersSubscription() {
        if (this._channelMembersSubscription) {
            supabase.removeChannel(this._channelMembersSubscription);
        }

        const self = this;

        this._channelMembersSubscription = supabase
            .channel("global-channel-members")
            .on(
                "postgres_changes",
                { event: "INSERT", schema: "public", table: "channel_members" },
                async (payload: any) => {
                    const { channel_id, user_id } = payload.new;
                    const channel = self.channels.get(channel_id);
                    if (!channel) return;

                    // Update _dm_recipients
                    const current = (channel as any)._dm_recipients || [];
                    if (!current.includes(user_id)) {
                        runInAction(() => {
                            (channel as any)._dm_recipients = [...current, user_id];
                        });
                    }

                    // Fetch profile if we don't have this user
                    if (!self._users.has(user_id)) {
                        try {
                            const { data } = await supabase
                                .from("profiles")
                                .select("*")
                                .eq("user_id", user_id)
                                .single();
                            if (data) {
                                runInAction(() => {
                                    self._users.set(user_id, self.mapUserToRevolt(data, "None"));
                                });
                            }
                        } catch {}
                    }
                },
            )
            .on(
                "postgres_changes",
                { event: "DELETE", schema: "public", table: "channel_members" },
                (payload: any) => {
                    // DELETE doesn't have payload.new, need to check old keys
                    // We'll handle this by checking the channel's recipient_ids
                },
            )
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "channel_members" },
                (payload: any) => {
                    if (payload.eventType === "DELETE") {
                        const old = payload.old;
                        if (!old) return;
                        const channel_id = old.channel_id;
                        const user_id = old.user_id;
                        const channel = self.channels.get(channel_id);
                        if (!channel) return;

                        const current = (channel as any)._dm_recipients || [];
                        if (current.includes(user_id)) {
                            runInAction(() => {
                                (channel as any)._dm_recipients = current.filter((id: string) => id !== user_id);
                            });
                        }
                    }
                },
            )
            .subscribe();
    }

    // ==================== CHANNEL OPERATIONS ====================

    @computed getChannels() {
        return [...this.channels.values()];
    }

    getChannel(channelId: string): Channel | undefined {
        return this.channels.get(channelId);
    }

    async createChannel(
        serverId: string,
        name: string,
        type: Channel["type"] = "text",
    ): Promise<Channel> {
        const channel = await db.createChannel(serverId, name, type);
        const revoltChannel = this.mapChannelToRevolt(channel);
        runInAction(() => this.channels.set(channel.id, revoltChannel));
        return channel;
    }

    async getMessages(channelId: string, limit = 50): Promise<Message[]> {
        const messages = await db.getMessages(channelId, limit);
        runInAction(() => this._messages.set(channelId, messages));
        return messages;
    }

    @computed getMessagesForChannel(channelId: string): Message[] {
        return this._messages.get(channelId) || [];
    }

    mapMessageToRevolt(msg: any): any {
        const self = this;
        const authorUser = self._users.get(msg.author_id) || self.mapUserToRevolt({
            id: msg.author_id, username: "Unknown", discriminator: "0000",
            createdAt: msg.created_at,
        } as User, "None");

        let msgId = msg.id;
        try {
            decodeTime(msgId);
        } catch {
            msgId = ulid(new Date(msg.created_at).getTime());
        }

        const reactionData = msg.reactions || {};

        return {
            _id: msgId,
            channel_id: msg.channel_id,
            author_id: msg.author_id,
            content: msg.content,
            edited: msg.edited_at || undefined,
            system: undefined,
            attachments: (msg.attachments && Array.isArray(msg.attachments) && msg.attachments.length > 0)
                ? mapAttachments(msg.attachments) : undefined,
            embeds: undefined,
            mention_ids: undefined,
            reply_ids: undefined,
            masquerade: undefined,
            interactions: undefined,
            reactions: observable.map(
                Object.fromEntries(
                    Object.entries(reactionData).map(
                        ([emoji, users]) => [emoji, new Set(users as string[])],
                    ),
                ),
            ),
            nonce: undefined,
            webhook: undefined,
            client: self,
            get channel() { return self.channels.get(msg.channel_id); },
            get author() { return authorUser; },
            get member() { return undefined; },
            get avatarURL() { return (authorUser as any)?.avatarURL; },
            get animatedAvatarURL() { return (authorUser as any)?.avatarURL; },
            get roleColour() { return undefined; },
            get asSystemMessage() { return { type: "none" }; },
            get hasAttachments() { return Array.isArray((this as any).attachments) && (this as any).attachments.length > 0; },
            get hasEmbeds() { return false; },
            get hasReactions() { return (this.reactions as any)?.size > 0; },
            generateMasqAvatarURL() { return undefined; },
            generateAvatarURL() { return (authorUser as any)?.avatarURL || ""; },
            generateDefaultAvatar() { return ""; },
            edit({ content }: { content: string }) {
                return self.editMessage(msgId, content).then((updated: any) => {
                    this.content = updated.content;
                    this.edited = updated.edited_at || new Date().toISOString();
                    return this;
                });
            },
            delete() {
                return self.deleteMessage(msgId);
            },
            react(emoji: string) {
                return db.reactToMessage(msgId, self.currentUser!.id, emoji).then(() => {
                    const reactions = this.reactions as any;
                    if (!reactions.get(emoji)) {
                        reactions.set(emoji, new Set<string>());
                    }
                    reactions.get(emoji).add(self.currentUser!.id);
                });
            },
            unreact(emoji: string) {
                return db.unreactFromMessage(msgId, self.currentUser!.id, emoji).then(() => {
                    const reactions = this.reactions as any;
                    const set = reactions.get(emoji);
                    if (set) {
                        set.delete(self.currentUser!.id);
                        if (set.size === 0) reactions.delete(emoji);
                    }
                });
            },
        };
    }

    async sendMessage(channelId: string, content: string, attachments?: { url: string; name: string; size: number }[]): Promise<Message> {
        if (!this.currentUser) {
            throw new Error("Not authenticated");
        }

        const message = await db.sendMessage(
            channelId,
            this.currentUser.id,
            content,
            attachments,
        );

        runInAction(() => {
            const currentMessages = this._messages.get(channelId) || [];
            this._messages.set(channelId, [...currentMessages, message]);
        });

        // Emit revolt.js-compatible event so the renderer picks it up
        try {
            const mappedMsg = this.mapMessageToRevolt(message);
            if (mappedMsg) {
                this.emit("message", mappedMsg);
            }
        } catch (e) {
            console.warn("[sendMessage] emit failed:", e);
        }

        // Execute bot commands if message starts with /
        if (content.startsWith("/")) {
            try {
                // Find which server this channel belongs to
                let serverId: string | undefined;
                for (const [, server] of this._servers) {
                    if (server._channel_ids?.includes(channelId)) {
                        serverId = server._id;
                        break;
                    }
                }
                db.executeBotCommand(channelId, content, serverId, this.currentUser?.username).catch(() => {});
            } catch (e) {
                console.warn("[sendMessage] bot command failed:", e);
            }
        }

        return message;
    }

    async editMessage(messageId: string, content: string): Promise<Message> {
        const updated = await db.editMessage(messageId, content);

        runInAction(() => {
            for (const [channelId, messages] of this._messages.entries()) {
                const index = messages.findIndex((m: Message) => m.id === messageId);
                if (index !== -1) {
                    const newMessages = [...messages];
                    newMessages[index] = updated;
                    this._messages.set(channelId, newMessages);
                    break;
                }
            }
        });

        try {
            const mappedMsg = this.mapMessageToRevolt(updated);
            this.emit("message/updated", messageId, mappedMsg);
        } catch (e) {
            console.warn("[editMessage] emit failed:", e);
        }

        return updated;
    }

    async deleteMessage(messageId: string): Promise<void> {
        await db.deleteMessage(messageId);
        runInAction(() => {
            for (const [channelId, messages] of this._messages.entries()) {
                const filtered = messages.filter((m: Message) => m.id !== messageId);
                this._messages.set(channelId, filtered);
            }
        });

        try {
            this.emit("message/delete", messageId);
        } catch (e) {
            console.warn("[deleteMessage] emit failed:", e);
        }
    }

    // ==================== READ RECEIPTS ====================

    async markChannelRead(channelId: string): Promise<void> {
        if (!this.currentUser) return;
        const messages = this._messages.get(channelId);
        if (!messages || messages.length === 0) return;
        const lastMsg = messages[messages.length - 1];
        const lastMsgId = (lastMsg as any)._id || lastMsg.id;
        await db.markChannelRead(channelId, this.currentUser.id, lastMsgId);
    }

    async getReadReceipts(channelId: string): Promise<Record<string, { message_id: string; read_at: string }>> {
        return db.getReadReceipts(channelId);
    }

    // ==================== SERVER OPERATIONS ====================

    async createServer(name: string): Promise<{ _id: string }> {
        if (!this.currentUser) throw new Error("Not authenticated");
        const server = await db.createServer(name, this.currentUser.id);

        // Add server to stores
        const mappedServer = this.mapServerToRevolt(server);
        this._servers.set(server.id, mappedServer);

        // Load default channel (general)
        const { data: channels } = await supabase
            .from("channels")
            .select("*")
            .eq("server_id", server.id);

        if (channels) {
            for (const ch of channels) {
                const mapped = this.mapChannelToRevolt(ch);
                this._channels.set(ch.id, mapped);
            }
        }

        // Add owner to server members
        const memberKey = JSON.stringify({
            server_id: server.id,
            user_id: this.currentUser.id,
        });
        const ownerUser = this.mapUserToRevolt(this.currentUser as any);
        this._members.set(memberKey, this.mapMemberToRevolt({ user_id: this.currentUser.id, server_id: server.id }));

        // Force server to re-include its channels
        const s = this._servers.get(server.id);
        if (s) {
            (s as any)._channel_ids = channels?.map((c) => c.id) || [];
        }

        return { _id: server.id };
    }

    async joinServer(serverId: string): Promise<void> {
        if (!this.currentUser) throw new Error("Not authenticated");
        await db.joinServer(serverId, this.currentUser.id);

        // Fetch server data and add to local collection
        try {
            const { data: serverData } = await supabase
                .from("servers")
                .select("*")
                .eq("id", serverId)
                .single();

            if (serverData) {
                const channelsData = await db.getServerChannels(serverId);
                const channelIds: string[] = [];

                runInAction(() => {
                    for (const channel of channelsData) {
                        const revoltChannel = this.mapChannelToRevolt(channel);
                        this.channels.set(channel.id, revoltChannel);
                        channelIds.push(channel.id);
                    }
                });

                const revoltServer = this.mapServerToRevolt(serverData, channelIds);
                runInAction(() => {
                    this._servers.set(serverId, revoltServer);
                });

                // Load members
                const members = await db.getServerMembers(serverId);
                runInAction(() => {
                    for (const member of members) {
                        const revoltMember = this.mapMemberToRevolt(
                            { user_id: member.id, server_id: serverId },
                        );
                        this._users.set(member.id, this.mapUserToRevolt(member));
                        this._members.set(
                            JSON.stringify({ server: serverId, user: member.id }) as unknown as string,
                            revoltMember,
                        );
                    }
                });

                // Load roles
                try {
                    const roles = await db.getServerRoles(serverId);
                    runInAction(() => {
                        const roleMap: Record<string, any> = {};
                        for (const r of roles) {
                            roleMap[r.id] = {
                                name: r.name,
                                colour: r.colour,
                                rank: r.rank,
                                hoist: r.hoist,
                                permissions: r.permissions,
                            };
                        }
                        revoltServer.roles = roleMap;
                    });
                } catch (e) {
                    console.warn("Failed to load roles for server", e);
                }
            }
        } catch (e) {
            console.warn("[joinServer] Failed to load server data:", e);
        }
    }

    async leaveServer(serverId: string): Promise<void> {
        if (!this.currentUser) throw new Error("Not authenticated");
        await db.leaveServer(serverId, this.currentUser.id);

        runInAction(() => {
            this._servers.delete(serverId);
            for (const [key, member] of this._members.entries()) {
                if (JSON.parse(key).server === serverId) {
                    this._members.delete(key);
                }
            }
        });
    }

    async deleteServer(serverId: string): Promise<void> {
        if (!this.currentUser) throw new Error("Not authenticated");
        await db.deleteServer(serverId, this.currentUser.id);

        runInAction(() => {
            const server = this._servers.get(serverId);
            if (server) {
                for (const chId of (server.channel_ids || [])) {
                    this.channels.delete(chId);
                }
            }
            this._servers.delete(serverId);
        });
    }

    async getServerMembers(serverId: string): Promise<User[]> {
        return db.getServerMembers(serverId);
    }

    // ==================== FRIEND OPERATIONS ====================

    async addFriend(targetUserId: string): Promise<void> {
        await authService.addFriend(targetUserId);
    }

    async acceptFriend(friendId: string): Promise<void> {
        await authService.acceptFriend(friendId);
    }

    async removeFriend(friendId: string): Promise<void> {
        await authService.removeFriend(friendId);
    }

    async getFriends(): Promise<User[]> {
        return authService.getFriends();
    }

    async getPendingFriendRequests(): Promise<
        { id: string; from: User; createdAt: string }[]
    > {
        return authService.getPendingFriendRequests();
    }

    async refreshFriendshipState(): Promise<void> {
        try {
            const friends = await authService.getFriends();
            const pending = await authService.getPendingFriendRequests();
            const outgoing = await authService.getOutgoingFriendRequests();

            runInAction(() => {
                // Clear all friend-related relationships first
                const toRemove: string[] = [];
                this._users.forEach((user, uid) => {
                    if (
                        user.relationship === "Friend" ||
                        user.relationship === "Incoming" ||
                        user.relationship === "Outgoing"
                    ) {
                        toRemove.push(uid);
                    }
                });
                for (const uid of toRemove) {
                    this._users.delete(uid);
                }

                // Re-add friends
                for (const friend of friends) {
                    if (!this._users.has(friend.id)) {
                        this._users.set(friend.id, this.mapUserToRevolt(friend, "Friend"));
                    }
                }

                // Re-add incoming
                for (const req of pending) {
                    if (!this._users.has(req.from.id)) {
                        this._users.set(req.from.id, this.mapUserToRevolt(req.from, "Incoming"));
                    }
                }

                // Re-add outgoing
                for (const req of outgoing) {
                    if (!this._users.has(req.to.id)) {
                        this._users.set(req.to.id, this.mapUserToRevolt(req.to, "Outgoing"));
                    }
                }
            });
        } catch (e) {
            console.warn("[refreshFriendshipState] error:", e);
        }
    }

    // ==================== USER OPERATIONS ====================

    async searchUsers(query: string): Promise<User[]> {
        return authService.searchUsers(query);
    }

    async updateProfile(
        updates: Partial<Pick<Profile, "display_name" | "avatar">>,
    ): Promise<void> {
        const updated = await authService.updateProfile(updates);
        if (this.currentUser) {
            runInAction(() => {
                this.currentUser = {
                    ...this.currentUser!,
                    displayName: updated.display_name || undefined,
                    avatar: updated.avatar || undefined,
                };
            });
        }
    }

    // ==================== SETTINGS OPERATIONS ====================

    async getSettings(): Promise<Record<string, unknown>> {
        if (!this.currentUser) return {};
        return db.getUserSettings(this.currentUser.id);
    }

    async setSetting(key: string, value: unknown): Promise<void> {
        if (!this.currentUser) throw new Error("Not authenticated");
        await db.setUserSetting(this.currentUser.id, key, value);
    }

    // ==================== READ RECEIPTS (GLOBAL CACHE) ====================

    updateReadReceipt(channelId: string, userId: string, messageId: string, readAt: string) {
        if (!this._readReceipts.has(channelId)) {
            this._readReceipts.set(channelId, new ObservableMap());
        }
        this._readReceipts.get(channelId)!.set(userId, { message_id: messageId, read_at: readAt });
    }

    /**
     * Returns "Görüldü" if the recipient read our last message within 2-3 hours,
     * null otherwise (so the normal online/offline status shows).
     */
    getDmStatusOverride(channelId: string, currentUserId: string): string | null {
        const channelReceipts = this._readReceipts.get(channelId);
        if (!channelReceipts) return null;

        // Find the recipient (the other user in this DM)
        const channel = this.channels.get(channelId) as any;
        if (!channel || channel.channel_type !== "DirectMessage") return null;
        const recipientIds = channel._dm_recipients || [];
        const recipientId = recipientIds.find((id: string) => id !== currentUserId);
        if (!recipientId) return null;

        const receipt = channelReceipts.get(recipientId);
        if (!receipt) return null;

        // Check if read within last 2.5 hours (to give buffer before 3hr)
        const readTime = new Date(receipt.read_at).getTime();
        const now = Date.now();
        const twoAndHalfHours = 2.5 * 60 * 60 * 1000;

        if ((now - readTime) < twoAndHalfHours) {
            return "Görüldü";
        }

        return null;
    }

    // ==================== INVITE OPERATIONS ====================

    async fetchInvite(code: string): Promise<unknown> {
        // Look up invite code in server_invites
        const { data: invite, error } = await supabase
            .from("server_invites")
            .select("id, code, server_id, creator_id")
            .eq("code", code)
            .single();

        if (error || !invite) throw new Error("Geçersiz davet kodu");

        // Get server info
        const { data: server } = await supabase
            .from("servers")
            .select("id, name, icon, banner")
            .eq("id", invite.server_id)
            .single();

        // Get first channel of the server
        const { data: firstChannel } = await supabase
            .from("channels")
            .select("id, name")
            .eq("server_id", invite.server_id)
            .order("created_at", { ascending: true })
            .limit(1)
            .maybeSingle();

        // Get creator profile
        const { data: creatorProfile } = await supabase
            .from("profiles")
            .select("username, display_name, avatar")
            .eq("user_id", invite.creator_id)
            .single();

        // Get member count
        const { count: memberCount } = await supabase
            .from("server_members")
            .select("*", { count: "exact", head: true })
            .eq("server_id", invite.server_id);

        return {
            _id: invite.code,
            type: "Server" as const,
            server_id: invite.server_id,
            server_name: server?.name || "Bilinmeyen Sunucu",
            server_icon: server?.icon || null,
            server_banner: server?.banner || null,
            channel_id: firstChannel?.id || null,
            channel_name: firstChannel?.name || "genel",
            member_count: memberCount || 0,
            user_name: creatorProfile?.display_name || creatorProfile?.username || "Bilinmeyen",
            user_avatar: creatorProfile?.avatar || null,
        };
    }

    async joinInvite(code: string | unknown): Promise<unknown> {
        const inviteCode = typeof code === "string" ? code : (code as { _id: string })._id;

        // Fetch invite details
        const { data: invite, error } = await supabase
            .from("server_invites")
            .select("id, server_id, creator_id")
            .eq("code", inviteCode)
            .single();

        if (error || !invite) throw new Error("Geçersiz davet kodu");

        // Join server
        await db.joinServer(invite.server_id, this.currentUser!.id);

        // Also add to first text channel
        const { data: firstChannel } = await supabase
            .from("channels")
            .select("id")
            .eq("server_id", invite.server_id)
            .eq("type", "text")
            .order("created_at", { ascending: true })
            .limit(1)
            .maybeSingle();

        if (firstChannel) {
            await supabase.from("channel_members").insert({
                channel_id: firstChannel.id,
                user_id: this.currentUser!.id,
            }).select();
        }

        return {};
    }

    async deleteInvite(code: string): Promise<void> {
        await supabase.from("server_invites").delete().eq("code", code);
    }

    // ==================== REALTIME ====================

    subscribeToChannel(
        channelId: string,
        callback: (message: Message) => void,
    ) {
        return db.subscribeToMessages(channelId, callback);
    }

    unsubscribeFromChannel(channelId: string) {
        db.unsubscribeFromChannel(channelId);
    }
}

export const clientController = new ClientController();

export function useSession() {
    return clientController.getActiveSession();
}

export function useClient() {
    return clientController;
}

export function useCurrentUser() {
    return clientController.getCurrentUser();
}

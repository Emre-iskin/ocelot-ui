import { ulid } from "ulid";

import { supabase } from "./client";
import { compressContent, decompressContent } from "./compress";
import type {
    Profile,
    Server,
    Channel,
    Message,
    ServerMember,
    ChannelMember,
    User,
} from "./types";

export class DatabaseService {
    // ==================== PROFILES ====================

    async getProfile(userId: string): Promise<Profile | null> {
        const { data, error } = await supabase
            .from("profiles")
            .select("*")
            .eq("user_id", userId)
            .single();

        if (error) return null;
        return data;
    }

    async getProfileByUsername(
        username: string,
        discriminator: string,
    ): Promise<Profile | null> {
        const { data, error } = await supabase
            .from("profiles")
            .select("*")
            .eq("username", username)
            .eq("discriminator", discriminator)
            .single();

        if (error) return null;
        return data;
    }

    // ==================== SERVERS ====================

    async createServer(
        name: string,
        ownerId: string,
    ): Promise<Server> {
        const { data, error } = await supabase
            .from("servers")
            .insert({ name, owner_id: ownerId, icon: `${typeof window !== "undefined" ? window.location.origin : "https://ocelot.app"}/assets_default/logo.jpg` })
            .select()
            .single();

        if (error) throw error;

        // Sunucu oluşturan kişiyi üye yap
        await supabase.from("server_members").insert({
            server_id: data.id,
            user_id: ownerId,
        });

        // Varsayılan genel kanalı oluştur
        await supabase.from("channels").insert({
            server_id: data.id,
            name: "general",
            type: "text",
        });

        return data;
    }

    async getServer(serverId: string): Promise<Server | null> {
        const { data, error } = await supabase
            .from("servers")
            .select("*")
            .eq("id", serverId)
            .single();

        if (error) return null;
        return data;
    }

    async getUserServers(userId: string): Promise<Server[]> {
        const { data: memberships, error } = await supabase
            .from("server_members")
            .select("server_id")
            .eq("user_id", userId);

        if (error) {
            console.warn("[getUserServers] membership query failed:", error.message, error);
            return [];
        }
        if (!memberships || memberships.length === 0) {
            console.log("[getUserServers] no memberships for user:", userId);
            return [];
        }

        const serverIds = memberships.map((m: { server_id: string }) => m.server_id);

        const { data: servers, error: serverError } = await supabase
            .from("servers")
            .select("*")
            .in("id", serverIds);

        if (serverError) return [];
        return servers || [];
    }

    async joinServer(
        serverId: string,
        userId: string,
    ): Promise<void> {
        const { error } = await supabase.from("server_members").insert({
            server_id: serverId,
            user_id: userId,
        });

        if (error) throw error;
    }

    async leaveServer(
        serverId: string,
        userId: string,
    ): Promise<void> {
        const { error } = await supabase
            .from("server_members")
            .delete()
            .eq("server_id", serverId)
            .eq("user_id", userId);

        if (error) throw error;
    }

    async editServer(
        serverId: string,
        changes: { name?: string; icon?: string | null; description?: string | null; banner?: string | null },
    ): Promise<void> {
        const update: Record<string, any> = {};
        if (changes.name !== undefined) update.name = changes.name;
        if (changes.icon !== undefined) update.icon = changes.icon;
        if (changes.description !== undefined) update.description = changes.description;
        if (changes.banner !== undefined) update.banner = changes.banner;
        if (Object.keys(update).length === 0) return;
        const { error } = await supabase.from("servers").update(update).eq("id", serverId);
        if (error) throw error;
    }

    async deleteServer(
        serverId: string,
        userId: string,
    ): Promise<void> {
        const { data: server, error: fetchError } = await supabase
            .from("servers")
            .select("owner_id")
            .eq("id", serverId)
            .single();

        if (fetchError || !server) throw new Error("Server not found");
        if (server.owner_id !== userId) throw new Error("Only the owner can delete this server");

        await supabase.from("server_invites").delete().eq("server_id", serverId);
        await supabase.from("server_roles").delete().eq("server_id", serverId);
        await supabase.from("server_members").delete().eq("server_id", serverId);

        const { data: channels } = await supabase
            .from("channels")
            .select("id")
            .eq("server_id", serverId);

        if (channels && channels.length > 0) {
            const channelIds = channels.map((c: { id: string }) => c.id);
            await supabase.from("messages").delete().in("channel_id", channelIds);
            await supabase.from("channel_members").delete().in("channel_id", channelIds);
            await supabase.from("message_read_receipts").delete().in("channel_id", channelIds);
            await supabase.from("typing_indicators").delete().in("channel_id", channelIds);
        }

        await supabase.from("channels").delete().eq("server_id", serverId);
        await supabase.from("servers").delete().eq("id", serverId);
    }

    async getServerMembers(serverId: string): Promise<User[]> {
        // Try with roles, fall back without
        let memberships: any[] | null = null;
        let error: any = null;

        const result = await supabase
            .from("server_members")
            .select("user_id, roles")
            .eq("server_id", serverId);
        memberships = result.data;
        error = result.error;

        if (error || !memberships || memberships.length === 0) {
            // Fallback: try without roles column
            const fallback = await supabase
                .from("server_members")
                .select("user_id")
                .eq("server_id", serverId);
            if (fallback.error || !fallback.data || fallback.data.length === 0) {
                return [];
            }
            memberships = fallback.data;
        }

        const userIds = memberships.map((m: { user_id: string }) => m.user_id);
        const rolesMap: Record<string, string[]> = {};
        for (const m of memberships) {
            rolesMap[m.user_id] = m.roles || [];
        }

        const { data: profiles, error: profileError } = await supabase
            .from("profiles")
            .select("*")
            .in("user_id", userIds);

        if (profileError) return [];

        return (profiles || []).map((p: Profile) => {
            return {
                id: p.user_id,
                username: p.username,
                discriminator: p.discriminator,
                displayName: p.display_name || undefined,
                avatar: p.avatar || undefined,
                custom_status: (p as any).status || undefined,
                avatar_frame_id: (p as any).avatar_frame_id || undefined,
                createdAt: p.created_at,
                roles: rolesMap[p.user_id] || [],
            } as any;
        });
    }

    // ==================== CHANNELS ====================

    async createChannel(
        serverId: string,
        name: string,
        type: Channel["type"] = "text",
    ): Promise<Channel> {
        const { data, error } = await supabase
            .from("channels")
            .insert({ server_id: serverId, name, type })
            .select()
            .single();

        if (error) throw error;
        return data;
    }

    async getChannel(channelId: string): Promise<Channel | null> {
        const { data, error } = await supabase
            .from("channels")
            .select("*")
            .eq("id", channelId)
            .single();

        if (error) return null;
        return data;
    }

    async getServerChannels(serverId: string): Promise<Channel[]> {
        const { data, error } = await supabase
            .from("channels")
            .select("*")
            .eq("server_id", serverId)
            .order("created_at", { ascending: true });

        if (error) return [];
        return data || [];
    }

    async createDMChannel(userId1: string, userId2: string): Promise<Channel> {
        // Check if DM already exists by finding shared DM channels
        const { data: user1Memberships } = await supabase
            .from("channel_members")
            .select("channel_id")
            .eq("user_id", userId1);

        if (user1Memberships && user1Memberships.length > 0) {
            for (const m of user1Memberships) {
                const { data: otherMember } = await supabase
                    .from("channel_members")
                    .select("user_id")
                    .eq("channel_id", m.channel_id)
                    .eq("user_id", userId2)
                    .maybeSingle();

                if (otherMember) {
                    const { data: ch } = await supabase
                        .from("channels")
                        .select("*")
                        .eq("id", m.channel_id)
                        .eq("type", "dm")
                        .maybeSingle();
                    if (ch) return ch;
                }
            }
        }

        // Create new DM channel
        const { data, error } = await supabase
            .from("channels")
            .insert({
                type: "dm",
            })
            .select()
            .single();

        if (error) throw error;

        await supabase.from("channel_members").insert([
            { channel_id: data.id, user_id: userId1 },
            { channel_id: data.id, user_id: userId2 },
        ]);

        return data;
    }

    async getUserDMChannels(userId: string): Promise<Channel[]> {
        const { data: memberships, error } = await supabase
            .from("channel_members")
            .select("channel_id")
            .eq("user_id", userId);

        if (error || !memberships || memberships.length === 0) {
            return [];
        }

        const channelIds = memberships.map((m: { channel_id: string }) => m.channel_id);

        const { data: channels, error: channelError } = await supabase
            .from("channels")
            .select("*")
            .in("id", channelIds)
            .in("type", ["dm", "group"]);

        if (channelError) return [];
        return channels || [];
    }

    async createGroupChannel(name: string, ownerUserId: string, memberIds: string[]): Promise<Channel> {
        const { data: channel, error: channelError } = await supabase
            .from("channels")
            .insert({
                name,
                type: "group",
            })
            .select()
            .single();

        if (channelError) throw channelError;

        const allMembers = [ownerUserId, ...memberIds.filter(id => id !== ownerUserId)];
        const { error: memberError } = await supabase.from("channel_members").insert(
            allMembers.map(user_id => ({ channel_id: channel.id, user_id })),
        );
        if (memberError) throw memberError;

        return channel;
    }

    async deleteOldMessages(daysOld: number = 10): Promise<number> {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - daysOld);

        const { count, error } = await supabase
            .from("messages")
            .delete()
            .lt("created_at", cutoff.toISOString());

        if (error) throw error;
        return count || 0;
    }

    // ==================== MESSAGES ====================

    async getMessages(
        channelId: string,
        limit = 50,
        before?: string,
    ): Promise<Message[]> {
        let query = supabase
            .from("messages")
            .select("*")
            .eq("channel_id", channelId)
            .order("created_at", { ascending: false })
            .limit(limit);

        if (before) {
            query = query.lt("created_at", before);
        }

        const { data, error } = await query;

        if (error) return [];
        const messages = (data || []).reverse().map((m: any) => ({
            ...m,
            content: decompressContent(m.content),
            reactions: {} as Record<string, string[]>,
        }));

        // Batch-load reactions
        const messageIds = messages.map((m) => m.id);
        if (messageIds.length > 0) {
            const { data: reactionRows } = await supabase
                .from("reactions")
                .select("message_id, user_id, emoji")
                .in("message_id", messageIds);
            for (const row of reactionRows || []) {
                if (!messages.find((m) => m.id === row.message_id)) continue;
                const msg = messages.find((m) => m.id === row.message_id)!;
                if (!msg.reactions[row.emoji]) msg.reactions[row.emoji] = [];
                msg.reactions[row.emoji].push(row.user_id);
            }
        }

        return messages;
    }

    async sendMessage(
        channelId: string,
        authorId: string,
        content: string,
        attachments?: { url: string; name: string; size: number }[],
    ): Promise<Message> {
        let messageId = ulid();
        console.log("[sendMessage] inserting message:", { channelId, authorId, content, messageId });
        let { data, error } = await supabase
            .from("messages")
            .insert({
                id: messageId,
                channel_id: channelId,
                author_id: authorId,
                content: compressContent(content),
                attachments: attachments && attachments.length > 0 ? attachments : [],
            })
            .select()
            .single();

        if (error && error.message.includes("invalid input syntax for type uuid")) {
            console.warn("[sendMessage] UUID column detected, retrying with UUID id");
            messageId = crypto.randomUUID();
            const retry = await supabase
                .from("messages")
                .insert({
                    id: messageId,
                    channel_id: channelId,
                    author_id: authorId,
                    content: compressContent(content),
                    attachments: attachments && attachments.length > 0 ? attachments : [],
                })
                .select()
                .single();
            data = retry.data;
            error = retry.error;
        }

        if (error) {
            console.error("[sendMessage] error:", error.message, error);
            throw error;
        }

        data.content = decompressContent(data.content);
        if (typeof data.attachments === "string") {
            try { data.attachments = JSON.parse(data.attachments); } catch { data.attachments = []; }
        }
        return data;
    }

    async executeBotCommand(
        channelId: string,
        content: string,
        serverId?: string,
        username?: string,
    ): Promise<void> {
        if (!content.startsWith("/")) return;

        const cmdName = content.split(/\s+/)[0].slice(1).toLowerCase();
        if (!cmdName) return;

        try {
            // Find bots in this server that have this command
            let botIds: string[] = [];
            if (serverId) {
                const { data: invites } = await supabase
                    .from("bot_invites")
                    .select("bot_id")
                    .eq("server_id", serverId);
                botIds = (invites || []).map((i: any) => i.bot_id);
            }

            if (botIds.length === 0) return;

            // Find which bot has this command
            const { data: commands } = await supabase
                .from("bot_commands")
                .select("bot_id, bots!inner(token)")
                .in("bot_id", botIds)
                .eq("name", cmdName);

            if (!commands || commands.length === 0) return;

            const command = commands[0] as any;
            const botToken = command.bots?.token;
            if (!botToken) return;

            // Call execute-command Edge Function
            const { data: result } = await supabase.functions.invoke("execute-command", {
                body: {
                    bot_token: botToken,
                    event_type: "message_create",
                    payload: {
                        content,
                        channel_id: channelId,
                        server_id: serverId,
                        user_id: (await supabase.auth.getUser()).data.user?.id,
                        username: username || "Kullanici",
                    },
                },
            });

            // If bot returned a reply, send it as a bot message
            if (result?.reply) {
                const botId = command.bot_id;
                const botName = (commands[0] as any).bots?.name || "Bot";
                await this.sendBotMessage(channelId, botId, result.reply);
            }
        } catch (e) {
            console.error("[executeBotCommand] error:", e);
        }
    }

    async sendBotMessage(
        channelId: string,
        botId: string,
        content: string,
    ): Promise<void> {
        const messageId = ulid();
        const { error } = await supabase
            .from("messages")
            .insert({
                id: messageId,
                channel_id: channelId,
                author_id: botId,
                content: compressContent(content),
                attachments: [],
            });

        if (error) {
            console.error("[sendBotMessage] error:", error);
        }
    }

    async editMessage(
        messageId: string,
        content: string,
    ): Promise<Message> {
        const { data, error } = await supabase
            .from("messages")
            .update({
                content: compressContent(content),
                edited_at: new Date().toISOString(),
            })
            .eq("id", messageId)
            .select()
            .single();

        if (error) throw error;
        data.content = decompressContent(data.content);
        return data;
    }

    async deleteMessage(messageId: string): Promise<void> {
        const { error } = await supabase
            .from("messages")
            .delete()
            .eq("id", messageId);

        if (error) throw error;
    }

    async editChannel(
        channelId: string,
        changes: { name?: string; description?: string | null },
    ): Promise<void> {
        const update: Record<string, any> = {};
        if (changes.name !== undefined) update.name = changes.name;
        if (changes.description !== undefined) update.description = changes.description;
        if (Object.keys(update).length === 0) return;
        const { error } = await supabase.from("channels").update(update).eq("id", channelId);
        if (error) throw error;
    }

    async deleteChannel(channelId: string): Promise<void> {
        await supabase.from("messages").delete().eq("channel_id", channelId);
        await supabase.from("channel_members").delete().eq("channel_id", channelId);
        await supabase.from("message_read_receipts").delete().eq("channel_id", channelId);
        const { error } = await supabase.from("channels").delete().eq("id", channelId);
        if (error) throw error;
    }

    async removeUserFromChannel(channelId: string, userId: string): Promise<void> {
        const { error } = await supabase
            .from("channel_members")
            .delete()
            .eq("channel_id", channelId)
            .eq("user_id", userId);
        if (error) throw error;
    }

    // ==================== USER SETTINGS ====================

    async getUserSettings(userId: string): Promise<Record<string, unknown>> {
        const { data, error } = await supabase
            .from("user_settings")
            .select("key, value")
            .eq("user_id", userId);

        if (error || !data) return {};

        const settings: Record<string, unknown> = {};
        for (const item of data) {
            settings[item.key] = item.value;
        }
        return settings;
    }

    async setUserSetting(
        userId: string,
        key: string,
        value: unknown,
    ): Promise<void> {
        const { error } = await supabase.from("user_settings").upsert({
            user_id: userId,
            key,
            value,
            revision: Date.now(),
            updated_at: new Date().toISOString(),
        });

        if (error) throw error;
    }

    // ==================== REALTIME ====================

    async getChannelMessagesWithUsers(
        channelId: string,
        options: { limit?: number; before?: string; after?: string } = {},
    ): Promise<{ messages: Message[]; users: User[] }> {
        const { limit = 50, before, after } = options;

        let query = supabase
            .from("messages")
            .select("*")
            .eq("channel_id", channelId)
            .order("created_at", { ascending: false })
            .limit(limit);

        if (before) {
            try {
                const { data: beforeMsg } = await supabase
                    .from("messages")
                    .select("created_at")
                    .eq("id", before)
                    .single();
                if (beforeMsg) {
                    query = query.lt("created_at", beforeMsg.created_at);
                }
            } catch {
                // before ID might not be valid UUID — skip filter
            }
        }

        if (after) {
            try {
                const { data: afterMsg } = await supabase
                    .from("messages")
                    .select("created_at")
                    .eq("id", after)
                    .single();
                if (afterMsg) {
                    query = query.gt("created_at", afterMsg.created_at);
                }
            } catch {
                // after ID might not be valid UUID — skip filter
            }
        }

        const { data: messages, error: msgError } = await query;

        if (msgError || !messages) {
            console.error("Failed to fetch messages:", msgError);
            return { messages: [], users: [] };
        }

        for (const m of messages) {
            m.content = decompressContent(m.content);
            if (typeof m.attachments === "string") {
                try { m.attachments = JSON.parse(m.attachments); } catch { m.attachments = []; }
            }
            if (!Array.isArray(m.attachments)) m.attachments = [];
        }

        const authorIds = [...new Set(messages.map((m) => m.author_id).filter(Boolean))];
        let users: User[] = [];
        if (authorIds.length > 0) {
            const { data: profiles } = await supabase
                .from("profiles")
                .select("*")
                .in("user_id", authorIds);
            users = (profiles || []) as User[];
        }

        // Batch-load reactions for all messages
        const messageIds = messages.map((m) => m.id);
        if (messageIds.length > 0) {
            const { data: reactionRows } = await supabase
                .from("reactions")
                .select("message_id, user_id, emoji")
                .in("message_id", messageIds);
            const reactionsMap: Record<string, Record<string, string[]>> = {};
            for (const row of reactionRows || []) {
                if (!reactionsMap[row.message_id]) reactionsMap[row.message_id] = {};
                if (!reactionsMap[row.message_id][row.emoji]) reactionsMap[row.message_id][row.emoji] = [];
                reactionsMap[row.message_id][row.emoji].push(row.user_id);
            }
            for (const m of messages) {
                m.reactions = reactionsMap[m.id] || {};
            }
        }

        return { messages, users };
    }

    // ==================== REACTIONS (separate table) ====================

    async reactToMessage(messageId: string, userId: string, emoji: string): Promise<void> {
        await supabase.from("reactions").upsert({
            message_id: messageId,
            user_id: userId,
            emoji,
        }, { onConflict: "message_id,user_id,emoji" });
    }

    async unreactFromMessage(messageId: string, userId: string, emoji: string): Promise<void> {
        await supabase.from("reactions")
            .delete()
            .eq("message_id", messageId)
            .eq("user_id", userId)
            .eq("emoji", emoji);
    }

    async getMessageReactions(messageId: string): Promise<Record<string, string[]>> {
        const { data } = await supabase
            .from("reactions")
            .select("user_id, emoji")
            .eq("message_id", messageId);
        const reactions: Record<string, string[]> = {};
        for (const row of data || []) {
            if (!reactions[row.emoji]) reactions[row.emoji] = [];
            reactions[row.emoji].push(row.user_id);
        }
        return reactions;
    }

    // ==================== READ RECEIPTS ====================

    async markChannelRead(channelId: string, userId: string, messageId: string): Promise<void> {
        await supabase.from("message_read_receipts").upsert({
            channel_id: channelId,
            user_id: userId,
            last_read_message_id: messageId,
        }, { onConflict: "channel_id,user_id" });
    }

    async getReadReceipts(channelId: string): Promise<Record<string, { message_id: string; read_at: string }>> {
        const { data } = await supabase
            .from("message_read_receipts")
            .select("user_id, last_read_message_id, updated_at")
            .eq("channel_id", channelId);
        const result: Record<string, { message_id: string; read_at: string }> = {};
        for (const row of data || []) {
            result[row.user_id] = {
                message_id: row.last_read_message_id,
                read_at: row.updated_at,
            };
        }
        return result;
    }

    // ==================== PRESENCE ====================

    async updatePresence(userId: string, online: boolean): Promise<void> {
        await supabase.from("user_presence").upsert({
            user_id: userId,
            online,
            last_seen: new Date().toISOString(),
        }, { onConflict: "user_id" });
    }

    async getPresence(userIds: string[]): Promise<Record<string, { online: boolean; last_seen: string }>> {
        if (userIds.length === 0) return {};
        try {
            const { data } = await supabase
                .from("user_presence")
                .select("user_id, online, last_seen")
                .in("user_id", userIds);
            const result: Record<string, { online: boolean; last_seen: string }> = {};
            const now = Date.now();
            for (const row of data || []) {
                // Consider user offline if last_seen is more than 60 seconds ago
                const lastSeen = new Date(row.last_seen).getTime();
                const isStale = (now - lastSeen) > 60000;
                result[row.user_id] = {
                    online: row.online && !isStale,
                    last_seen: row.last_seen,
                };
            }
            return result;
        } catch {
            return {};
        }
    }

    // ==================== TYPING INDICATORS ====================

    async setTyping(channelId: string, userId: string): Promise<void> {
        const expiresAt = new Date(Date.now() + 5000).toISOString();
        const { error } = await supabase.from("typing_indicators").upsert({
            channel_id: channelId,
            user_id: userId,
            expires_at: expiresAt,
        }, { onConflict: "channel_id,user_id" });
        if (error && error.code === "23505") {
            await supabase.from("typing_indicators")
                .update({ expires_at: expiresAt })
                .eq("channel_id", channelId)
                .eq("user_id", userId);
        }
    }

    async clearTyping(channelId: string, userId: string): Promise<void> {
        await supabase.from("typing_indicators")
            .delete()
            .eq("channel_id", channelId)
            .eq("user_id", userId);
    }

    async getTypingUsers(channelId: string): Promise<string[]> {
        const { data } = await supabase
            .from("typing_indicators")
            .select("user_id")
            .eq("channel_id", channelId)
            .gt("expires_at", new Date().toISOString());
        return (data || []).map((r: any) => r.user_id);
    }

    // ==================== REALTIME ====================

    subscribeToMessages(
        channelId: string,
        callback: (message: Message) => void,
    ) {
        return supabase
            .channel(`messages:${channelId}`)
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "messages",
                    filter: `channel_id=eq.${channelId}`,
                },
                (payload: { new: Message }) => {
                    callback(payload.new as Message);
                },
            )
            .subscribe();
    }

    subscribeToChannel(
        channelId: string,
        callbacks: {
            onMessage?: (message: Message) => void;
            onTyping?: (userId: string) => void;
        },
    ) {
        const channel = supabase.channel(`channel:${channelId}`);

        if (callbacks.onMessage) {
            channel.on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "messages",
                    filter: `channel_id=eq.${channelId}`,
                },
                (payload: { new: Message }) => {
                    callbacks.onMessage!(payload.new as Message);
                },
            );
        }

        return channel.subscribe();
    }

    unsubscribeFromChannel(channelId: string) {
        supabase.removeChannel(supabase.channel(`channel:${channelId}`));
    }

    // ==================== SAVED MESSAGES ====================

    async getOrCreateSavedMessagesChannel(userId: string): Promise<Channel> {
        const { data: existing, error: findError } = await supabase
            .from("channels")
            .select("*")
            .eq("type", "dm")
            .eq("owner_id", userId)
            .limit(1);

        if (findError) {
            console.warn("[getOrCreateSavedMessages] find error:", findError.message);
        }

        if (existing && existing.length > 0) {
            return existing[0];
        }

        const { data, error } = await supabase
            .from("channels")
            .insert({
                type: "dm",
                owner_id: userId,
                name: null,
                server_id: null,
            })
            .select()
            .single();

        if (error) {
            console.warn("[getOrCreateSavedMessages] create error:", error.message);
            throw error;
        }

        await supabase.from("channel_members").insert({
            channel_id: data.id,
            user_id: userId,
        });

        return data;
    }

    async getServerRoles(serverId: string) {
        const { data, error } = await supabase
            .from("server_roles")
            .select("id, name, colour, rank, hoist, permissions")
            .eq("server_id", serverId)
            .order("rank", { ascending: false });
        if (error || !data) return [];
        return data;
    }

    async createServerRole(serverId: string, name: string, colour?: string) {
        const { data, error } = await supabase
            .from("server_roles")
            .insert({ server_id: serverId, name, colour: colour || null })
            .select()
            .single();
        if (error) throw error;
        return data;
    }

    async updateServerRole(roleId: string, changes: Record<string, any>) {
        const { error } = await supabase
            .from("server_roles")
            .update(changes)
            .eq("id", roleId);
        if (error) throw error;
    }

    async deleteServerRole(roleId: string) {
        const { error } = await supabase
            .from("server_roles")
            .delete()
            .eq("id", roleId);
        if (error) throw error;
    }

    // ==================== BOTS ====================

    async createBot(ownerId: string, name: string) {
        const { data, error } = await supabase
            .from("bots")
            .insert({ owner_id: ownerId, name })
            .select()
            .single();
        if (error) throw error;
        return data;
    }

    async getBot(botId: string) {
        const { data, error } = await supabase
            .from("bots")
            .select("*")
            .eq("id", botId)
            .single();
        if (error) throw error;
        return data;
    }

    async getBotsByOwner(ownerId: string) {
        const { data, error } = await supabase
            .from("bots")
            .select("*")
            .eq("owner_id", ownerId)
            .order("created_at", { ascending: false });
        if (error) throw error;
        return data || [];
    }

    async editBot(botId: string, changes: { name?: string; public?: boolean; interactions_url?: string; description?: string; avatar?: string }) {
        const { data, error } = await supabase
            .from("bots")
            .update(changes)
            .eq("id", botId)
            .select()
            .single();
        if (error) throw error;
        return data;
    }

    async deleteBot(botId: string) {
        const { error } = await supabase
            .from("bots")
            .delete()
            .eq("id", botId);
        if (error) throw error;
    }

    async resetBotToken(botId: string) {
        const { data, error } = await supabase
            .from("bots")
            .update({})  // triggers new token via gen_random_bytes default
            .eq("id", botId)
            .select("token")
            .single();
        // If the default doesn't fire on update, we set it manually
        if (error || !data) {
            const newToken = crypto.randomUUID().replace(/-/g, "").slice(0, 32);
            const { data: d2, error: e2 } = await supabase
                .from("bots")
                .update({ token: newToken })
                .eq("id", botId)
                .select("token")
                .single();
            if (e2) throw e2;
            return d2!.token;
        }
        return data.token;
    }

    async addBotToServer(botId: string, serverId: string) {
        // Verify user is the server owner
        const { data: server, error: serverErr } = await supabase
            .from("servers")
            .select("owner_id")
            .eq("id", serverId)
            .single();
        if (serverErr || !server) throw new Error("Server not found");
        if (server.owner_id !== (await supabase.auth.getUser()).data.user?.id) {
            throw new Error("Only the server owner can add bots");
        }

        const { data, error } = await supabase
            .from("bot_invites")
            .insert({ bot_id: botId, server_id: serverId })
            .select()
            .single();
        if (error) throw error;
        return data;
    }

    async removeBotFromServer(botId: string, serverId: string) {
        const { error } = await supabase
            .from("bot_invites")
            .delete()
            .eq("bot_id", botId)
            .eq("server_id", serverId);
        if (error) throw error;
    }

    async getBotServers(botId: string) {
        const { data, error } = await supabase
            .from("bot_invites")
            .select("server_id, servers(id, name, icon)")
            .eq("bot_id", botId);
        if (error) throw error;
        return data || [];
    }

    async authenticateBotToken(token: string) {
        const { data, error } = await supabase
            .from("bots")
            .select("*")
            .eq("token", token)
            .single();
        if (error || !data) return null;
        return data;
    }

    // ==================== BOT COMMANDS ====================

    async createBotCommand(botId: string, name: string, description: string, options: any[] = []) {
        const { data, error } = await supabase
            .from("bot_commands")
            .insert({ bot_id: botId, name: name.toLowerCase(), description, options })
            .select()
            .single();
        if (error) throw error;
        return data;
    }

    async getBotCommands(botId: string) {
        const { data, error } = await supabase
            .from("bot_commands")
            .select("*")
            .eq("bot_id", botId)
            .order("name");
        if (error) throw error;
        return data || [];
    }

    async deleteBotCommand(botId: string, name: string) {
        const { error } = await supabase
            .from("bot_commands")
            .delete()
            .eq("bot_id", botId)
            .eq("name", name);
        if (error) throw error;
    }

    async getServerCommands(serverId: string) {
        const { data, error } = await supabase.rpc("get_server_commands", {
            p_server_id: serverId,
        });
        if (error) {
            if (error.code === "42883" || error.message?.includes("function") || (error as any).status === 400) {
                return [];
            }
            throw error;
        }
        return data || [];
    }

    async executeBotCommand(channelId: string, userId: string, commandName: string, options: any[] = []) {
        const { data, error } = await supabase.rpc("execute_bot_command", {
            p_channel_id: channelId,
            p_user_id: userId,
            p_command_name: commandName,
            p_options: options,
        });
        if (error) throw error;
        return data;
    }
    // ==================== SERVER BANS ====================

    async banServerMember(serverId: string, userId: string, reason?: string): Promise<void> {
        // Remove from server members
        await supabase.from("server_members").delete().eq("server_id", serverId).eq("user_id", userId);
        // Add to bans
        const { error } = await supabase.from("server_bans").upsert({
            server_id: serverId,
            user_id: userId,
            reason: reason || null,
        }, { onConflict: "server_id,user_id" });
        if (error) throw error;
    }

    async unbanServerMember(serverId: string, userId: string): Promise<void> {
        const { error } = await supabase.from("server_bans").delete()
            .eq("server_id", serverId).eq("user_id", userId);
        if (error) throw error;
    }

    async kickServerMember(serverId: string, userId: string): Promise<void> {
        const { error } = await supabase.from("server_members").delete()
            .eq("server_id", serverId).eq("user_id", userId);
        if (error) throw error;
    }

    async getServerBans(serverId: string): Promise<{ bans: any[]; users: Record<string, any> }> {
        const { data: bans, error } = await supabase
            .from("server_bans")
            .select("server_id, user_id, reason, created_at")
            .eq("server_id", serverId);
        if (error || !bans) return { bans: [], users: {} };

        const userIds = bans.map((b: any) => b.user_id);
        const users: Record<string, any> = {};
        if (userIds.length > 0) {
            const { data: profiles } = await supabase
                .from("profiles")
                .select("user_id, username, discriminator, display_name, avatar")
                .in("user_id", userIds);
            for (const p of profiles || []) {
                users[p.user_id] = {
                    _id: p.user_id,
                    username: p.username,
                    discriminator: p.discriminator,
                    display_name: p.display_name,
                    avatar: p.avatar,
                };
            }
        }

        return {
            bans: bans.map((b: any) => ({
                _id: { server: b.server_id, user: b.user_id },
                reason: b.reason,
                created_at: b.created_at,
            })),
            users,
        };
    }

    // ==================== SERVER INVITES ====================

    async getServerInvites(serverId: string): Promise<any[]> {
        const { data, error } = await supabase
            .from("server_invites")
            .select("id, code, server_id, creator_id, created_at")
            .eq("server_id", serverId);
        if (error || !data) return [];
        return data;
    }

    async createServerInvite(
        serverId: string,
        creatorId: string,
    ): Promise<{ code: string }> {
        const code = Math.floor(10000 + Math.random() * 90000).toString();
        const { error } = await supabase.from("server_invites").insert({
            code,
            server_id: serverId,
            creator_id: creatorId,
        });
        if (error) throw error;
        return { code };
    }

    async deleteServerInvite(code: string): Promise<void> {
        const { error } = await supabase.from("server_invites").delete().eq("code", code);
        if (error) throw error;
    }

    async deleteServerInviteById(id: string): Promise<void> {
        const { error } = await supabase.from("server_invites").delete().eq("id", id);
        if (error) throw error;
    }

    // ==================== MEMBER ROLES ====================

    async updateMemberRoles(serverId: string, userId: string, roles: string[]): Promise<void> {
        try {
            const { error } = await supabase.from("server_members").update({ roles })
                .eq("server_id", serverId).eq("user_id", userId);
            if (error) console.warn("[updateMemberRoles]", error.message);
        } catch (e) {
            console.warn("[updateMemberRoles] column may not exist:", (e as any)?.message);
        }
    }

    async getMemberRoles(serverId: string, userId: string): Promise<string[]> {
        const { data, error } = await supabase.from("server_members")
            .select("roles")
            .eq("server_id", serverId).eq("user_id", userId)
            .single();
        if (error || !data) return [];
        return data.roles || [];
    }

    // ==================== CATEGORIES ====================

    async getServerCategories(serverId: string): Promise<any[]> {
        const { data, error } = await supabase.from("server_categories")
            .select("*")
            .eq("server_id", serverId)
            .order("rank", { ascending: true });
        if (error || !data) return [];
        return data;
    }

    async createServerCategory(serverId: string, title: string): Promise<any> {
        const { data, error } = await supabase.from("server_categories")
            .insert({ server_id: serverId, title })
            .select()
            .single();
        if (error) throw error;
        return data;
    }

    async updateServerCategory(categoryId: string, changes: { title?: string; channels?: string[] }): Promise<void> {
        const { error } = await supabase.from("server_categories")
            .update(changes)
            .eq("id", categoryId);
        if (error) throw error;
    }

    async deleteServerCategory(categoryId: string): Promise<void> {
        const { error } = await supabase.from("server_categories")
            .delete()
            .eq("id", categoryId);
        if (error) throw error;
    }

    // ==================== SERVER ROLES (extended) ====================

    async setServerRolePermissions(roleId: string, permissions: any): Promise<void> {
        const { error } = await supabase.from("server_roles")
            .update({ permissions })
            .eq("id", roleId);
        if (error) throw error;
    }

    async setServerRoleRank(roleId: string, rank: number): Promise<void> {
        const { error } = await supabase.from("server_roles")
            .update({ rank })
            .eq("id", roleId);
        if (error) throw error;
    }

    async setDefaultServerPermissions(serverId: string, permissions: any): Promise<void> {
        const { error } = await supabase.from("servers")
            .update({ default_permissions: permissions })
            .eq("id", serverId);
        if (error) throw error;
    }

    async deleteServerMembersWithRole(roleId: string): Promise<void> {
        // Remove role from all members who have it
        // This is used when deleting a role
        // We need to update all server_members that have this role in their roles array
        // For now, we'll handle this at the controller level
    }

    // ==================== VOICE CHANNEL SESSIONS ====================

    async joinVoiceChannel(userId: string, channelId: string): Promise<void> {
        const { error } = await supabase
            .from("voice_sessions")
            .upsert({ user_id: userId, channel_id: channelId }, { onConflict: "user_id,channel_id" });
        if (error) throw error;
    }

    async leaveVoiceChannel(userId: string, channelId: string): Promise<void> {
        const { error } = await supabase
            .from("voice_sessions")
            .delete()
            .eq("user_id", userId)
            .eq("channel_id", channelId);
        if (error) throw error;
    }

    async leaveAllVoiceChannels(userId: string): Promise<void> {
        const { error } = await supabase
            .from("voice_sessions")
            .delete()
            .eq("user_id", userId);
        if (error) throw error;
    }

    async getVoiceChannelSessions(channelId: string): Promise<any[]> {
        const { data, error } = await supabase
            .from("voice_sessions")
            .select("user_id, channel_id, joined_at, is_muted, is_deafened")
            .eq("channel_id", channelId);
        if (error) return [];
        return data || [];
    }

    async updateVoiceSessionState(userId: string, channelId: string, muted: boolean, deafened: boolean): Promise<void> {
        const { error } = await supabase
            .from("voice_sessions")
            .update({ is_muted: muted, is_deafened: deafened })
            .eq("user_id", userId)
            .eq("channel_id", channelId);
        if (error) throw error;
    }
}

export const db = new DatabaseService();

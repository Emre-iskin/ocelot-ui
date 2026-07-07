/**
 * Bot Gateway Service
 * Full Discord-like bot event system
 * Bots connect via Supabase Realtime channels and receive events
 */

import { SupabaseClient, RealtimeChannel } from "@supabase/supabase-js";

export interface BotEvent {
  type: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

export interface BotCommand {
  name: string;
  description: string;
  options: BotCommandOption[];
}

export interface BotCommandOption {
  name: string;
  type: "string" | "integer" | "boolean" | "user" | "channel" | "role";
  description: string;
  required: boolean;
  choices?: { name: string; value: string }[];
}

export class BotGatewayService {
  private supabase: SupabaseClient;
  private botId: string;
  private botToken: string;
  private channel: RealtimeChannel | null = null;
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private eventHandlers: Map<string, Function[]> = new Map();

  constructor(supabase: SupabaseClient, botId: string, botToken: string) {
    this.supabase = supabase;
    this.botId = botId;
    this.botToken = botToken;
  }

  /**
   * Connect to the bot gateway
   */
  async connect(): Promise<void> {
    console.log(`[BotGateway] Connecting bot ${this.botId}...`);

    // Subscribe to bot events channel
    this.channel = this.supabase
      .channel(`bot:${this.botId}`)
      .on("broadcast", { event: "bot-event" }, ({ payload }) => {
        this.handleEvent(payload as BotEvent);
      })
      .on("broadcast", { event: "bot-command" }, ({ payload }) => {
        this.handleCommand(payload as BotEvent);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          console.log(`[BotGateway] Bot ${this.botId} connected!`);
          await this.sendHeartbeat();
          await this.startHeartbeat();
          await this.markOnline();
          await this.emit("ready", {});
        }
      });
  }

  /**
   * Disconnect from the bot gateway
   */
  async disconnect(): Promise<void> {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    if (this.channel) {
      await this.supabase.removeChannel(this.channel);
      this.channel = null;
    }
    await this.markOffline();
    console.log(`[BotGateway] Bot ${this.botId} disconnected`);
  }

  /**
   * Send heartbeat to keep bot online
   */
  private async sendHeartbeat(): Promise<void> {
    try {
      await this.supabase.rpc("bot_heartbeat", {
        p_bot_id: this.botId,
      });
    } catch (error) {
      console.error("[BotGateway] Heartbeat failed:", error);
    }
  }

  /**
   * Start periodic heartbeat (every 30s)
   */
  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      this.sendHeartbeat();
    }, 30000);
  }

  /**
   * Mark bot as online
   */
  private async markOnline(): Promise<void> {
    try {
      await this.supabase
        .from("bots")
        .update({
          status: "online",
          last_heartbeat: new Date().toISOString(),
        })
        .eq("id", this.botId);
    } catch (error) {
      console.error("[BotGateway] Failed to mark online:", error);
    }
  }

  /**
   * Mark bot as offline
   */
  private async markOffline(): Promise<void> {
    try {
      await this.supabase
        .from("bots")
        .update({
          status: "offline",
        })
        .eq("id", this.botId);
    } catch (error) {
      console.error("[BotGateway] Failed to mark offline:", error);
    }
  }

  /**
   * Handle incoming bot event
   */
  private async handleEvent(event: BotEvent): Promise<void> {
    console.log(`[BotGateway] Event: ${event.type}`, event.payload);

    // Store event for logging
    try {
      await this.supabase.from("bot_events").insert({
        bot_id: this.botId,
        event_type: event.type,
        data: event.payload,
      });
    } catch (error) {
      console.error("[BotGateway] Failed to log event:", error);
    }

    // Call registered handlers
    const handlers = this.eventHandlers.get(event.type) || [];
    for (const handler of handlers) {
      try {
        await handler(event.payload);
      } catch (error) {
        console.error(`[BotGateway] Handler error for ${event.type}:`, error);
      }
    }
  }

  /**
   * Handle incoming bot command interaction
   */
  private async handleCommand(interaction: BotEvent): Promise<void> {
    console.log(`[BotGateway] Command: ${interaction.payload.name}`, interaction.payload);

    // Call registered command handlers
    const handlers = this.eventHandlers.get(`command:${interaction.payload.name}`) || [];
    for (const handler of handlers) {
      try {
        await handler(interaction.payload);
      } catch (error) {
        console.error(`[BotGateway] Command handler error:`, error);
      }
    }
  }

  /**
   * Register event handler
   */
  on(event: string, handler: Function): void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, []);
    }
    this.eventHandlers.get(event)!.push(handler);
  }

  /**
   * Emit event to broadcast channel
   */
  async emit(event: string, payload: Record<string, unknown>): Promise<void> {
    if (!this.channel) {
      throw new Error("Bot not connected to gateway");
    }

    await this.channel.send({
      type: "broadcast",
      event: "bot-event",
      payload: {
        type: event,
        payload,
        timestamp: new Date().toISOString(),
      },
    });
  }

  /**
   * Reply to an interaction
   */
  async replyToInteraction(
    interactionId: string,
    content: string,
    options?: { ephemeral?: boolean; embeds?: Record<string, unknown>[] }
  ): Promise<void> {
    await this.emit("interaction-reply", {
      interaction_id: interactionId,
      content,
      ...options,
    });
  }

  /**
   * Defer an interaction (show loading state)
   */
  async deferInteraction(interactionId: string): Promise<void> {
    await this.emit("interaction-defer", {
      interaction_id: interactionId,
    });
  }

  /**
   * Send a message via bot
   */
  async sendMessage(channelId: string, content: string, embeds?: Record<string, unknown>[]): Promise<any> {
    try {
      const { data, error } = await this.supabase.rpc("bot_send_message", {
        p_bot_id: this.botId,
        p_channel_id: channelId,
        p_content: content,
        p_embed: embeds ? JSON.stringify(embeds) : null,
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotGateway] Failed to send message:", error);
      throw error;
    }
  }

  /**
   * Edit a message via bot
   */
  async editMessage(messageId: string, content: string): Promise<any> {
    try {
      const { data, error } = await this.supabase.rpc("bot_edit_message", {
        p_bot_id: this.botId,
        p_message_id: messageId,
        p_content: content,
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotGateway] Failed to edit message:", error);
      throw error;
    }
  }

  /**
   * Delete a message via bot
   */
  async deleteMessage(messageId: string): Promise<any> {
    try {
      const { data, error } = await this.supabase.rpc("bot_delete_message", {
        p_bot_id: this.botId,
        p_message_id: messageId,
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotGateway] Failed to delete message:", error);
      throw error;
    }
  }

  /**
   * Kick a member via bot
   */
  async kickMember(serverId: string, userId: string, reason?: string): Promise<any> {
    try {
      const { data, error } = await this.supabase.rpc("bot_kick_member", {
        p_bot_id: this.botId,
        p_server_id: serverId,
        p_user_id: userId,
        p_reason: reason || "",
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotGateway] Failed to kick member:", error);
      throw error;
    }
  }

  /**
   * Ban a member via bot
   */
  async banMember(serverId: string, userId: string, reason?: string): Promise<any> {
    try {
      const { data, error } = await this.supabase.rpc("bot_ban_member", {
        p_bot_id: this.botId,
        p_server_id: serverId,
        p_user_id: userId,
        p_reason: reason || "",
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotGateway] Failed to ban member:", error);
      throw error;
    }
  }

  /**
   * Create a channel via bot
   */
  async createChannel(serverId: string, name: string, type: string = "TextChannel"): Promise<any> {
    try {
      const { data, error } = await this.supabase.rpc("bot_create_channel", {
        p_bot_id: this.botId,
        p_server_id: serverId,
        p_name: name,
        p_type: type,
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotGateway] Failed to create channel:", error);
      throw error;
    }
  }

  /**
   * Delete a channel via bot
   */
  async deleteChannel(channelId: string): Promise<any> {
    try {
      const { data, error } = await this.supabase.rpc("bot_delete_channel", {
        p_bot_id: this.botId,
        p_channel_id: channelId,
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotGateway] Failed to delete channel:", error);
      throw error;
    }
  }

  /**
   * Assign a role to a member via bot
   */
  async assignRole(serverId: string, userId: string, role: string): Promise<any> {
    try {
      const { data, error } = await this.supabase.rpc("bot_assign_role", {
        p_bot_id: this.botId,
        p_server_id: serverId,
        p_user_id: userId,
        p_role: role,
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotGateway] Failed to assign role:", error);
      throw error;
    }
  }

  /**
   * Remove a role from a member via bot
   */
  async removeRole(serverId: string, userId: string, role: string): Promise<any> {
    try {
      const { data, error } = await this.supabase.rpc("bot_remove_role", {
        p_bot_id: this.botId,
        p_server_id: serverId,
        p_user_id: userId,
        p_role: role,
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotGateway] Failed to remove role:", error);
      throw error;
    }
  }

  /**
   * Get server info
   */
  async getServer(serverId: string): Promise<any> {
    try {
      const { data, error } = await this.supabase.rpc("bot_get_server", {
        p_bot_id: this.botId,
        p_server_id: serverId,
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotGateway] Failed to get server:", error);
      throw error;
    }
  }

  /**
   * Get online members
   */
  async getOnlineMembers(serverId: string): Promise<any> {
    try {
      const { data, error } = await this.supabase.rpc("bot_get_online_members", {
        p_bot_id: this.botId,
        p_server_id: serverId,
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotGateway] Failed to get online members:", error);
      throw error;
    }
  }

  /**
   * Get messages from a channel
   */
  async getMessages(channelId: string, limit: number = 50): Promise<any> {
    try {
      const { data, error } = await this.supabase.rpc("bot_get_messages", {
        p_bot_id: this.botId,
        p_channel_id: channelId,
        p_limit: limit,
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotGateway] Failed to get messages:", error);
      throw error;
    }
  }

  /**
   * Get bot's channels
   */
  async getChannels(): Promise<any> {
    try {
      const { data, error } = await this.supabase.rpc("get_bot_channels", {
        p_bot_id: this.botId,
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotGateway] Failed to get channels:", error);
      throw error;
    }
  }

  /**
   * Get bot's members for a server
   */
  async getMembers(serverId: string): Promise<any> {
    try {
      const { data, error } = await this.supabase.rpc("get_bot_members", {
        p_bot_id: this.botId,
        p_server_id: serverId,
      });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotGateway] Failed to get members:", error);
      throw error;
    }
  }
}

export default BotGatewayService;

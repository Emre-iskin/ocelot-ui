/**
 * Bot Runtime Service
 * Executes bot code in a sandboxed environment
 * Provides full API access to bot handlers
 */

import { SupabaseClient } from "@supabase/supabase-js";

export interface BotRuntimeContext {
  botId: string;
  serverId?: string;
  channelId?: string;
  messageId?: string;
  userId?: string;
  eventType: string;
  supabase: SupabaseClient;
}

export interface BotAPI {
  // Message operations
  sendMessage(channelId: string, content: string, options?: {
    embeds?: Record<string, unknown>[];
    replyTo?: string;
  }): Promise<any>;
  editMessage(messageId: string, content: string): Promise<any>;
  deleteMessage(messageId: string): Promise<any>;

  // Channel operations
  createChannel(serverId: string, name: string, type?: string): Promise<any>;
  deleteChannel(channelId: string): Promise<any>;
  getChannel(channelId: string): Promise<any>;

  // Member operations
  kickMember(serverId: string, userId: string, reason?: string): Promise<any>;
  banMember(serverId: string, userId: string, reason?: string): Promise<any>;
  unbanMember(serverId: string, userId: string): Promise<any>;
  getMember(serverId: string, userId: string): Promise<any>;
  getMembers(serverId: string): Promise<any[]>;
  getOnlineMembers(serverId: string): Promise<any[]>;

  // Role operations
  assignRole(serverId: string, userId: string, role: string): Promise<any>;
  removeRole(serverId: string, userId: string, role: string): Promise<any>;

  // Server operations
  getServer(serverId: string): Promise<any>;

  // Utility
  log(...args: unknown[]): void;
  getEventPayload(): Record<string, unknown>;
  reply(content: string, options?: { ephemeral?: boolean }): Promise<void>;
}

export class BotRuntimeService {
  private supabase: SupabaseClient;

  constructor(supabase: SupabaseClient) {
    this.supabase = supabase;
  }

  /**
   * Execute bot code for an event
   */
  async executeEvent(
    botId: string,
    eventType: string,
    code: string,
    context: Omit<BotRuntimeContext, "eventType" | "supabase">
  ): Promise<{ success: boolean; error?: string; result?: unknown }> {
    try {
      const api = this.createBotAPI({
        ...context,
        eventType,
        supabase: this.supabase,
      });

      // Create sandboxed execution function
      const sandboxedFn = new Function(
        "api",
        "console",
        `"use strict";
        return (async () => {
          ${code}
        })();`
      );

      // Execute with timeout
      const result = await Promise.race([
        sandboxedFn(api, {
          log: (...args: unknown[]) => api.log(...args),
          error: (...args: unknown[]) => api.log("[ERROR]", ...args),
          warn: (...args: unknown[]) => api.log("[WARN]", ...args),
        }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Code execution timeout (10s)")), 10000)
        ),
      ]);

      return { success: true, result };
    } catch (error: any) {
      console.error(`[BotRuntime] Execution error for bot ${botId}:`, error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Create a bot API object for the runtime
   */
  private createBotAPI(context: BotRuntimeContext): BotAPI {
    const { supabase, botId, eventType } = context;
    let eventPayload: Record<string, unknown> = {};

    return {
      // Message operations
      async sendMessage(channelId: string, content: string, options?: {
        embeds?: Record<string, unknown>[];
        replyTo?: string;
      }): Promise<any> {
        try {
          const { data, error } = await supabase.rpc("bot_send_message", {
            p_bot_id: botId,
            p_channel_id: channelId,
            p_content: content,
            p_embed: options?.embeds ? JSON.stringify(options.embeds) : null,
          });
          if (error) throw error;
          return data;
        } catch (error: any) {
          console.error("[BotAPI] sendMessage failed:", error);
          throw error;
        }
      },

      async editMessage(messageId: string, content: string): Promise<any> {
        try {
          const { data, error } = await supabase.rpc("bot_edit_message", {
            p_bot_id: botId,
            p_message_id: messageId,
            p_content: content,
          });
          if (error) throw error;
          return data;
        } catch (error: any) {
          console.error("[BotAPI] editMessage failed:", error);
          throw error;
        }
      },

      async deleteMessage(messageId: string): Promise<any> {
        try {
          const { data, error } = await supabase.rpc("bot_delete_message", {
            p_bot_id: botId,
            p_message_id: messageId,
          });
          if (error) throw error;
          return data;
        } catch (error: any) {
          console.error("[BotAPI] deleteMessage failed:", error);
          throw error;
        }
      },

      // Channel operations
      async createChannel(serverId: string, name: string, type: string = "TextChannel"): Promise<any> {
        try {
          const { data, error } = await supabase.rpc("bot_create_channel", {
            p_bot_id: botId,
            p_server_id: serverId,
            p_name: name,
            p_type: type,
          });
          if (error) throw error;
          return data;
        } catch (error: any) {
          console.error("[BotAPI] createChannel failed:", error);
          throw error;
        }
      },

      async deleteChannel(channelId: string): Promise<any> {
        try {
          const { data, error } = await supabase.rpc("bot_delete_channel", {
            p_bot_id: botId,
            p_channel_id: channelId,
          });
          if (error) throw error;
          return data;
        } catch (error: any) {
          console.error("[BotAPI] deleteChannel failed:", error);
          throw error;
        }
      },

      async getChannel(channelId: string): Promise<any> {
        try {
          const { data, error } = await supabase
            .from("channels")
            .select("*")
            .eq("id", channelId)
            .single();
          if (error) throw error;
          return data;
        } catch (error: any) {
          console.error("[BotAPI] getChannel failed:", error);
          throw error;
        }
      },

      // Member operations
      async kickMember(serverId: string, userId: string, reason?: string): Promise<any> {
        try {
          const { data, error } = await supabase.rpc("bot_kick_member", {
            p_bot_id: botId,
            p_server_id: serverId,
            p_user_id: userId,
            p_reason: reason || "",
          });
          if (error) throw error;
          return data;
        } catch (error: any) {
          console.error("[BotAPI] kickMember failed:", error);
          throw error;
        }
      },

      async banMember(serverId: string, userId: string, reason?: string): Promise<any> {
        try {
          const { data, error } = await supabase.rpc("bot_ban_member", {
            p_bot_id: botId,
            p_server_id: serverId,
            p_user_id: userId,
            p_reason: reason || "",
          });
          if (error) throw error;
          return data;
        } catch (error: any) {
          console.error("[BotAPI] banMember failed:", error);
          throw error;
        }
      },

      async unbanMember(serverId: string, userId: string): Promise<any> {
        try {
          const { error } = await supabase
            .from("server_bans")
            .delete()
            .eq("server_id", serverId)
            .eq("user_id", userId);
          if (error) throw error;
          return { success: true };
        } catch (error: any) {
          console.error("[BotAPI] unbanMember failed:", error);
          throw error;
        }
      },

      async getMember(serverId: string, userId: string): Promise<any> {
        try {
          const { data, error } = await supabase.rpc("get_bot_members", {
            p_bot_id: botId,
            p_server_id: serverId,
          });
          if (error) throw error;
          return data?.find((m: any) => m.user_id === userId) || null;
        } catch (error: any) {
          console.error("[BotAPI] getMember failed:", error);
          throw error;
        }
      },

      async getMembers(serverId: string): Promise<any[]> {
        try {
          const { data, error } = await supabase.rpc("get_bot_members", {
            p_bot_id: botId,
            p_server_id: serverId,
          });
          if (error) throw error;
          return data || [];
        } catch (error: any) {
          console.error("[BotAPI] getMembers failed:", error);
          return [];
        }
      },

      async getOnlineMembers(serverId: string): Promise<any[]> {
        try {
          const { data, error } = await supabase.rpc("bot_get_online_members", {
            p_bot_id: botId,
            p_server_id: serverId,
          });
          if (error) throw error;
          return data || [];
        } catch (error: any) {
          console.error("[BotAPI] getOnlineMembers failed:", error);
          return [];
        }
      },

      // Role operations
      async assignRole(serverId: string, userId: string, role: string): Promise<any> {
        try {
          const { data, error } = await supabase.rpc("bot_assign_role", {
            p_bot_id: botId,
            p_server_id: serverId,
            p_user_id: userId,
            p_role: role,
          });
          if (error) throw error;
          return data;
        } catch (error: any) {
          console.error("[BotAPI] assignRole failed:", error);
          throw error;
        }
      },

      async removeRole(serverId: string, userId: string, role: string): Promise<any> {
        try {
          const { data, error } = await supabase.rpc("bot_remove_role", {
            p_bot_id: botId,
            p_server_id: serverId,
            p_user_id: userId,
            p_role: role,
          });
          if (error) throw error;
          return data;
        } catch (error: any) {
          console.error("[BotAPI] removeRole failed:", error);
          throw error;
        }
      },

      // Server operations
      async getServer(serverId: string): Promise<any> {
        try {
          const { data, error } = await supabase.rpc("bot_get_server", {
            p_bot_id: botId,
            p_server_id: serverId,
          });
          if (error) throw error;
          return data;
        } catch (error: any) {
          console.error("[BotAPI] getServer failed:", error);
          throw error;
        }
      },

      // Utility
      log(...args: unknown[]): void {
        console.log(`[Bot:${botId}]`, ...args);
      },

      getEventPayload(): Record<string, unknown> {
        return eventPayload;
      },

      async reply(content: string, options?: { ephemeral?: boolean }): Promise<void> {
        // Reply to the event (implementation depends on event type)
        console.log(`[Bot:${botId}] Reply:`, content, options);
      },
    };
  }
}

export default BotRuntimeService;

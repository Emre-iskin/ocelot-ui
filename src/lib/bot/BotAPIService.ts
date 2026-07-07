/**
 * Bot API Service
 * REST-like API for bots to interact with the platform
 * Uses Supabase RPC functions
 */

import { SupabaseClient } from "@supabase/supabase-js";

export class BotAPIService {
  private supabase: SupabaseClient;

  constructor(supabase: SupabaseClient) {
    this.supabase = supabase;
  }

  /**
   * Validate a bot token
   */
  async validateToken(token: string): Promise<{ valid: boolean; botId?: string; ownerId?: string }> {
    try {
      const { data, error } = await this.supabase
        .from("bots")
        .select("id, owner_id, token")
        .eq("token", token)
        .single();

      if (error || !data) {
        return { valid: false };
      }

      return { valid: true, botId: data.id, ownerId: data.owner_id };
    } catch (error) {
      return { valid: false };
    }
  }

  /**
   * Create a new bot
   */
  async createBot(ownerId: string, name: string, description?: string): Promise<any> {
    try {
      const { data, error } = await this.supabase
        .from("bots")
        .insert({
          name,
          description: description || "",
          owner_id: ownerId,
          avatar: "",
          status: "offline",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotAPI] Failed to create bot:", error);
      throw error;
    }
  }

  /**
   * Edit a bot
   */
  async editBot(botId: string, ownerId: string, updates: {
    name?: string;
    description?: string;
    avatar?: string;
    is_public?: boolean;
  }): Promise<any> {
    try {
      const { data, error } = await this.supabase
        .from("bots")
        .update(updates)
        .eq("id", botId)
        .eq("owner_id", ownerId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotAPI] Failed to edit bot:", error);
      throw error;
    }
  }

  /**
   * Delete a bot
   */
  async deleteBot(botId: string, ownerId: string): Promise<void> {
    try {
      const { error } = await this.supabase
        .from("bots")
        .delete()
        .eq("id", botId)
        .eq("owner_id", ownerId);

      if (error) throw error;
    } catch (error) {
      console.error("[BotAPI] Failed to delete bot:", error);
      throw error;
    }
  }

  /**
   * Get bot by ID
   */
  async getBot(botId: string): Promise<any> {
    try {
      const { data, error } = await this.supabase
        .from("bots")
        .select("*")
        .eq("id", botId)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("[BotAPI] Failed to get bot:", error);
      throw error;
    }
  }

  /**
   * Get all bots owned by a user
   */
  async getUserBots(ownerId: string): Promise<any[]> {
    try {
      const { data, error } = await this.supabase
        .from("bots")
        .select("*")
        .eq("owner_id", ownerId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("[BotAPI] Failed to get user bots:", error);
      return [];
    }
  }

  /**
   * Get bot commands
   */
  async getBotCommands(botId: string): Promise<any[]> {
    try {
      const { data, error } = await this.supabase
        .from("bot_commands")
        .select("*")
        .eq("bot_id", botId)
        .order("name");

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("[BotAPI] Failed to get bot commands:", error);
      return [];
    }
  }

  /**
   * Save bot commands (replace all)
   */
  async saveBotCommands(botId: string, commands: any[]): Promise<void> {
    try {
      // Delete existing commands
      await this.supabase
        .from("bot_commands")
        .delete()
        .eq("bot_id", botId);

      // Insert new commands
      if (commands.length > 0) {
        const { error } = await this.supabase
          .from("bot_commands")
          .insert(
            commands.map((cmd) => ({
              bot_id: botId,
              name: cmd.name,
              description: cmd.description,
              options: cmd.options || [],
            }))
          );

        if (error) throw error;
      }
    } catch (error) {
      console.error("[BotAPI] Failed to save bot commands:", error);
      throw error;
    }
  }

  /**
   * Save bot code
   */
  async saveBotCode(botId: string, eventType: string, code: string): Promise<void> {
    try {
      const { error } = await this.supabase
        .from("bot_code")
        .upsert(
          {
            bot_id: botId,
            event_type: eventType,
            code,
          },
          { onConflict: "bot_id,event_type" }
        );

      if (error) throw error;
    } catch (error) {
      console.error("[BotAPI] Failed to save bot code:", error);
      throw error;
    }
  }

  /**
   * Get bot code
   */
  async getBotCode(botId: string, eventType: string): Promise<string | null> {
    try {
      const { data, error } = await this.supabase
        .from("bot_code")
        .select("code")
        .eq("bot_id", botId)
        .eq("event_type", eventType)
        .single();

      if (error || !data) return null;
      return data.code;
    } catch (error) {
      console.error("[BotAPI] Failed to get bot code:", error);
      return null;
    }
  }

  /**
   * Get all bot code
   */
  async getAllBotCode(botId: string): Promise<Record<string, string>> {
    try {
      const { data, error } = await this.supabase
        .from("bot_code")
        .select("event_type, code")
        .eq("bot_id", botId);

      if (error) throw error;

      const codeMap: Record<string, string> = {};
      if (data) {
        for (const row of data) {
          codeMap[row.event_type] = row.code;
        }
      }
      return codeMap;
    } catch (error) {
      console.error("[BotAPI] Failed to get all bot code:", error);
      return {};
    }
  }

  /**
   * Get bot events (execution log)
   */
  async getBotEvents(botId: string, limit: number = 50): Promise<any[]> {
    try {
      const { data, error } = await this.supabase
        .from("bot_events")
        .select("*")
        .eq("bot_id", botId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("[BotAPI] Failed to get bot events:", error);
      return [];
    }
  }

  /**
   * Get bot stats
   */
  async getBotStats(botId: string): Promise<any> {
    try {
      const { data, error } = await this.supabase
        .from("bot_stats")
        .select("*")
        .eq("bot_id", botId)
        .order("date", { ascending: false })
        .limit(30);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("[BotAPI] Failed to get bot stats:", error);
      return [];
    }
  }

  /**
   * Invite bot to a server
   */
  async inviteBot(botId: string, serverId: string): Promise<void> {
    try {
      const { error } = await this.supabase
        .from("bot_invites")
        .insert({
          bot_id: botId,
          server_id: serverId,
        });

      if (error) throw error;
    } catch (error) {
      console.error("[BotAPI] Failed to invite bot:", error);
      throw error;
    }
  }

  /**
   * Remove bot from a server
   */
  async removeBotFromServer(botId: string, serverId: string): Promise<void> {
    try {
      const { error } = await this.supabase
        .from("bot_invites")
        .delete()
        .eq("bot_id", botId)
        .eq("server_id", serverId);

      if (error) throw error;
    } catch (error) {
      console.error("[BotAPI] Failed to remove bot from server:", error);
      throw error;
    }
  }

  /**
   * Get servers a bot is in
   */
  async getBotServers(botId: string): Promise<any[]> {
    try {
      const { data, error } = await this.supabase
        .from("bot_invites")
        .select("server_id, servers(name, icon)")
        .eq("bot_id", botId);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("[BotAPI] Failed to get bot servers:", error);
      return [];
    }
  }

  /**
   * Generate bot token (regenerate)
   */
  async regenerateToken(botId: string, ownerId: string): Promise<string | null> {
    try {
      const newToken = Array.from({ length: 24 }, () =>
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"[
          Math.floor(Math.random() * 62)
        ]
      ).join("");

      const { error } = await this.supabase
        .from("bots")
        .update({ token: newToken })
        .eq("id", botId)
        .eq("owner_id", ownerId);

      if (error) throw error;
      return newToken;
    } catch (error) {
      console.error("[BotAPI] Failed to regenerate token:", error);
      return null;
    }
  }

  /**
   * Set bot permissions for a server
   */
  async setBotPermissions(botId: string, serverId: string, permissions: number): Promise<void> {
    try {
      const { error } = await this.supabase
        .from("bot_permissions")
        .upsert(
          {
            bot_id: botId,
            server_id: serverId,
            permissions,
          },
          { onConflict: "bot_id,server_id" }
        );

      if (error) throw error;
    } catch (error) {
      console.error("[BotAPI] Failed to set bot permissions:", error);
      throw error;
    }
  }

  /**
   * Get bot permissions for a server
   */
  async getBotPermissions(botId: string, serverId: string): Promise<number> {
    try {
      const { data, error } = await this.supabase
        .from("bot_permissions")
        .select("permissions")
        .eq("bot_id", botId)
        .eq("server_id", serverId)
        .single();

      if (error || !data) return 0;
      return data.permissions;
    } catch (error) {
      console.error("[BotAPI] Failed to get bot permissions:", error);
      return 0;
    }
  }
}

export default BotAPIService;

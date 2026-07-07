export interface Database {
    public: {
        Tables: {
            profiles: {
                Row: {
                    id: string;
                    user_id: string;
                    username: string;
                    discriminator: string;
                    display_name: string | null;
                    avatar: string | null;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id?: string;
                    user_id: string;
                    username: string;
                    discriminator: string;
                    display_name?: string | null;
                    avatar?: string | null;
                    created_at?: string;
                    updated_at?: string;
                };
                Update: {
                    id?: string;
                    user_id?: string;
                    username?: string;
                    discriminator?: string;
                    display_name?: string | null;
                    avatar?: string | null;
                    created_at?: string;
                    updated_at?: string;
                };
            };
            servers: {
                Row: {
                    id: string;
                    name: string;
                    owner_id: string;
                    icon: string | null;
                    member_count: number;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id?: string;
                    name: string;
                    owner_id: string;
                    icon?: string | null;
                    member_count?: number;
                    created_at?: string;
                    updated_at?: string;
                };
                Update: {
                    id?: string;
                    name?: string;
                    owner_id?: string;
                    icon?: string | null;
                    member_count?: number;
                    created_at?: string;
                    updated_at?: string;
                };
            };
            channels: {
                Row: {
                    id: string;
                    server_id: string | null;
                    name: string | null;
                    type: "text" | "voice" | "dm" | "group";
                    owner_id: string | null;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id?: string;
                    server_id?: string | null;
                    name?: string | null;
                    type: "text" | "voice" | "dm" | "group";
                    owner_id?: string | null;
                    created_at?: string;
                    updated_at?: string;
                };
                Update: {
                    id?: string;
                    server_id?: string | null;
                    name?: string | null;
                    type?: "text" | "voice" | "dm" | "group";
                    owner_id?: string | null;
                    created_at?: string;
                    updated_at?: string;
                };
            };
            messages: {
                Row: {
                    id: string;
                    channel_id: string;
                    author_id: string;
                    content: string;
                    edited_at: string | null;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    channel_id: string;
                    author_id: string;
                    content: string;
                    edited_at?: string | null;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    channel_id?: string;
                    author_id?: string;
                    content?: string;
                    edited_at?: string | null;
                    created_at?: string;
                };
            };
            server_members: {
                Row: {
                    server_id: string;
                    user_id: string;
                };
                Insert: {
                    server_id: string;
                    user_id: string;
                };
                Update: {
                    server_id?: string;
                    user_id?: string;
                };
            };
            channel_members: {
                Row: {
                    channel_id: string;
                    user_id: string;
                };
                Insert: {
                    channel_id: string;
                    user_id: string;
                };
                Update: {
                    channel_id?: string;
                    user_id?: string;
                };
            };
            friends: {
                Row: {
                    requester_id: string;
                    addressee_id: string;
                    status: "pending" | "accepted" | "blocked";
                    created_at: string;
                };
                Insert: {
                    requester_id: string;
                    addressee_id: string;
                    status?: "pending" | "accepted" | "blocked";
                    created_at?: string;
                };
                Update: {
                    requester_id?: string;
                    addressee_id?: string;
                    status?: "pending" | "accepted" | "blocked";
                    created_at?: string;
                };
            };
            user_settings: {
                Row: {
                    user_id: string;
                    key: string;
                    value: unknown;
                    updated_at: string;
                };
                Insert: {
                    user_id: string;
                    key: string;
                    value: unknown;
                    updated_at?: string;
                };
                Update: {
                    user_id?: string;
                    key?: string;
                    value?: unknown;
                    updated_at?: string;
                };
            };
        };
        Views: Record<string, never>;
        Functions: {
            generate_discriminator: {
                Args: {
                    p_username: string;
                };
                Returns: string;
            };
            search_users: {
                Args: {
                    p_query: string;
                    p_limit?: number;
                };
                Returns: {
                    id: string;
                    username: string;
                    discriminator: string;
                    display_name: string | null;
                    avatar: string | null;
                }[];
            };
        };
        Enums: Record<string, never>;
    };
}

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type ProfileInsert = Database["public"]["Tables"]["profiles"]["Insert"];
export type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"];

export type Server = Database["public"]["Tables"]["servers"]["Row"];
export type ServerInsert = Database["public"]["Tables"]["servers"]["Insert"];

export type Channel = Database["public"]["Tables"]["channels"]["Row"];
export type ChannelInsert = Database["public"]["Tables"]["channels"]["Insert"];

export type Message = Database["public"]["Tables"]["messages"]["Row"];
export type MessageInsert = Database["public"]["Tables"]["messages"]["Insert"];

export type ServerMember = Database["public"]["Tables"]["server_members"]["Row"];
export type ChannelMember = Database["public"]["Tables"]["channel_members"]["Row"];

export type Friend = Database["public"]["Tables"]["friends"]["Row"];
export type FriendInsert = Database["public"]["Tables"]["friends"]["Insert"];

export type UserSetting = Database["public"]["Tables"]["user_settings"]["Row"];

export interface User {
    id: string;
    username: string;
    discriminator: string;
    displayName?: string;
    avatar?: string;
    custom_status?: string;
    avatar_frame_id?: string;
    createdAt: string;
}

export interface Session {
    user_id: string;
    access_token: string;
    refresh_token: string;
}

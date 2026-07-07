import { supabase, getCachedSession } from "./client";
import type { Profile, User, Session } from "./types";

export class AuthService {
    /**
     * Yeni kullanıcı kaydı - sadece username ve password
     */
    async register(
        username: string,
        password: string,
    ): Promise<{ user: User; session: Session }> {
        const cleanUsername = username.trim();
        if (cleanUsername.length < 2 || cleanUsername.length > 32) {
            throw new Error("Username must be between 2 and 32 characters");
        }

        if (!/^[a-zA-Z0-9_]+$/.test(cleanUsername)) {
            throw new Error(
                "Username can only contain letters, numbers, and underscores",
            );
        }

        // First, generate discriminator so we can create a unique email
        const discriminator = await this.generateDiscriminator(cleanUsername);

        // Use unique email per user: username+discriminator@local.local
        // This allows multiple accounts with the same username
        const email = `${cleanUsername.toLowerCase()}+${discriminator}@local.local`;

        const { data: authData, error: authError } =
            await supabase.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        username: cleanUsername,
                        discriminator,
                    },
                },
            });

        if (authError) {
            if (authError.message.includes("already registered")) {
                throw new Error("username_in_use");
            }
            throw authError;
        }

        if (!authData.user) {
            throw new Error("Registration failed");
        }

        // The handle_new_user trigger in Supabase creates the profile automatically.
        // Wait briefly for the trigger, then fetch the profile.
        await new Promise(r => setTimeout(r, 500));

        const { data: profile } = await supabase
            .from("profiles")
            .select("*")
            .eq("user_id", authData.user.id)
            .single();

        if (!profile) {
            // Trigger may have failed — create profile directly
            const { data: fallbackProfile } = await supabase
                .from("profiles")
                .upsert({
                    user_id: authData.user.id,
                    username: cleanUsername,
                    discriminator,
                    display_name: cleanUsername,
                })
                .select()
                .single();

            if (fallbackProfile) {
                return {
                    user: this.mapProfileToUser(fallbackProfile),
                    session: {
                        user_id: authData.user.id,
                        access_token: authData.session?.access_token || "",
                        refresh_token: authData.session?.refresh_token || "",
                    },
                };
            }
            throw new Error("Failed to create profile");
        }

        return {
            user: this.mapProfileToUser(profile),
            session: {
                user_id: authData.user.id,
                access_token: authData.session?.access_token || "",
                refresh_token: authData.session?.refresh_token || "",
            },
        };
    }

    /**
     * Kullanıcı girişi - username discriminator ve password
     * Format: "Username#0001" veya sadece "Username" (otomatik discriminator arama)
     */
    async login(
        usernameWithDiscriminator: string,
        password: string,
    ): Promise<{ user: User; session: Session }> {
        let username: string;
        let discriminator: string | null = null;

        if (usernameWithDiscriminator.includes("#")) {
            const parts = usernameWithDiscriminator.split("#");
            username = parts[0];
            discriminator = parts[1];
        } else {
            username = usernameWithDiscriminator;
        }

        const cleanUsername = username.trim();

        // Find profile(s) for this username
        let query = supabase
            .from("profiles")
            .select("*")
            .eq("username", cleanUsername);

        if (discriminator) {
            query = query.eq("discriminator", discriminator);
        }

        const { data: profiles, error: profileError } = await query;

        if (profileError) {
            throw profileError;
        }

        if (!profiles || profiles.length === 0) {
            throw new Error("unknown_user");
        }

        // Multiple accounts with same name but no discriminator provided
        if (profiles.length > 1 && !discriminator) {
            throw new Error("multiple_accounts_found");
        }

        const profile = profiles[0];

        // Construct unique email from username + discriminator
        const email = `${cleanUsername.toLowerCase()}+${profile.discriminator}@local.local`;
        // Fallback for old users created before discriminator-based emails
        const legacyEmail = `${cleanUsername.toLowerCase()}@local.local`;

        let authData, authError;
        const result = await supabase.auth.signInWithPassword({ email, password });
        authData = result.data;
        authError = result.error;

        // Try legacy email if new format fails
        if (authError) {
            const legacyResult = await supabase.auth.signInWithPassword({ email: legacyEmail, password });
            authData = legacyResult.data;
            authError = legacyResult.error;
        }

        if (authError) {
            if (
                authError.message.includes("Invalid login credentials")
            ) {
                throw new Error("invalid_credentials");
            }
            throw authError;
        }

        if (!authData.user) {
            throw new Error("Login failed");
        }

        return {
            user: this.mapProfileToUser(profile),
            session: {
                user_id: authData.user.id,
                access_token: authData.session?.access_token || "",
                refresh_token: authData.session?.refresh_token || "",
            },
        };
    }

    /**
     * Mevcut oturumu yenile
     */
    async refreshSession(): Promise<Session | null> {
        const session = getCachedSession();

        if (!session) {
            return null;
        }

        return {
            user_id: session.user.id,
            access_token: session.access_token,
            refresh_token: session.refresh_token,
        };
    }

    /**
     * Çıkış yap
     */
    async logout(): Promise<void> {
        await supabase.auth.signOut();
    }

    /**
     * Mevcut kullanıcıyı getir
     */
    async getCurrentUser(): Promise<User | null> {
        const session = getCachedSession();

        if (!session?.user) {
            return null;
        }

        const authUser = session.user;

        let { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("*")
            .eq("user_id", authUser.id)
            .maybeSingle();

        if (profileError || !profile) {
            // Profile doesn't exist yet — create it
            const username = authUser.user_metadata?.username || "User";
            const discriminator = authUser.user_metadata?.discriminator
                || await this.generateDiscriminator(username);

            const { data: newProfile } = await supabase
                .from("profiles")
                .upsert({
                    user_id: authUser.id,
                    username,
                    discriminator,
                    display_name: username,
                })
                .select()
                .maybeSingle();

            if (newProfile) {
                return this.mapProfileToUser(newProfile);
            }
            return null;
        }

        return this.mapProfileToUser(profile);
    }

    /**
     * Profili güncelle
     */
    async updateProfile(
        updates: Partial<Pick<Profile, "display_name" | "avatar">>,
    ): Promise<Profile> {
        const session = getCachedSession();

        if (!session?.user) {
            throw new Error("Not authenticated");
        }

        const user = session.user;

        const { data, error } = await supabase
            .from("profiles")
            .update({ ...updates, updated_at: new Date().toISOString() })
            .eq("user_id", user.id)
            .select()
            .single();

        if (error) {
            throw error;
        }

        return data;
    }

    /**
     * Kullanıcı adı ile ara
     */
    async searchUsers(query: string, limit = 10): Promise<User[]> {
        const { data, error } = await supabase.rpc("search_users", {
            p_query: query,
            p_limit: limit,
        });

        if (error) {
            throw error;
        }

        return (data || []).map((p: Profile) => this.mapProfileToUser(p));
    }

    /**
     * Arkadaş ekle
     */
    async addFriend(targetUserId: string): Promise<void> {
        const session = getCachedSession();

        if (!session?.user) {
            throw new Error("Not authenticated");
        }

        const user = session.user;

        // Check if there's an existing relationship
        const { data: existing } = await supabase
            .from("friends")
            .select("*")
            .or(
                `and(requester_id.eq.${user.id},addressee_id.eq.${targetUserId}),and(requester_id.eq.${targetUserId},addressee_id.eq.${user.id})`,
            )
            .maybeSingle();

        if (existing) {
            // If there's an incoming request from the target user, accept it
            if (existing.status === "pending" && existing.addressee_id === user.id) {
                const { error } = await supabase
                    .from("friends")
                    .update({ status: "accepted", updated_at: new Date().toISOString() })
                    .eq("id", existing.id);
                if (error) throw error;
                return;
            }
            throw new Error("already_friends");
        }

        const { error } = await supabase.from("friends").insert({
            requester_id: user.id,
            addressee_id: targetUserId,
            status: "pending",
        });

        if (error) {
            throw error;
        }
    }

    /**
     * Arkadaşlık isteğini kabul et
     */
    async acceptFriend(friendId: string): Promise<void> {
        const session = getCachedSession();

        if (!session?.user) {
            throw new Error("Not authenticated");
        }

        const user = session.user;

        const { error } = await supabase
            .from("friends")
            .update({ status: "accepted", updated_at: new Date().toISOString() })
            .eq("id", friendId)
            .eq("addressee_id", user.id);

        if (error) {
            throw error;
        }
    }

    /**
     * Arkadaşı kaldır
     */
    async removeFriend(friendId: string): Promise<void> {
        const { error } = await supabase
            .from("friends")
            .delete()
            .eq("id", friendId);

        if (error) {
            throw error;
        }
    }

    /**
     * Kullanıcıya göre arkadaşlığı bul ve kaldır
     */
    async findAndRemoveFriend(targetUserId: string): Promise<void> {
        const session = getCachedSession();

        if (!session?.user) {
            throw new Error("Not authenticated");
        }

        const user = session.user;

        const { data: friendship, error: findError } = await supabase
            .from("friends")
            .select("id")
            .or(
                `and(requester_id.eq.${user.id},addressee_id.eq.${targetUserId}),and(requester_id.eq.${targetUserId},addressee_id.eq.${user.id})`,
            )
            .maybeSingle();

        if (findError || !friendship) return;

        const { error } = await supabase
            .from("friends")
            .delete()
            .eq("id", friendship.id);

        if (error) {
            throw error;
        }
    }

    /**
     * Arkadaş listesini getir
     */
    async getFriends(): Promise<User[]> {
        const session = getCachedSession();

        if (!session?.user) {
            throw new Error("Not authenticated");
        }

        const user = session.user;

        const { data: friendships, error } = await supabase
            .from("friends")
            .select("*")
            .or(
                `and(requester_id.eq.${user.id},status.eq.accepted),and(addressee_id.eq.${user.id},status.eq.accepted)`,
            );

        if (error) {
            throw error;
        }

        if (!friendships || friendships.length === 0) {
            return [];
        }

        const friendIds = friendships.map((f: { requester_id: string; addressee_id: string }) =>
            f.requester_id === user.id ? f.addressee_id : f.requester_id,
        );

        const { data: profiles, error: profileError } = await supabase
            .from("profiles")
            .select("*")
            .in("user_id", friendIds);

        if (profileError) {
            throw profileError;
        }

        return (profiles || []).map((p: Profile) => this.mapProfileToUser(p));
    }

    /**
     * Pending arkadaşlık isteklerini getir
     */
    async getPendingFriendRequests(): Promise<
        { id: string; from: User; createdAt: string }[]
    > {
        const session = getCachedSession();

        if (!session?.user) {
            throw new Error("Not authenticated");
        }

        const user = session.user;

        const { data: requests, error } = await supabase
            .from("friends")
            .select("*")
            .eq("addressee_id", user.id)
            .eq("status", "pending");

        if (error) {
            throw error;
        }

        if (!requests || requests.length === 0) {
            return [];
        }

        const requesterIds = requests.map((r: { requester_id: string }) => r.requester_id);

        const { data: profiles } = await supabase
            .from("profiles")
            .select("*")
            .in("user_id", requesterIds);

        const profileMap = new Map<string, Profile>(
            (profiles || []).map((p: Profile) => [p.user_id, p]),
        );

        return requests.map((r: { id: string; requester_id: string; created_at: string }) => ({
            id: r.id,
            from: this.mapProfileToUser(profileMap.get(r.requester_id) as Profile),
            createdAt: r.created_at,
        }));
    }

    /**
     * Giden arkadaşlık isteklerini getir
     */
    async getOutgoingFriendRequests(): Promise<
        { id: string; to: User; createdAt: string }[]
    > {
        const session = getCachedSession();

        if (!session?.user) {
            throw new Error("Not authenticated");
        }

        const user = session.user;

        const { data: requests, error } = await supabase
            .from("friends")
            .select("*")
            .eq("requester_id", user.id)
            .eq("status", "pending");

        if (error) {
            throw error;
        }

        if (!requests || requests.length === 0) {
            return [];
        }

        const addresseeIds = requests.map((r: { addressee_id: string }) => r.addressee_id);

        const { data: profiles } = await supabase
            .from("profiles")
            .select("*")
            .in("user_id", addresseeIds);

        const profileMap = new Map<string, Profile>(
            (profiles || []).map((p: Profile) => [p.user_id, p]),
        );

        return requests.map((r: { id: string; addressee_id: string; created_at: string }) => ({
            id: r.id,
            to: this.mapProfileToUser(profileMap.get(r.addressee_id) as Profile),
            createdAt: r.created_at,
        }));
    }

    /**
     * Discriminator oluştur (0001-9999)
     */
    async generateDiscriminator(username: string): Promise<string> {
        // Mevcut discriminator'ları bul
        const { data: existing } = await supabase
            .from("profiles")
            .select("discriminator")
            .eq("username", username);

        const usedDiscriminators = new Set<string>(
            (existing || []).map((p: { discriminator: string }) => p.discriminator),
        );

        // İlk müsait discriminator'ı bul
        for (let i = 1; i <= 9999; i++) {
            const disc = i.toString().padStart(4, "0");
            if (!usedDiscriminators.has(disc)) {
                return disc;
            }
        }

        throw new Error("No available discriminator");
    }

    /**
     * Profile'ı User tipine dönüştür
     */
    private mapProfileToUser(profile: Profile): User {
        return {
            id: profile.user_id,
            username: profile.username,
            discriminator: profile.discriminator,
            displayName: profile.display_name || undefined,
            avatar: profile.avatar || undefined,
            custom_status: (profile as any).status || undefined,
            avatar_frame_id: (profile as any).avatar_frame_id || undefined,
            createdAt: profile.created_at,
        };
    }
}

export const authService = new AuthService();

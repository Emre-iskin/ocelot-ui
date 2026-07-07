/**
 * Supabase configuration helper
 * This file helps validate and manage Supabase configuration
 */

export const supabaseConfig = {
    get url() {
        return import.meta.env.VITE_SUPABASE_URL || "";
    },

    get anonKey() {
        return import.meta.env.VITE_SUPABASE_ANON_KEY || "";
    },

    get isConfigured() {
        return (
            this.url !== "" &&
            this.anonKey !== "" &&
            this.url !== "https://your-project.supabase.co" &&
            this.anonKey !== "your-anon-key"
        );
    },

    validate() {
        if (!this.isConfigured) {
            console.error(
                "Supabase is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.",
            );
            return false;
        }
        return true;
    },
};

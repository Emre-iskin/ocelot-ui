// Supabase-compatible session type
declare type Session = {
    user_id: string;
    access_token: string;
    refresh_token: string;
};

declare type SessionPrivate = Session;

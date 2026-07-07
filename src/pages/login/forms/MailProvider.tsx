interface Props {
    email?: string;
}

export function MailProvider({ email }: Props) {
    // Supabase auth doesn't use email verification
    return null;
}

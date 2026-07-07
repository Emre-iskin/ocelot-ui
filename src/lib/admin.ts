/**
 * Admin system for Ocelot.
 * EmreZenzei#0001 is the sole admin of the platform.
 */

const ADMIN_USERNAMES = ["EmreZenzei"];
const ADMIN_DISCRIMINATORS = ["0001"];

export function isAdmin(user: { username?: string; discriminator?: string } | null | undefined): boolean {
    if (!user || !user.username || !user.discriminator) return false;
    return (
        ADMIN_USERNAMES.includes(user.username) &&
        ADMIN_DISCRIMINATORS.includes(user.discriminator)
    );
}

export function isAdminById(userId: string): boolean {
    return userId === "e0c76c9b-62ce-46b5-81d3-8a7db281cc5a";
}

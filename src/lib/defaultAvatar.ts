/**
 * Default avatar generator - creates colored logo using canvas
 */

const LOGO_URL = "/assets_default/logo.jpg";

const AVATAR_COLORS = [
    "#5865F2", // blurple
    "#57F287", // green
    "#FEE75C", // yellow
    "#EB459E", // pink
    "#ED4245", // red
    "#FF6B6B", // coral
    "#4ECDC4", // teal
    "#9B59B6", // purple
    "#3498DB", // blue
    "#E67E22", // orange
    "#1ABC9C", // turquoise
    "#95A5A6", // gray
];

const avatarCache = new Map<string, string>();
let logoImage: HTMLImageElement | null = null;
let logoLoaded = false;

function loadLogo(): Promise<void> {
    if (logoLoaded) return Promise.resolve();
    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            logoImage = img;
            logoLoaded = true;
            // Regenerate all cached avatars with real logo
            const keys = Array.from(avatarCache.keys());
            avatarCache.clear();
            keys.forEach((k) => generateAvatar(k));
            resolve();
        };
        img.onerror = () => {
            logoLoaded = true;
            resolve();
        };
        img.src = LOGO_URL;
    });
}

function getColor(discriminator: string): string {
    const num = parseInt(discriminator, 10) || 0;
    return AVATAR_COLORS[num % AVATAR_COLORS.length];
}

function generateAvatar(discriminator: string): string {
    const color = getColor(discriminator);

    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;

    // Draw colored circle background
    ctx.beginPath();
    ctx.arc(64, 64, 64, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    if (logoImage) {
        // Draw logo centered, 55% size
        const logoSize = 128 * 0.55;
        const offset = (128 - logoSize) / 2;
        ctx.drawImage(logoImage, offset, offset, logoSize, logoSize);
    } else {
        // Fallback: draw "O" text
        ctx.fillStyle = "white";
        ctx.font = "bold 64px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("O", 64, 64);
    }

    return canvas.toDataURL("image/png");
}

export function getDefaultAvatar(discriminator: string): string {
    const color = getColor(discriminator);
    if (avatarCache.has(color)) {
        return avatarCache.get(color)!;
    }
    const dataUrl = generateAvatar(discriminator);
    avatarCache.set(color, dataUrl);
    return dataUrl;
}

export function pregenerateAvatars() {
    loadLogo().then(() => {
        AVATAR_COLORS.forEach((_, i) => {
            const color = AVATAR_COLORS[i];
            if (!avatarCache.has(color)) {
                avatarCache.set(color, generateAvatar(String(i)));
            }
        });
    });
}

export function getDefaultAvatarFromId(userId: string): string {
    const hash = parseInt(userId.substring(0, 8), 16) || 0;
    return getDefaultAvatar(String(Math.abs(hash)));
}

export function isDefaultAvatar(avatarUrl?: string | null): boolean {
    if (!avatarUrl) return true;
    return avatarUrl.includes("logo.jpg") || avatarUrl.includes("user.png");
}

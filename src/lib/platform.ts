import { isDesktop, isMobile, isTablet } from "react-device-detect";

export type Platform = "desktop" | "mobile" | "web";

export function detectPlatform(): Platform {
    if (isMobile || isTablet) return "mobile";
    if (isDesktop) return "desktop";
    if (typeof window !== "undefined" && navigator.maxTouchPoints > 0) return "mobile";
    return "web";
}

export const CURRENT_PLATFORM: Platform = detectPlatform();

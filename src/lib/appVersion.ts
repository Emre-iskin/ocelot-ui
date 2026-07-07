import { supabase } from "./supabase/client";

export const APP_VERSION = "1.0.0";

interface UpdateCheckResult {
    needsUpdate: boolean;
    forceUpdate: boolean;
    title: string;
    message: string;
    updateUrl: string;
    latestVersion: string;
}

let _cached: UpdateCheckResult | null = null;

export async function checkAppVersion(): Promise<UpdateCheckResult> {
    if (_cached) return _cached;

    try {
        const { data } = await supabase
            .from("app_config")
            .select("key, value")
            .in("key", [
                "min_app_version",
                "latest_app_version",
                "update_url",
                "update_title",
                "update_message",
                "force_update",
            ]);

        if (!data || data.length === 0) {
            _cached = { needsUpdate: false, forceUpdate: false, title: "", message: "", updateUrl: "", latestVersion: APP_VERSION };
            return _cached;
        }

        const config: Record<string, string> = {};
        data.forEach((row) => (config[row.key] = row.value));

        const minVersion = config.min_app_version || APP_VERSION;
        const latestVersion = config.latest_app_version || APP_VERSION;
        const needsUpdate = compareVersions(APP_VERSION, minVersion) < 0;

        _cached = {
            needsUpdate,
            forceUpdate: config.force_update === "true",
            title: config.update_title || "Guncelleme Gerekli",
            message: config.update_message || "Yeni bir versiyon mevcut.",
            updateUrl: config.update_url || "",
            latestVersion,
        };

        return _cached;
    } catch (e) {
        console.warn("[checkAppVersion] failed:", e);
        _cached = { needsUpdate: false, forceUpdate: false, title: "", message: "", updateUrl: "", latestVersion: APP_VERSION };
        return _cached;
    }
}

export function invalidateVersionCache() {
    _cached = null;
}

function compareVersions(a: string, b: string): number {
    const pa = a.split(".").map(Number);
    const pb = b.split(".").map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const na = pa[i] || 0;
        const nb = pb[i] || 0;
        if (na < nb) return -1;
        if (na > nb) return 1;
    }
    return 0;
}

/**
 * Push notification utilities.
 * - Web: VAPID Push API (Service Worker)
 * - Native Android: FCM via @capacitor/push-notifications
 */

import { supabase } from "./supabase/client";

export const VAPID_PUBLIC_KEY = "BK1KjQQygfMBGaUvYJMie8CfAwhfJx1HMZQlqqbe9ekoG3o3D9F7tV2xDUNM6FiYN-YETYTEIsZ6w7cUBCjRpqg";

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

export async function subscribeToPush(): Promise<boolean> {
    try {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (!reg) return false;

        const permission = await Notification.requestPermission();
        if (permission !== "granted") return false;

        const sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        });

        const json = sub.toJSON();
        if (!json.keys) return false;

        const { error } = await supabase.from("push_subscriptions").upsert(
            {
                endpoint: sub.endpoint,
                p256dh: json.keys.p256dh!,
                auth: json.keys.auth!,
            },
            { onConflict: "user_id,endpoint" },
        );

        if (error) {
            console.error("[Push] Failed to store subscription:", error);
            return false;
        }
        return true;
    } catch (err) {
        console.error("[Push] Subscribe failed:", err);
        return false;
    }
}

export async function unsubscribeFromPush(): Promise<boolean> {
    try {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (!reg) return false;
        const sub = await reg.pushManager.getSubscription();
        if (!sub) return false;
        await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
        await sub.unsubscribe();
        return true;
    } catch (err) {
        console.error("[Push] Unsubscribe failed:", err);
        return false;
    }
}

export async function isPushSubscribed(): Promise<boolean> {
    try {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (!reg) return false;
        const sub = await reg.pushManager.getSubscription();
        return sub !== null;
    } catch {
        return false;
    }
}

export function setAppBadge(count: number): void {
    try {
        if ("setAppBadge" in navigator) {
            if (count > 0) {
                (navigator as any).setAppBadge(count);
            } else {
                (navigator as any).clearAppBadge();
            }
        }
    } catch {}
}

export async function sendPushNotification(payload: {
    title: string;
    body: string;
    icon?: string;
    url: string;
    tag: string;
    channel_id: string;
    sender_id?: string;
}): Promise<void> {
    try {
        await supabase.functions.invoke("send-push", { body: payload });
    } catch {}
}

export async function sendCallPushNotification(payload: {
    title: string;
    body: string;
    caller_id: string;
    callee_id: string;
    channel_id: string;
    call_id: string;
}): Promise<void> {
    try {
        await supabase.functions.invoke("send-push", {
            body: { ...payload, type: "call" },
        });
    } catch {}
}

/**
 * Detect if running as native Android app
 */
export function isNativeApp(): boolean {
    try {
        return !!(window as any).Capacitor?.isNativePlatform?.() ||
            !!(window as any).native ||
            navigator.userAgent.includes("Capacitor");
    } catch {
        return false;
    }
}

let _nativePushInitialized = false;

/**
 * Initialize native FCM push notifications (Android only).
 */
export async function initNativePushNotifications(
    userId: string,
    onNotificationTap?: (data: Record<string, string>) => void,
): Promise<void> {
    if (_nativePushInitialized) {
        console.log("[Push] Already initialized, skipping");
        return;
    }

    try {
        console.log("[Push] Initializing native push, checking Capacitor...");

        // Check Capacitor availability
        const capacitor = (window as any).Capacitor;
        if (!capacitor) {
            console.error("[Push] window.Capacitor not found — not running in Capacitor");
            return;
        }

        console.log("[Push] Capacitor found, isNativePlatform:", capacitor.isNativePlatform?.(), "platform:", capacitor.getPlatform?.());

        if (!capacitor.isNativePlatform?.()) {
            console.log("[Push] Not a native platform, skipping FCM");
            return;
        }

        // Import PushNotifications
        let PushNotifications: any;
        try {
            const mod = await import("@capacitor/push-notifications");
            PushNotifications = mod.PushNotifications;
            console.log("[Push] PushNotifications module loaded successfully");
        } catch (importErr) {
            console.error("[Push] Failed to import @capacitor/push-notifications:", importErr);
            return;
        }

        if (!PushNotifications) {
            console.error("[Push] PushNotifications module is null/undefined");
            return;
        }

        console.log("[Push] Requesting notification permissions...");
        const permResult = await PushNotifications.requestPermissions();
        console.log("[Push] Permission result:", JSON.stringify(permResult));

        if (permResult.receive !== "granted") {
            console.error("[Push] Native notification permission denied:", permResult);
            return;
        }

        console.log("[Push] Permissions granted, registering for FCM...");
        await PushNotifications.register();
        console.log("[Push] register() called successfully, waiting for token...");

        _nativePushInitialized = true;

        PushNotifications.addListener("registration", async (token: any) => {
            console.log("[Push] ===== FCM TOKEN RECEIVED =====:", token?.value?.substring(0, 20) + "...");
            try {
                const platform = capacitor.getPlatform?.() || "android";
                console.log("[Push] Saving token to device_tokens table, userId:", userId, "platform:", platform);
                const { data, error } = await supabase.from("device_tokens").upsert(
                    {
                        user_id: userId,
                        token: token.value,
                        platform,
                    },
                    { onConflict: "user_id,token" },
                );
                if (error) {
                    console.error("[Push] Failed to save token:", JSON.stringify(error));
                } else {
                    console.log("[Push] Device token saved to Supabase successfully!", data);
                }
            } catch (err) {
                console.error("[Push] Failed to save device token:", JSON.stringify(err));
            }
        });

        PushNotifications.addListener("registrationError", (err: any) => {
            console.error("[Push] ===== REGISTRATION ERROR =====:", JSON.stringify(err));
        });

        PushNotifications.addListener("tokenRegistrationChanged", async (token: any) => {
            console.log("[Push] Token refreshed:", token?.value?.substring(0, 20) + "...");
            try {
                const platform = capacitor.getPlatform?.() || "android";
                const { error } = await supabase.from("device_tokens").upsert(
                    {
                        user_id: userId,
                        token: token.value,
                        platform,
                    },
                    { onConflict: "user_id,token" },
                );
                if (error) console.error("[Push] Token refresh save error:", JSON.stringify(error));
            } catch (err) {
                console.error("[Push] Failed to update token:", JSON.stringify(err));
            }
        });

        PushNotifications.addListener("pushNotificationReceived", (notification: any) => {
            console.log("[Push] Notification received in foreground:", JSON.stringify(notification));
        });

        PushNotifications.addListener("pushNotificationActionPerformed", (action: any) => {
            console.log("[Push] Notification tapped:", JSON.stringify(action));
            const data = action.notification?.data || {};
            if (onNotificationTap) {
                onNotificationTap(data);
            } else if (data.channel_id) {
                (window as any).location.hash = "";
                (window as any).history?.pushState?.({}, "", `/channel/${data.channel_id}`);
            }
        });

        console.log("[Push] ===== Native push notifications initialized successfully =====");
    } catch (err) {
        console.error("[Push] ===== Failed to init native push =====:", JSON.stringify(err));
    }
}

/**
 * Remove device token from Supabase on logout
 */
export async function removeDeviceTokens(userId: string): Promise<void> {
    try {
        await supabase.from("device_tokens").delete().eq("user_id", userId);
    } catch {}
}

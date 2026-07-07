// 100% FREE file hosting via Supabase Edge Function proxy
// Edge Function uploads to catbox.moe server-side (no CORS issues)

import { supabase, getCachedSession } from "./supabase";

const MAX_FILE_SIZE = 200 * 1024 * 1024;

export interface FileUploadResult {
    id: string;
    url: string;
    name: string;
    size: number;
    mimetype: string;
}

/**
 * Upload file via Supabase Edge Function → catbox.moe (no CORS, no expiry warning)
 */
export async function uploadFile(
    file: File,
    onProgress?: (percent: number) => void,
): Promise<FileUploadResult> {
    if (file.size > MAX_FILE_SIZE) {
        throw new Error(
            `Dosya boyutu 200MB'dan kucuk olmali (sizin dosya: ${(file.size / 1024 / 1024).toFixed(1)}MB)`,
        );
    }

    onProgress?.(10);

    const formData = new FormData();
    formData.append("file", file);

    // Get auth token for Edge Function (use cached session to avoid hang)
    const session = getCachedSession();
    const token = session?.access_token || "";

    onProgress?.(30);

    const response = await fetch(
        `${supabase.supabaseUrl}/functions/v1/upload-file`,
        {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
                apikey: supabase.supabaseKey,
            },
            body: formData,
        },
    );

    onProgress?.(80);

    if (!response.ok) {
        const err = await response.json().catch(() => ({ error: response.statusText }));
        throw new Error(err.error || `Upload failed: ${response.status}`);
    }

    const { url } = await response.json();

    onProgress?.(100);

    return {
        id: url,
        url,
        name: file.name,
        size: file.size,
        mimetype: file.type || "application/octet-stream",
    };
}

/**
 * Upload image or small video via imgbb (free, permanent, CDN)
 * Large videos (>25MB) should go through uploadFile instead
 */
export async function uploadImage(
    file: File,
    onProgress?: (percent: number) => void,
): Promise<FileUploadResult> {
    onProgress?.(10);

    const { uploadToImgbb } = await import("./imgbb");
    const url = await uploadToImgbb(file);

    onProgress?.(100);

    return {
        id: url,
        url,
        name: file.name,
        size: file.size,
        mimetype: file.type || "image/png",
    };
}

export function formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

export function isImageFile(mimetype: string): boolean {
    return mimetype.startsWith("image/");
}

export function isVideoFile(mimetype: string): boolean {
    return mimetype.startsWith("video/");
}

export function isAudioFile(mimetype: string): boolean {
    return mimetype.startsWith("audio/");
}

export function getFileIcon(mimetype: string): string {
    if (isImageFile(mimetype)) return "\u{1F5BC}\u{FE0F}";
    if (isVideoFile(mimetype)) return "\u{1F3AC}";
    if (isAudioFile(mimetype)) return "\u{1F3B5}";
    if (mimetype.includes("pdf")) return "\u{1F4C4}";
    if (mimetype.includes("word") || mimetype.includes("document"))
        return "\u{1F4DD}";
    if (mimetype.includes("sheet") || mimetype.includes("excel"))
        return "\u{1F4CA}";
    if (
        mimetype.includes("zip") ||
        mimetype.includes("rar") ||
        mimetype.includes("7z")
    )
        return "\u{1F4E6}";
    if (mimetype.includes("text")) return "\u{1F4C3}";
    return "\u{1F4CE}";
}

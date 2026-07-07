import { compressToBase64, decompressFromBase64 } from "lz-string";

const COMPRESS_THRESHOLD = 200;

export function compressContent(content: string): string {
    if (content.length < COMPRESS_THRESHOLD) return content;
    try {
        const compressed = compressToBase64(content);
        if (compressed.length < content.length) {
            return "\x01" + compressed;
        }
    } catch {}
    return content;
}

export function decompressContent(content: string): string {
    if (!content || content[0] !== "\x01") return content;
    try {
        return decompressFromBase64(content.substring(1)) || content;
    } catch {
        return content;
    }
}

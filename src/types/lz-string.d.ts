declare module "lz-string" {
    export function compressToUTF16(input: string): string;
    export function decompressFromUTF16(compressed: string): string | null;
    export function compressToEncodedURIComponent(input: string): string;
    export function decompressFromEncodedURIComponent(compressed: string): string | null;
    export function compress(input: string): string;
    export function decompress(compressed: string): string | null;
}

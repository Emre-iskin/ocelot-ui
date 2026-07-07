const IMGBB_API_KEY = import.meta.env.VITE_IMGBB_API_KEY || "your-imgbb-api-key";

export async function uploadToImgbb(
    file: File,
    name?: string,
    expiration?: number,
): Promise<string> {
    const base64 = await fileToBase64(file);

    const formData = new FormData();
    formData.append("key", IMGBB_API_KEY);
    formData.append("image", base64);
    if (name) formData.append("name", name);
    if (expiration) formData.append("expiration", String(expiration));

    const response = await fetch("https://api.imgbb.com/1/upload", {
        method: "POST",
        body: formData,
    });

    if (!response.ok) {
        throw new Error(`imgbb upload failed: ${response.statusText}`);
    }

    const result = await response.json();
    if (!result.success) {
        throw new Error("imgbb upload failed");
    }

    return result.data.url;
}

export async function uploadToImgbbFromBase64(
    base64: string,
    name?: string,
    expiration?: number,
): Promise<string> {
    const formData = new FormData();
    formData.append("key", IMGBB_API_KEY);
    formData.append("image", base64);
    if (name) formData.append("name", name);
    if (expiration) formData.append("expiration", String(expiration));

    const response = await fetch("https://api.imgbb.com/1/upload", {
        method: "POST",
        body: formData,
    });

    if (!response.ok) {
        throw new Error(`imgbb upload failed: ${response.statusText}`);
    }

    const result = await response.json();
    if (!result.success) {
        throw new Error("imgbb upload failed");
    }

    return result.data.url;
}

function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const result = reader.result as string;
            resolve(result.split(",")[1]);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

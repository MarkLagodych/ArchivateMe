// Author: Mark Lagodych, xlagodm00

const extensions: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/jxl": ".jxl",
    "image/png": ".png",
    "image/x-png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp",
    "image/avif": ".avif",
    "image/avif-sequence": ".avif",
    "image/heic": ".heic",
    "image/heic-sequence": ".heic",
    "image/heif": ".heif",
    "image/heif-sequence": ".heif",
};

export const supportedImageTypes = Object.keys(extensions);

export function getImageExtension(mimeType: string): string {
    const extension = extensions[mimeType];

    if (!extension) {
        throw new Error(`Unsupported image MIME type: ${mimeType}`);
    }

    return extension;
}

export function isSupportedImageType(mimeType: string): boolean {
    return mimeType in extensions;
}

export function isSupportedImageFile(file: File): boolean {
    return isSupportedImageType(file.type);
}

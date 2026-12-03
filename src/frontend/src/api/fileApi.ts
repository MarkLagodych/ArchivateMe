// Author: Mark Lagodych, xlagodm00

/** @returns The response object or null if the server returns 404 Not Found. */
async function loadFile(path: string): Promise<Response | null> {
    const response = await fetch("/api/load?path=" + encodeURIComponent(path));

    if (response.status === 404) {
        return null;
    }

    if (!response.ok) {
        throw new Error(`Failed to load file: ${response.status} ${response.statusText}`);
    }

    return response;
}

async function saveFile(data: Blob | string, path: string): Promise<void> {
    // We don't set Content-Type because the backend treats all files as BLOBs
    const response = await fetch("/api/save?path=" + encodeURIComponent(path), {
        method: "POST",
        body: data,
    });

    if (!response.ok) {
        throw new Error(`Failed to save file: ${response.status} ${response.statusText}`);
    }
}

export async function deleteFile(path: string): Promise<void> {
    const response = await fetch("/api/delete?path=" + encodeURIComponent(path), {
        method: "DELETE",
    });

    if (!response.ok) {
        throw new Error(`Failed to delete file: ${response.status} ${response.statusText}`);
    }
}

/** @returns The URL for the globbed file. */
export function makeGlobbedFileUrl(filePathWithoutExtension: string): string {
    return `/api/globExtAndRedirect?path=${encodeURIComponent(filePathWithoutExtension)}`;
}

/** @returns The parsed JSON data or null if the server returns 404 Not Found. */
export async function loadJson<T>(path: string): Promise<T | null> {
    const response = await loadFile(path);
    return response ? await response.json() as T : null;
}

/** @returns The loaded BLOB or null if the server returns 404 Not Found. */
export async function loadBlob(path: string): Promise<Blob | null> {
    const response = await loadFile(path);
    return response ? await response.blob() : null;
}

export async function saveJson<T>(data: T, path: string): Promise<void> {
    await saveFile(JSON.stringify(data), path);
}

export async function saveBlob(data: Blob, path: string): Promise<void> {
    await saveFile(data, path);
}

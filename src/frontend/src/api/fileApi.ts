function makeUrl(action: "load" | "save", file: string, dir?: string): string {
    if (dir) {
        return `/api/${action}/${file}?dir=${encodeURIComponent(dir)}`;
    } else {
        return `/api/${action}/${file}`;
    }
}

/** @returns The response object or null if the server returns 404 Not Found. */
async function loadFile(file: string, dir?: string): Promise<Response | null> {
    const response = await fetch(makeUrl("load", file, dir));

    if (response.status === 404) {
        return null;
    }

    if (!response.ok) {
        throw new Error(`Failed to load file: ${response.status} ${response.statusText}`);
    }

    return response;
}

async function saveFile(data: Blob | string, file: string, dir?: string): Promise<void> {
    // We don't set Content-Type because the backend treats all files as BLOBs
    const response = await fetch(makeUrl("save", file, dir), {
        method: "POST",
        body: data,
    });

    if (!response.ok) {
        throw new Error(`Failed to save file: ${response.status} ${response.statusText}`);
    }
}

export async function loadJson<T>(file: string, dir?: string): Promise<T | null> {
    const response = await loadFile(file, dir);
    return response ? await response.json() as T : null;
}

export async function loadBlob(file: string, dir?: string): Promise<Blob | null> {
    const response = await loadFile(file, dir);
    return response ? await response.blob() : null;
}

export async function saveJson<T>(data: T, file: string, dir?: string): Promise<void> {
    await saveFile(JSON.stringify(data), file, dir);
}

export async function saveBlob(data: Blob, file: string, dir?: string): Promise<void> {
    await saveFile(data, file, dir);
}

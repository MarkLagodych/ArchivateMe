function makeUrl(action: "load" | "save", file: string, dir?: string): string {
    if (dir) {
        return `/api/${action}/${file}?dir=${encodeURIComponent(dir)}`;
    } else {
        return `/api/${action}/${file}`;
    }
}

async function loadFile(file: string, dir?: string): Promise<Response> {
    const response = await fetch(makeUrl("load", file, dir));

    if (!response.ok) {
        throw new Error(`Failed to load file: ${response.status} ${response.statusText}`);
    }

    return response;
}

async function saveFile(file: string, data: Blob | string, dir?: string): Promise<void> {
    // We don't set Content-Type because the backend does not process file contents at all.
    const response = await fetch(makeUrl("save", file, dir), {
        method: "POST",
        body: data,
    });

    if (!response.ok) {
        throw new Error(`Failed to save file: ${response.status} ${response.statusText}`);
    }
}

export async function loadJson<T>(file: string, dir?: string): Promise<T> {
    const response = await loadFile(file, dir);
    return await response.json() as T;
}

export async function loadImage(file: string, dir?: string): Promise<Blob> {
    const response = await loadFile(file, dir);
    return await response.blob();
}

export async function saveJson<T>(path: string, data: T): Promise<void> {
    await saveFile(path, JSON.stringify(data));
}

export async function saveImage(path: string, data: Blob): Promise<void> {
    await saveFile(path, data);
}

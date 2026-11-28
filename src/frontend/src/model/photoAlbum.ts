// Author: Mark Lagodych, xlagodm00

import { listFiles, loadBlob, renameFile, saveBlob } from "../api/fileApi.ts";

import { PersonId } from "./familyTree.ts";

export async function listPhotoDirs(personId: PersonId): Promise<string[]> {
    return await listFiles(`photos/${personId}/`);
}

export async function listPhotos(personId: PersonId, dir: string): Promise<string[]> {
    return await listFiles(`photos/${personId}/${dir}`);
}

export async function loadPhoto(
    personId: PersonId,
    dir: string,
    filename: string,
): Promise<Blob | null> {
    return await loadBlob(`photos/${personId}/${dir}/${filename}`);
}

export async function savePhoto(
    personId: PersonId,
    dir: string,
    filename: string,
    data: Blob,
): Promise<void> {
    await saveBlob(data, `photos/${personId}/${dir}/${filename}`);
}

export async function renameDir(personId: PersonId, oldDir: string, newDir: string): Promise<void> {
    return await renameFile(`photos/${personId}/${oldDir}`, `photos/${personId}/${newDir}`);
}

export async function renamePhoto(
    personId: PersonId,
    dir: string,
    oldFilename: string,
    newFilename: string,
): Promise<void> {
    return await renameFile(
        `photos/${personId}/${dir}/${oldFilename}`,
        `photos/${personId}/${dir}/${newFilename}`,
    );
}

export async function deleteDir(personId: PersonId, dir: string): Promise<void> {
    return await renameFile(`photos/${personId}/${dir}`, `deleted_photos/${personId}/${dir}`);
}

export async function deletePhoto(
    personId: PersonId,
    dir: string,
    filename: string,
): Promise<void> {
    return await renameFile(
        `photos/${personId}/${dir}/${filename}`,
        `deleted_photos/${personId}/${dir}/${filename}`,
    );
}

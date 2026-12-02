// Author: Mark Lagodych, xlagodm00

import { deleteFile, loadJson, saveBlob, saveJson } from "../api/fileApi.ts";

import { PersonId } from "./familyTree.ts";

type FolderJson = {
    name: string;
    id: number;

    /** Photo file name (ID + extension) -> Photo description */
    photos: Record<string, string>;
};

type GalleryJson = {
    nextPhotoId: number;
    nextFolderId: number;
    folders: FolderJson[];
};

const loadGallery = (personId: PersonId): Promise<GalleryJson | null> =>
    loadJson<GalleryJson>(`${personId}/gallery.json`);

const saveGallery = (personId: PersonId, data: GalleryJson): Promise<void> =>
    saveJson(data, `${personId}/gallery.json`);

const savePhoto = (personId: PersonId, photoName: string, data: Blob): Promise<void> =>
    saveBlob(data, `${personId}/${photoName}`);

const deletePhoto = (personId: PersonId, photoName: string): Promise<void> =>
    deleteFile(`${personId}/${photoName}`);

const makePhotoUrl = (personId: PersonId, photoName: string): string => `${personId}/${photoName}`;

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

function getImageExtension(mimeType: string): string {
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

export class Photo {
    readonly id: string;
    description: string;

    constructor(name: string, description: string = "") {
        this.id = name;
        this.description = description;
    }
}

export class Folder {
    readonly id: number;
    name: string;
    photos: Photo[];

    constructor(id: number, name: string = "", photos: Photo[] = []) {
        this.id = id;
        this.name = name;
        this.photos = photos;
    }

    static fromJson(json: FolderJson): Folder {
        const photos = Object.entries(json.photos).map(([name, description]) =>
            new Photo(name, description)
        );

        return new Folder(json.id, json.name, photos);
    }

    toJson(): FolderJson {
        return {
            id: this.id,
            name: this.name,
            photos: Object.fromEntries(
                this.photos.map((photo) => [photo.id, photo.description]),
            ),
        };
    }
}

export class Gallery {
    private readonly personId: PersonId;
    private nextPhotoId: number;
    private nextFolderId: number;
    folders: Folder[];

    constructor(personId: PersonId, nextPhotoId: number, nextFolderId: number, folders: Folder[]) {
        this.personId = personId;
        this.nextPhotoId = nextPhotoId;
        this.nextFolderId = nextFolderId;
        this.folders = folders;
    }

    static defaultGallery(personId: PersonId): Gallery {
        const gallery = new Gallery(personId, 1, 1, []);
        const generalFolder = gallery.newFolder();
        generalFolder.name = "General";
        gallery.folders.push(generalFolder);
        return gallery;
    }

    static fromJson(personId: PersonId, json: GalleryJson): Gallery {
        const folders = json.folders.map((folderJson) => Folder.fromJson(folderJson));
        return new Gallery(personId, json.nextPhotoId, json.nextFolderId, folders);
    }

    toJson(): GalleryJson {
        return {
            nextPhotoId: this.nextPhotoId,
            nextFolderId: this.nextFolderId,
            folders: this.folders.map((folder) => folder.toJson()),
        };
    }

    static async load(personId: PersonId): Promise<Gallery> {
        const json = await loadGallery(personId);

        if (json === null) {
            return Gallery.defaultGallery(personId);
        }

        return Gallery.fromJson(personId, json);
    }

    save(): Promise<void> {
        const json = this.toJson();
        return saveGallery(this.personId, json);
    }

    private generateNextPhotoId(): number {
        return this.nextPhotoId++;
    }

    private generateNextFolderId(): number {
        return this.nextFolderId++;
    }

    /** Only creates a new folder, it needs to be added to the gallery manually. */
    newFolder(): Folder {
        return new Folder(this.generateNextFolderId(), "");
    }

    /** Only uploads a photo, it needs to be added to the gallery manually. */
    async uploadPhoto(photoData: Blob): Promise<Photo> {
        const name = this.generateNextPhotoId() +
            getImageExtension(photoData.type);

        await savePhoto(this.personId, name, photoData);

        return new Photo(name);
    }

    /** Only deletes a photo from the storage, it needs to be removed from the gallery manually. */
    async deletePhoto(photo: Photo): Promise<void> {
        await deletePhoto(this.personId, photo.id);
    }

    getPhotoUrl(photo: Photo): string {
        return makePhotoUrl(this.personId, photo.id);
    }
}

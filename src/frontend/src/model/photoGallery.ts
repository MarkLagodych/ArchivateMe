// Author: Mark Lagodych, xlagodm00

import { deleteFile, loadJson, saveBlob, saveJson } from "../api/fileApi.ts";

import { PersonId } from "./familyTree.ts";

type FolderJson = {
    name: string;

    /** Photo file name (ID + extension) -> Photo description */
    photos: Record<string, string>;
};

type GalleryJson = {
    nextPhotoId: number;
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
    readonly name: string;
    photos: Photo[];

    constructor(name: string = "", photos: Photo[] = []) {
        this.name = name;
        this.photos = photos;
    }

    static defaultFolder(): Folder {
        return new Folder("General photos");
    }

    static fromJson(json: FolderJson): Folder {
        const photos = Object.entries(json.photos).map(([name, description]) =>
            new Photo(name, description)
        );

        return new Folder(json.name, photos);
    }

    toJson(): FolderJson {
        return {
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
    folders: Folder[];

    constructor(personId: PersonId, nextPhotoId: number, folders: Folder[]) {
        this.personId = personId;
        this.nextPhotoId = nextPhotoId;
        this.folders = folders;
    }

    static defaultGallery(personId: PersonId): Gallery {
        return new Gallery(personId, 1, [Folder.defaultFolder()]);
    }

    static fromJson(personId: PersonId, json: GalleryJson): Gallery {
        const folders = json.folders.map((folderJson) => Folder.fromJson(folderJson));
        return new Gallery(personId, json.nextPhotoId, folders);
    }

    toJson(): GalleryJson {
        return {
            nextPhotoId: this.nextPhotoId,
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

    save(personId: PersonId): Promise<void> {
        const json = this.toJson();
        return saveGallery(personId, json);
    }

    private generateNextPhotoId(): number {
        return this.nextPhotoId++;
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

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

function getImageExtension(mimeType: string): string {
    switch (mimeType) {
        case "image/jpeg":
        case "image/jpg":
            return ".jpg";
        case "image/jxl":
            return ".jxl";

        case "image/png":
        case "image/x-png":
            return ".png";

        case "image/gif":
            return ".gif";

        case "image/webp":
            return ".webp";

        case "image/avif":
        case "image/avif-sequence":
            return ".avif";

        case "image/heic":
        case "image/heic-sequence":
            return ".heic";
        case "image/heif":
        case "image/heif-sequence":
            return ".heif";

        default:
            return ".jpg";
    }
}

export class Photo {
    name: string;
    public description: string;

    public constructor(name: string, description: string = "") {
        this.name = name;
        this.description = description;
    }
}

export class Folder {
    public name: string;
    public photos: Photo[];

    public constructor(name: string = "", photos: Photo[] = []) {
        this.name = name;
        this.photos = photos;
    }

    public static defaultFolder(): Folder {
        return new Folder("General photos");
    }

    public static fromJson(json: FolderJson): Folder {
        const photos = Object.entries(json.photos).map(([name, description]) =>
            new Photo(name, description)
        );

        return new Folder(json.name, photos);
    }

    public toJson(): FolderJson {
        return {
            name: this.name,
            photos: Object.fromEntries(
                this.photos.map((photo) => [photo.name, photo.description]),
            ),
        };
    }
}

export class Gallery {
    personId: PersonId;
    nextPhotoId: number;
    public folders: Folder[];

    public constructor(personId: PersonId, nextPhotoId: number, folders: Folder[]) {
        this.personId = personId;
        this.nextPhotoId = nextPhotoId;
        this.folders = folders;
    }

    public static empty(personId: PersonId): Gallery {
        return new Gallery(personId, 1, [Folder.defaultFolder()]);
    }

    public static fromJson(personId: PersonId, json: GalleryJson): Gallery {
        const folders = json.folders.map((folderJson) => Folder.fromJson(folderJson));
        return new Gallery(personId, json.nextPhotoId, folders);
    }

    public toJson(): GalleryJson {
        return {
            nextPhotoId: this.nextPhotoId,
            folders: this.folders.map((folder) => folder.toJson()),
        };
    }

    public static async load(personId: PersonId): Promise<Gallery> {
        const json = await loadGallery(personId);

        if (json === null) {
            return Gallery.empty(personId);
        }

        return Gallery.fromJson(personId, json);
    }

    public save(personId: PersonId): Promise<void> {
        const json = this.toJson();
        return saveGallery(personId, json);
    }

    public generateNextPhotoId(): number {
        return this.nextPhotoId++;
    }

    /** @returns The new photo and its index */
    public uploadPhoto(folderIndex: number, photoData: Blob): [Photo, number] {
        const name = this.generateNextPhotoId() +
            getImageExtension(photoData.type);
        const photo = new Photo(name);

        savePhoto(this.personId, name, photoData);

        this.folders[folderIndex].photos.push(photo);

        return [photo, this.folders[folderIndex].photos.length - 1];
    }

    public deletePhoto(folderIndex: number, photoIndex: number): void {
        const photo = this.folders[folderIndex].photos[photoIndex];

        deletePhoto(this.personId, photo.name);

        this.folders[folderIndex].photos.splice(photoIndex, 1);
    }

    public movePhoto(folderIndex: number, photoIndex: number, newPhotoIndex: number): void {
        const photo = this.folders[folderIndex].photos[photoIndex];

        this.folders[folderIndex].photos.splice(photoIndex, 1);
        this.folders[folderIndex].photos.splice(newPhotoIndex, 0, photo);
    }

    public movePhotoToFolder(
        folderIndex: number,
        photoIndex: number,
        newFolderIndex: number,
    ): void {
        const photo = this.folders[folderIndex].photos[photoIndex];

        this.folders[folderIndex].photos.splice(photoIndex, 1);
        this.folders[newFolderIndex].photos.push(photo);
    }

    public getPhotoUrl(photo: Photo): string {
        return makePhotoUrl(this.personId, photo.name);
    }

    /** @returns The new folder and its index */
    public addFolder(): [Folder, number] {
        const newFolder = new Folder();
        this.folders.push(newFolder);
        return [newFolder, this.folders.length - 1];
    }

    public deleteFolder(folderIndex: number): void {
        const folder = this.folders[folderIndex];

        if (folder.photos.length > 0) {
            throw new Error("Cannot delete a folder that contains photos");
        }

        this.folders.splice(folderIndex, 1);
    }

    public moveFolder(folderIndex: number, newFolderIndex: number): void {
        const folder = this.folders[folderIndex];

        this.folders.splice(folderIndex, 1);
        this.folders.splice(newFolderIndex, 0, folder);
    }
}

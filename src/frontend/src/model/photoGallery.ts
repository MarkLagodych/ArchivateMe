// Author: Mark Lagodych, xlagodm00

import { deleteFile, loadJson, saveBlob, saveJson } from "../api/fileApi.ts";

import { PersonId } from "./familyTree.ts";

type FolderJson = {
    name: string;

    /** Photo ID (numeric) -> Photo description */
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

const savePhoto = (personId: PersonId, photoId: number, data: Blob): Promise<void> =>
    saveBlob(data, `${personId}/${photoId}.jpg`);

const deletePhoto = (personId: PersonId, photoId: number): Promise<void> =>
    deleteFile(`${personId}/${photoId}.jpg`);

const makePhotoUrl = (personId: PersonId, photoId: number): string => `${personId}/${photoId}.jpg`;

export class Photo {
    id: number;
    public description: string;

    public constructor(id: number, description: string = "") {
        this.id = id;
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
        const photos = Object.entries(json.photos).map(([id, description]) =>
            new Photo(parseInt(id), description)
        );

        return new Folder(json.name, photos);
    }

    public toJson(): FolderJson {
        return {
            name: this.name,
            photos: Object.fromEntries(
                this.photos.map((photo) => [photo.id.toString(), photo.description]),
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
        const photoId = this.generateNextPhotoId();
        const photo = new Photo(photoId);

        savePhoto(this.personId, photoId, photoData);

        this.folders[folderIndex].photos.push(photo);

        return [photo, this.folders[folderIndex].photos.length - 1];
    }

    public deletePhoto(folderIndex: number, photoIndex: number): void {
        const photo = this.folders[folderIndex].photos[photoIndex];

        deletePhoto(this.personId, photo.id);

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
        return makePhotoUrl(this.personId, photo.id);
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

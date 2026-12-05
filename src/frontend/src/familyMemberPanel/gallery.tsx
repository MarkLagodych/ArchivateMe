// Author: Mark Lagodych, xlagodm00

import { use, useRef, useState } from "react";

import { move } from "@dnd-kit/helpers";
import { DragDropProvider, DragEndEvent } from "@dnd-kit/react";

import {
    AddGalleryFolderButton,
    GalleryFolder,
    getFolderIdFromDndId,
    makeDndFolderId,
    UploadPhotoButton,
} from "./galleryControls.tsx";
import { GalleryPhoto, LoadingPhoto } from "./galleryPhoto.tsx";
import { PhotoViewer } from "./photoViewer.tsx";

import { isSupportedImageFile, supportedImageTypes } from "../model/imageUtils.ts";
import { Folder, Gallery, Photo } from "../model/photoGallery.ts";

type TriggerSave = (
    saveObjectId: string,
    onSave: () => Promise<void>,
) => Promise<void>;

async function saveGallery(
    gallery: Gallery,
    saveObjectId: string,
    triggerSave: TriggerSave,
): Promise<void> {
    await triggerSave(saveObjectId, () => gallery.save());
}

async function uploadPhoto(gallery: Gallery, file: File): Promise<Photo | null> {
    try {
        return await gallery.uploadPhoto(file);
    } catch (error) {
        alert("Failed to upload photo");
        console.error("Failed to upload photo:", error);
        return null;
    }
}

async function deletePhoto(gallery: Gallery, photo: Photo): Promise<void> {
    try {
        await gallery.deletePhoto(photo);
    } catch (error) {
        alert("Failed to delete photo");
        console.error("Failed to delete photo:", error);
    }
}

async function handleFiles(
    gallery: Gallery,
    photos: Photo[],
    files: File[],
    setLoadingPhotoCount: React.Dispatch<React.SetStateAction<number>>,
    updatePhotos: (photos: Photo[]) => Promise<void>,
) {
    const imageFiles = files.filter(isSupportedImageFile);

    if (imageFiles.length === 0) {
        return;
    }

    setLoadingPhotoCount(imageFiles.length);

    const results = await Promise.all(
        imageFiles.map(async (file) => {
            const result = await uploadPhoto(gallery, file);
            setLoadingPhotoCount((prev) => prev - 1);
            return result;
        }),
    );

    const addedPhotos = results.filter((r) => r !== null);

    await updatePhotos([...addedPhotos, ...photos]);
}

async function moveToFolder(
    sourceId: string,
    targetId: string,
    currentFolderId: number,
    photos: Photo[],
    gallery: Gallery,
    updatePhotos: (photos: Photo[]) => Promise<void>,
    saveGallery: () => Promise<void>,
) {
    const folderId = getFolderIdFromDndId(targetId);

    if (folderId === currentFolderId) {
        return;
    }

    const targetFolder = gallery.folders.find((f) => f.id === folderId);

    if (!targetFolder) {
        console.error("Target folder not found");
        return;
    }

    const sourceIndex = photos.findIndex((p) => p.id === sourceId);

    if (sourceIndex === -1) {
        console.error("Source photo not found");
        return;
    }

    const photoToMove = photos[sourceIndex];

    // Remove the photo from the current folder
    const newPhotos = [...photos];
    newPhotos.splice(sourceIndex, 1);
    await updatePhotos(newPhotos);

    // Add the photo to the target folder
    targetFolder.photos.unshift(photoToMove);
    await saveGallery();
}

export function GalleryView(
    props: {
        galleryPromise: Promise<Gallery>;
        saveObjectId: string;
        onTriggerSave: TriggerSave;
    },
) {
    const gallery = use(props.galleryPromise);
    const saveCurrentGallery = () =>
        saveGallery(gallery, props.saveObjectId, props.onTriggerSave);

    const [currentFolderId, setCurrentFolderId] = useState(gallery.folders[0].id);

    const currentFolder = gallery.folders.find((folder) => folder.id === currentFolderId) ??
        gallery.folders[0];

    const [folders, setFolders] = useState(gallery.folders);

    const [photos, setPhotos] = useState(currentFolder.photos);

    const [loadingPhotoCount, setLoadingPhotoCount] = useState(0);

    const [isDragging, setIsDragging] = useState(false);

    const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);

    const uploadInputRef = useRef<HTMLInputElement>(null);

    function selectFolder(folder: Folder) {
        setCurrentFolderId(folder.id);
        setPhotos(folder.photos);
    }

    async function updatePhotos(photos: Photo[]): Promise<void> {
        currentFolder.photos = photos;

        await saveCurrentGallery();

        setPhotos(photos);
    }

    async function updateFolders(folders: Folder[]): Promise<void> {
        gallery.folders = folders;

        await saveCurrentGallery();

        setFolders(folders);
    }

    async function renameFolder(folder: Folder): Promise<void> {
        const name = prompt("Rename folder", folder.name);

        if (name === null) {
            return;
        }

        const trimmedName = name.trim().normalize();

        if (trimmedName.length === 0) {
            alert("Folder name cannot be empty");
            return;
        }

        folder.name = trimmedName;
        await updateFolders([...folders]);
    }

    async function deleteFolder(folder: Folder): Promise<void> {
        if (folders.length === 1) {
            alert("Cannot delete the last folder");
            return;
        }

        if (folder.photos.length > 0) {
            alert("Move or delete all photos in this folder before deleting it");
            return;
        }

        const remainingFolders = folders.filter((item) => item.id !== folder.id);
        await updateFolders(remainingFolders);

        if (currentFolderId === folder.id) {
            selectFolder(remainingFolders[0]);
        }
    }

    async function onDragEnd(event: DragEndEvent): Promise<void> {
        const { canceled, target, source } = event.operation;

        if (canceled || target === null || source === null) {
            return;
        }

        if (source.type === "folder") {
            if (target.type === "folder") {
                const reorderedFolders = move(
                    folders.map((folder) => ({ id: makeDndFolderId(folder, "sortable"), folder })),
                    event,
                ).map(({ folder }) => folder);

                await updateFolders(reorderedFolders);
            }

            return;
        }

        // If dragging a photo onto a folder, move the photo to that folder
        if (source.type === "photo" && target.type === "folder") {
            await moveToFolder(
                source.id as string,
                target.id as string,
                currentFolderId,
                photos,
                gallery,
                updatePhotos,
                saveCurrentGallery,
            );
            return;
        }

        // Else, reorder the photos
        await updatePhotos(move(photos, event));
    }

    function onFileDragOver(e: React.DragEvent) {
        if (!e.dataTransfer.types.includes("Files")) {
            return;
        }

        e.preventDefault();
        setIsDragging(true);
    }

    function onFileDragLeave(e: React.DragEvent) {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setIsDragging(false);
        }
    }

    async function onUploadFiles(files: File[]): Promise<void> {
        if (loadingPhotoCount > 0) {
            alert("Please wait for the current uploads to complete before adding more files");
            return;
        }

        await handleFiles(gallery, photos, files, setLoadingPhotoCount, updatePhotos);
    }

    async function onUploadInputChange(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
        const files = Array.from(e.currentTarget.files ?? []);
        e.currentTarget.value = "";
        await onUploadFiles(files);
    }

    async function onFileDrop(e: React.DragEvent): Promise<void> {
        if (!e.dataTransfer.types.includes("Files")) {
            return;
        }

        e.preventDefault();
        setIsDragging(false);

        const files = Array.from(e.dataTransfer.files);
        await onUploadFiles(files);
    }

    async function onDelete(index: number) {
        await deletePhoto(gallery, photos[index]);

        const newPhotos = [...photos];
        newPhotos.splice(index, 1);
        await updatePhotos(newPhotos);
    }

    async function addFolder() {
        const folder = gallery.newFolder();
        folder.name = "New Folder";

        await updateFolders([...folders, folder]);
    }

    function onShowPreview(photo: Photo) {
        setSelectedPhoto(photo);
    }

    const draggingBorderClass = isDragging ? "border-4 border-blue-500 border-dashed" : "";

    return (
        <>
            <div className="w-full h-full flex flex-col">
                <DragDropProvider onDragEnd={onDragEnd}>
                    <div className="flex flex-row">
                        <div className="flex flex-col mx-1 max-w-23 gap-1">
                            <input
                                ref={uploadInputRef}
                                type="file"
                                accept={supportedImageTypes.join(",")}
                                multiple
                                className="hidden"
                                onChange={onUploadInputChange}
                            />
                            <UploadPhotoButton onClick={() => uploadInputRef.current?.click()} />
                            <AddGalleryFolderButton onClick={addFolder} />
                        </div>

                        <div className="min-h-24 flex-auto flex flex-row overflow-x-scroll">
                            {folders.map((folder, index) => (
                                <GalleryFolder
                                    key={folder.id}
                                    folder={folder}
                                    index={index}
                                    isSelected={folder.id === currentFolderId}
                                    onSelect={() => selectFolder(folder)}
                                    onRename={() => renameFolder(folder)}
                                    onDelete={() => deleteFolder(folder)}
                                />
                            ))}
                        </div>
                    </div>

                    <div
                        onDragOver={onFileDragOver}
                        onDragLeave={onFileDragLeave}
                        onDrop={onFileDrop}
                        className={`min-h-0 flex-auto flex flex-wrap content-start overflow-y-scroll ${draggingBorderClass}`}
                    >
                        {Array.from({ length: loadingPhotoCount }).map((_, i) => (
                            <LoadingPhoto key={i} />
                        ))}

                        {photos.map((photo, index) => (
                            <GalleryPhoto
                                key={photo.id}
                                gallery={gallery}
                                photo={photo}
                                index={index}
                                onView={() => onShowPreview(photo)}
                                onDelete={() => onDelete(index)}
                            />
                        ))}

                        {photos.length === 0 && loadingPhotoCount === 0 && (
                            <div className="w-full h-full min-h-0 flex-auto flex flex-col items-center justify-center text-center text-gray-500">
                                <p>No images yet.</p>
                                <p>Drag and drop them here.</p>
                            </div>
                        )}
                    </div>
                </DragDropProvider>
            </div>

            {selectedPhoto && (
                <PhotoViewer
                    gallery={gallery}
                    photo={selectedPhoto}
                    onSave={saveCurrentGallery}
                    onClose={() => setSelectedPhoto(null)}
                />
            )}
        </>
    );
}

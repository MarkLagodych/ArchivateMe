import { use, useRef, useState } from "react";

import { DragDropProvider, DragEndEvent, useDragOperation, useDroppable } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";
import { move } from "@dnd-kit/helpers";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faEllipsisVertical,
    faFolder,
    faPen,
    faPlus,
    faTrashCan,
} from "@fortawesome/free-solid-svg-icons";

import { ContextMenu } from "radix-ui";

import { Spinner } from "../spinner.tsx";

import { Folder, Gallery, Photo } from "../model/photoGallery.ts";
import { isSupportedImageFile } from "../model/imageUtils.ts";

async function saveGallery(gallery: Gallery) {
    try {
        // TODO add autosave status
        await gallery.save();
    } catch (error) {
        alert("Failed to save gallery");
        console.error("Failed to save gallery:", error);
    }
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
    saveGallery: (gallery: Gallery) => Promise<void>,
) {
    const folderId = parseInt(targetId.split("_")[1]);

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
    await saveGallery(gallery);
}

function openContextMenu(e: React.MouseEvent<HTMLButtonElement>, trigger: HTMLElement | null) {
    e.stopPropagation();

    if (!trigger) {
        return;
    }

    trigger.dispatchEvent(
        new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: e.clientX,
            clientY: e.clientY,
        }),
    );
}

export function GalleryView(props: { galleryPromise: Promise<Gallery> }) {
    const gallery = use(props.galleryPromise);

    const [currentFolderId, setCurrentFolderId] = useState(gallery.folders[0].id);

    const currentFolder = gallery.folders.find((folder) => folder.id === currentFolderId) ??
        gallery.folders[0];

    function selectFolder(folder: Folder) {
        setCurrentFolderId(folder.id);
        setPhotos(folder.photos);
    }

    const [folders, setFolders] = useState(gallery.folders);

    const [photos, setPhotos] = useState(currentFolder.photos);

    const [loadingPhotoCount, setLoadingPhotoCount] = useState(0);

    const [isDragging, setIsDragging] = useState(false);

    async function updatePhotos(photos: Photo[]): Promise<void> {
        currentFolder.photos = photos;

        setPhotos(photos);

        await saveGallery(gallery);
    }

    async function updateFolders(folders: Folder[]): Promise<void> {
        gallery.folders = folders;

        setFolders(folders);

        await saveGallery(gallery);
    }

    async function renameFolder(folder: Folder): Promise<void> {
        const name = prompt("Rename folder", folder.name);

        if (name === null) {
            return;
        }

        const trimmedName = name.trim();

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

    async function onImageDragEnd(event: DragEndEvent): Promise<void> {
        if (event.canceled || event.operation.target === null || event.operation.source === null) {
            return;
        }

        const sourceId = String(event.operation.source.id);
        const targetId = String(event.operation.target.id);

        if (sourceId.startsWith("folder_")) {
            if (targetId.startsWith("folder_")) {
                const reorderedFolders = move(
                    folders.map((folder) => ({ id: `folder_${folder.id}`, folder })),
                    event,
                ).map(({ folder }) => folder);

                await updateFolders(reorderedFolders);
            }

            return;
        }

        // If dragging a photo onto a folder, move the photo to that folder
        if (!sourceId.startsWith("folder_") && targetId.startsWith("folder_")) {
            await moveToFolder(
                sourceId,
                targetId,
                currentFolderId,
                photos,
                gallery,
                updatePhotos,
                saveGallery,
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

    async function onFileDrop(e: React.DragEvent): Promise<void> {
        if (!e.dataTransfer.types.includes("Files")) {
            return;
        }

        e.preventDefault();
        setIsDragging(false);

        if (loadingPhotoCount > 0) {
            alert("Please wait for the current uploads to complete before adding more files");
            return;
        }

        const files = Array.from(e.dataTransfer.files);
        await handleFiles(gallery, photos, files, setLoadingPhotoCount, updatePhotos);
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

    const draggingBorderClass = isDragging ? "border-4 border-blue-500 border-dashed" : "";

    return (
        <div className="w-full h-full flex flex-col">
            <DragDropProvider onDragEnd={onImageDragEnd}>
                <div className="min-h-24 flex flex-row overflow-x-scroll">
                    <AddGalleryFolderButton onClick={addFolder} />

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
                            onDelete={() => onDelete(index)}
                        />
                    ))}

                    {photos.length === 0 && loadingPhotoCount === 0 && (
                        <div className="w-full h-full min-h-0 flex-auto flex items-center justify-center text-gray-500">
                            No images yet. Drop them here.
                        </div>
                    )}
                </div>
            </DragDropProvider>
        </div>
    );
}

function AddGalleryFolderButton(props: { onClick: () => void }) {
    return (
        <div
            className="w-14 h-20 min-w-14 m-1 flex flex-col items-center justify-center rounded-md bg-white hover:bg-gray-200 active:bg-gray-300 border border-gray-300 cursor-pointer"
            onClick={props.onClick}
        >
            <FontAwesomeIcon icon={faPlus} size="2x" />
            <span>Add</span>
        </div>
    );
}

function GalleryFolder(props: {
    folder: Folder;
    index: number;
    isSelected: boolean;
    onSelect: () => void;
    onRename: () => Promise<void>;
    onDelete: () => Promise<void>;
}) {
    const [element, setElement] = useState<HTMLElement | null>(null);

    const { isDragging, isDropping } = useSortable({
        id: "folder_" + props.folder.id,
        index: props.index,
        element,
        type: "folder",
        accept: ["folder"],
    });

    const { isDropTarget } = useDroppable({
        id: "folder_" + props.folder.id,
        element,
        accept: ["photo"],
    });
    const { source } = useDragOperation();

    const menuTriggerRef = useRef<HTMLElement | null>(null);

    const shadowClass = isDragging ? "shadow-2xl shadow-slate-900" : "";
    const isPhotoBeingDragged = source?.type === "photo";

    const backgroundClass = props.isSelected
        ? "bg-blue-100"
        : "bg-white hover:bg-gray-100 active:bg-gray-200";

    const borderClass = isDropTarget
        ? "border-4 border-blue-500"
        : isPhotoBeingDragged
        ? "border-2 border-blue-300 border-dashed"
        : props.isSelected
        ? "border-2 border-blue-500"
        : "border border-gray-300";

    return (
        <ContextMenu.Root>
            <ContextMenu.Trigger ref={menuTriggerRef} asChild>
                <div
                    ref={setElement}
                    onClick={props.onSelect}
                    className={`relative w-20 h-20 min-w-20 min-h-20 m-1 flex flex-col items-center justify-center rounded-md cursor-pointer ${backgroundClass} ${borderClass} ${shadowClass}`}
                >
                    <FontAwesomeIcon icon={faFolder} size="2x" />
                    <span className="w-full min-w-0 break-words text-center line-clamp-2">
                        {props.folder.name}
                    </span>

                    {!isDragging && !isDropping && (
                        <button
                            type="button"
                            onClick={(e) => openContextMenu(e, menuTriggerRef.current)}
                            className="absolute top-0 right-0 w-6 h-6 rounded-md hover:bg-slate-300/70 active:bg-slate-400/70"
                        >
                            <FontAwesomeIcon
                                icon={faEllipsisVertical}
                                className="text-gray-600"
                            />
                        </button>
                    )}
                </div>
            </ContextMenu.Trigger>

            <ContextMenu.Portal>
                <ContextMenu.Content className="bg-white border border-gray-300 rounded-md shadow-lg">
                    <ContextMenu.Item
                        onSelect={props.onRename}
                        className="p-2 rounded-md hover:bg-gray-200 active:bg-gray-400 cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faPen} />
                        Rename
                    </ContextMenu.Item>
                    <ContextMenu.Item
                        onSelect={props.onDelete}
                        className="p-2 text-red-500 rounded-md hover:bg-gray-200 active:bg-gray-400 cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faTrashCan} />
                        Delete
                    </ContextMenu.Item>
                </ContextMenu.Content>
            </ContextMenu.Portal>
        </ContextMenu.Root>
    );
}

function LoadingPhoto() {
    return (
        <div className="w-32 h-32 flex items-center justify-center bg-gray-200 rounded-md m-1">
            <Spinner />
        </div>
    );
}

function GalleryPhoto(
    props: {
        gallery: Gallery;
        photo: Photo;
        index: number;
        onDelete: () => Promise<void>;
    },
) {
    const [element, setElement] = useState<HTMLElement | null>(null);
    const { isDragging, isDropping } = useSortable({
        id: props.photo.id,
        index: props.index,
        element,
        type: "photo",
        accept: ["photo"],
    });
    const { source, target } = useDragOperation();

    const shadowClass = isDragging ? "shadow-2xl shadow-slate-900" : "";
    const shrinkClass = isDragging && source?.id === props.photo.id &&
            String(target?.id ?? "").startsWith("folder_")
        ? "scale-50"
        : "";

    const menuTriggerRef = useRef<HTMLElement | null>(null);

    // TODO add image preview
    return (
        <div ref={setElement} className="relative">
            <ContextMenu.Root>
                <ContextMenu.Trigger ref={menuTriggerRef}>
                    <img
                        key={props.photo.id}
                        src={props.gallery.getPhotoUrl(props.photo)}
                        alt={props.photo.description}
                        draggable={false}
                        className={`w-32 h-32 object-cover m-1 rounded-md cursor-pointer transition-transform duration-150 ${shadowClass} ${shrinkClass}`}
                    />

                    {!isDragging && !isDropping && (
                        <button
                            type="button"
                            onClick={(e) => openContextMenu(e, menuTriggerRef.current)}
                            className="absolute top-1 right-1 w-6 h-6 rounded-md hover:bg-slate-300/70 active:bg-slate-400/70"
                        >
                            <FontAwesomeIcon
                                icon={faEllipsisVertical}
                                className="text-white drop-shadow-sm drop-shadow-slate-900"
                            />
                        </button>
                    )}
                </ContextMenu.Trigger>

                <ContextMenu.Portal>
                    <ContextMenu.Content className="bg-white border border-gray-300 rounded-md shadow-lg">
                        <ContextMenu.Item
                            onSelect={props.onDelete}
                            className="p-2 text-red-500 rounded-md hover:bg-gray-200 active:bg-gray-400 cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faTrashCan} />
                            Delete
                        </ContextMenu.Item>
                    </ContextMenu.Content>
                </ContextMenu.Portal>
            </ContextMenu.Root>
        </div>
    );
}

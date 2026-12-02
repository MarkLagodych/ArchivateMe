import { use, useRef, useState } from "react";

import { DragDropProvider, DragEndEvent, useDroppable } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";
import { move } from "@dnd-kit/helpers";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEllipsisVertical, faFolder, faTrashCan } from "@fortawesome/free-solid-svg-icons";

import { ContextMenu } from "radix-ui";

import { Spinner } from "../spinner.tsx";

import { Folder, Gallery, isSupportedImageFile, Photo } from "../model/photoGallery.ts";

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

export function GalleryView(props: { galleryPromise: Promise<Gallery> }) {
    const gallery = use(props.galleryPromise);

    // TODO add folder view
    const currentFolder = gallery.folders[0];

    const [photos, setPhotos] = useState(currentFolder.photos);

    const [loadingPhotoCount, setLoadingPhotoCount] = useState(0);

    async function updatePhotos(photos: Photo[]): Promise<void> {
        currentFolder.photos = photos;

        setPhotos(photos);

        await saveGallery(gallery);
    }

    const [isDragging, setIsDragging] = useState(false);

    async function onImageDragEnd(event: DragEndEvent): Promise<void> {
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

    const draggingBorderClass = isDragging ? "border-4 border-blue-500 border-dashed" : "";

    return (
        <div className="w-full h-full flex flex-col">
            <DragDropProvider onDragEnd={onImageDragEnd}>
                <div className="flex flex-row overflow-x-scroll">
                    <GalleryFolder folder={currentFolder} />
                </div>

                <div
                    onDragOver={onFileDragOver}
                    onDragLeave={onFileDragLeave}
                    onDrop={onFileDrop}
                    className={`min-h-0 flex flex-wrap content-start overflow-y-scroll ${draggingBorderClass}`}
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
                </div>
            </DragDropProvider>
        </div>
    );
}

function GalleryFolder(props: { folder: Folder }) {
    const { isDropTarget, ref } = useDroppable({ id: props.folder.id });

    // TODO implement D&D for folders

    return (
        <div
            ref={ref}
            className="w-20 h-20 m-1 flex flex-col items-center justify-center bg-white rounded-md border border-gray-300"
        >
            <FontAwesomeIcon icon={faFolder} size="2x" />
            <span>{props.folder.name}</span>
        </div>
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
    const { isDragging } = useSortable({ id: props.photo.id, index: props.index, element });

    const shadowClass = isDragging ? "shadow-2xl shadow-slate-900" : "";

    const triggerRef = useRef<HTMLElement | null>(null);

    function openMenu(e: React.MouseEvent<HTMLButtonElement>) {
        e.stopPropagation();

        if (!triggerRef.current) {
            return;
        }

        triggerRef.current.dispatchEvent(
            new MouseEvent("contextmenu", {
                bubbles: true,
                cancelable: true,
                clientX: e.clientX,
                clientY: e.clientY,
            }),
        );
    }

    // TODO add image preview
    return (
        <div ref={setElement} className="relative">
            <ContextMenu.Root>
                <ContextMenu.Trigger ref={triggerRef}>
                    <img
                        key={props.photo.id}
                        src={props.gallery.getPhotoUrl(props.photo)}
                        alt={props.photo.description}
                        draggable={false}
                        className={`w-32 h-32 object-cover m-1 rounded-md cursor-pointer ${shadowClass}`}
                    />

                    <button
                        type="button"
                        onClick={openMenu}
                        className="absolute top-1 right-1 w-6 h-6 rounded-md hover:bg-slate-300/70 active:bg-slate-400/70"
                    >
                        <FontAwesomeIcon
                            icon={faEllipsisVertical}
                            className="text-white drop-shadow-sm drop-shadow-slate-900"
                        />
                    </button>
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

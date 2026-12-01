import { use, useState } from "react";

import { DragDropProvider, DragEndEvent } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";
import { move } from "@dnd-kit/helpers";

import { Folder, Gallery, isSupportedImageFile, Photo } from "../model/photoGallery.ts";

type PhotoUpdater = (oldPhotos: Photo[]) => Photo[];
type AsyncUpdatePhotos = (updater: PhotoUpdater) => Promise<void>;

async function onExternalDrop(files: File[], gallery: Gallery, updatePhotos: AsyncUpdatePhotos) {
    const imageFiles = files.filter(isSupportedImageFile);

    await Promise.all(
        imageFiles.map(async (file) => {
            let newPhoto: Photo;
            try {
                newPhoto = await gallery.uploadPhoto(file);
            } catch (error) {
                alert("Failed to upload photo");
                console.log("Failed to upload photo:", error);
                return;
            }

            await updatePhotos((oldPhotos) => [...oldPhotos, newPhoto]);
        }),
    );
}

export function GalleryView(props: { galleryPromise: Promise<Gallery> }) {
    const gallery = use(props.galleryPromise);

    // TODO add folder view
    const currentFolder = gallery.folders[0];

    const [photos, setPhotos] = useState(currentFolder.photos);

    async function updatePhotos(updater: PhotoUpdater): Promise<void> {
        setPhotos((oldPhotos) => {
            const newPhotos = updater(oldPhotos);
            currentFolder.photos = newPhotos;
            return newPhotos;
        });

        try {
            // TODO add autosave status
            await gallery.save();
        } catch (error) {
            alert("Failed to save gallery");
            console.error("Failed to save gallery:", error);
        }
    }

    const [isDragging, setIsDragging] = useState(false);

    async function onImageDragEnd(event: DragEndEvent): Promise<void> {
        await updatePhotos((oldPhotos) => move(oldPhotos, event));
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
        await onExternalDrop(Array.from(e.dataTransfer.files), gallery, updatePhotos);
        // add loading skeletons
    }

    const draggingBorderClass = isDragging ? "border-4 border-blue-500 border-dashed" : "";

    return (
        <DragDropProvider onDragEnd={onImageDragEnd}>
            <div
                onDragOver={onFileDragOver}
                onDragLeave={onFileDragLeave}
                onDrop={onFileDrop}
                className={`min-h-0 flex flex-wrap content-start overflow-y-scroll ${draggingBorderClass}`}
            >
                {photos.map((photo, index) => (
                    <GalleryPhoto key={photo.id} gallery={gallery} photo={photo} index={index} />
                ))}
            </div>
        </DragDropProvider>
    );
}

function GalleryPhoto(props: { gallery: Gallery; photo: Photo; index: number }) {
    const [element, setElement] = useState<HTMLElement | null>(null);
    const { isDragging } = useSortable({ id: props.photo.id, index: props.index, element });

    const shadowClass = isDragging ? "shadow-2xl shadow-slate-900" : "";

    return (
        <div ref={setElement}>
            <img
                key={props.photo.id}
                src={props.gallery.getPhotoUrl(props.photo)}
                alt={props.photo.description}
                draggable={false}
                className={`w-32 h-32 object-cover m-1 rounded-md ${shadowClass}`}
            />
        </div>
    );
}

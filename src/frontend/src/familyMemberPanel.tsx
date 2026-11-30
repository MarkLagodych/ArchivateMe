// Author: Mark Lagodych, xlagodm00

import { Suspense, use, useMemo, useState } from "react";

import { DragDropProvider, DragEndEvent } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";
import { move } from "@dnd-kit/helpers";

import { Spinner } from "./spinner.tsx";

import { Person } from "./model/familyTree.ts";
import { Folder, Gallery, Photo } from "./model/photoGallery.ts";

export function FamilyMemberPanel(props: { person: Person; onClose: () => void }) {
    const [description, setDescription] = useState(props.person.description);

    const onSetDescription = (value: string) => {
        props.person.description = value;
        setDescription(value);
    };

    const galleryPromise = useMemo(() => Gallery.load(props.person.id), [props.person]);

    return (
        <div className="w-full h-full flex flex-col p-2 bg-neutral-400/30 backdrop-blur-sm">
            <span className="w-full flex flex-row justify-between items-center">
                <button
                    type="button"
                    className="m-1 p-1 w-8 h-8 bg-white hover:bg-gray-200 active:bg-gray-400 rounded-full"
                    onClick={props.onClose}
                >
                    ❌
                </button>

                <h2 className="text-4xl font-bold">{props.person.name}</h2>
            </span>

            <textarea
                className="resize-y my-2 p-2 min-h-10 rounded-md bg-white"
                value={description}
                placeholder="Person description..."
                onChange={(e) => onSetDescription(e.target.value)}
                aria-multiline
            />

            <div className="flex-auto flex">
                <Suspense
                    fallback={
                        <div className="m-auto">
                            <Spinner />
                        </div>
                    }
                >
                    <GalleryView galleryPromise={galleryPromise} />
                </Suspense>
            </div>
        </div>
    );
}

function GalleryView(props: { galleryPromise: Promise<Gallery> }) {
    const gallery = use(props.galleryPromise);

    // TODO add folder view
    const currentFolder = gallery.folders[0];

    const [photos, setPhotos] = useState(currentFolder.photos);

    function onDragEnd(event: DragEndEvent) {
        setPhotos((oldPhotos) => move(oldPhotos, event));
    }

    return (
        <DragDropProvider onDragEnd={onDragEnd}>
            <div className="flex flex-wrap content-start overflow-y-scroll">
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

    const shadowClass = isDragging ? "shadow-2xl" : "";

    return (
        <div ref={setElement}>
            <img
                key={props.photo.id}
                src={props.gallery.getPhotoUrl(props.photo)}
                alt={props.photo.description}
                className={`w-32 h-32 object-cover m-1 rounded-md ${shadowClass}`}
            />
        </div>
    );
}

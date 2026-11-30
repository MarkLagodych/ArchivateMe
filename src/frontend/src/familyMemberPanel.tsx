// Author: Mark Lagodych, xlagodm00

import { Suspense, use, useMemo, useState } from "react";

import { DragDropProvider } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";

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

    const currentFolder = gallery.folders[0];

    return (
        <div className="flex flex-wrap content-start overflow-y-scroll">
            {currentFolder.photos.map((photo) => (
                <img
                    key={photo.name}
                    src={gallery.getPhotoUrl(photo)}
                    alt={photo.description}
                    className="w-32 h-32 object-cover m-1 rounded-md"
                />
            ))}
        </div>
    );
}

/** @param speed Turns per second. */
export function Spinner({ color = "#3b82f6", speed = 1 }) {
    return (
        <div
            className="h-6 w-6 animate-spin rounded-full border-2 border-t-transparent"
            style={{
                borderColor: `${color} ${color} ${color} transparent`,
                animationDuration: `${1 / speed}s`,
            }}
        />
    );
}

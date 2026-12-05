// Author: Mark Lagodych, xlagodm00

import { Suspense, useMemo, useState } from "react";

import { ErrorBoundary } from "react-error-boundary";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark } from "@fortawesome/free-solid-svg-icons";

import { Spinner } from "./utils.tsx";

import { GalleryView } from "./familyMemberPanel/gallery.tsx";

import { Person } from "./model/familyTree.ts";
import { Gallery } from "./model/photoGallery.ts";

export function FamilyMemberPanel(
    props: {
        person: Person;
        onClose: () => void;
        onSaveFamilyTree: () => Promise<void>;
        onTriggerSave: (
            saveObjectId: string,
            onSave: () => Promise<void>,
        ) => Promise<void>;
    },
) {
    const [description, setDescription] = useState(props.person.description);

    function onSetDescription(value: string) {
        props.person.description = value;
        setDescription(value);
        void props.onSaveFamilyTree();
    }

    const galleryPromise = useMemo(() => Gallery.load(props.person.id), [props.person]);

    return (
        <div className="w-full h-full flex flex-col p-2 bg-neutral-400/30 backdrop-blur-sm">
            <span className="w-full flex flex-row justify-between items-center">
                <button
                    type="button"
                    className="m-1 p-1 w-8 h-8 rounded-full bg-white hover:bg-gray-300 active:bg-gray-400"
                    onClick={props.onClose}
                >
                    <FontAwesomeIcon icon={faXmark} />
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

            <div className="flex-auto flex min-h-0">
                <ErrorBoundary
                    fallbackRender={({ error }) => (
                        <div className="text-red-500">
                            Failed to load gallery:{" "}
                            {error instanceof Error ? error.message : "Unknown error"}
                        </div>
                    )}
                >
                    <Suspense
                        fallback={
                            <div className="m-auto">
                                <Spinner />
                            </div>
                        }
                    >
                        <GalleryView
                            galleryPromise={galleryPromise}
                            saveObjectId={`gallery_${props.person.id}`}
                            onTriggerSave={props.onTriggerSave}
                        />
                    </Suspense>
                </ErrorBoundary>
            </div>
        </div>
    );
}

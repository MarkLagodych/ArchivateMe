// Author: Mark Lagodych, xlagodm00

import { useState } from "react";
import { createPortal } from "react-dom";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark } from "@fortawesome/free-solid-svg-icons";

import { Gallery, Photo } from "../model/photoGallery.ts";

export function PhotoViewer(
    props: {
        gallery: Gallery;
        photo: Photo;
        onSave: () => Promise<void>;
        onClose: () => void;
    },
) {
    const [description, setDescription] = useState(props.photo.description);

    const onSetDescription = (value: string) => {
        props.photo.description = value;
        setDescription(value);
        void props.onSave();
    };

    return createPortal(
        <div className="fixed top-0 left-0 w-dvw h-dvh z-50 flex flex-col items-center justify-center bg-black/50">
            <button
                type="button"
                className="fixed top-0 right-0 p-4 bg-black/60 hover:bg-black/75 active:bg-black/90 text-white"
                onClick={props.onClose}
            >
                <FontAwesomeIcon icon={faXmark} size="xl" />
            </button>
            <img
                src={props.gallery.getPhotoUrl(props.photo)}
                alt={props.photo.description}
                className="max-h-[80vh] max-w-full object-contain mb-4"
            />
            <textarea
                className="mx-6 self-stretch p-2 resize-y min-h-10 rounded-md text-center bg-gray-100"
                value={description}
                placeholder="Photo description..."
                onChange={(e) => onSetDescription(e.target.value)}
                aria-multiline
            />
        </div>,
        document.body,
    );
}

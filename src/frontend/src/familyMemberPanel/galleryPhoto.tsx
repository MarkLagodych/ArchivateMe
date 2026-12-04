// Author: Mark Lagodych, xlagodm00

import { useRef, useState } from "react";

import { useDragOperation } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";

import { faEllipsisVertical, faTrashCan } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import { ContextMenu } from "radix-ui";

import { Gallery, Photo } from "../model/photoGallery.ts";
import { openContextMenu, Spinner } from "../utils.tsx";

export function LoadingPhoto() {
    return (
        <div className="w-32 h-32 flex items-center justify-center bg-gray-200 rounded-md m-1">
            <Spinner />
        </div>
    );
}

export function GalleryPhoto(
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

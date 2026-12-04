// Author: Mark Lagodych, xlagodm00

import { useRef, useState } from "react";

import { useDragOperation, useDroppable } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faEllipsisVertical,
    faFolder,
    faPen,
    faPlus,
    faTrashCan,
} from "@fortawesome/free-solid-svg-icons";

import { ContextMenu } from "radix-ui";

import { openContextMenu } from "../utils.tsx";

import { Folder } from "../model/photoGallery.ts";

export function AddGalleryFolderButton(props: { onClick: () => void }) {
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

export function GalleryFolder(props: {
    folder: Folder;
    index: number;
    isSelected: boolean;
    onSelect: () => void;
    onRename: () => Promise<void>;
    onDelete: () => Promise<void>;
}) {
    const [element, setElement] = useState<HTMLElement | null>(null);

    const { isDragging, isDropping } = useSortable({
        id: "folder_sortable_" + props.folder.id,
        index: props.index,
        element,
        type: "folder",
        accept: ["folder"],
    });

    const { isDropTarget } = useDroppable({
        id: "folder_droppable_" + props.folder.id,
        element,
        type: "folder",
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

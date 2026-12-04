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

import { ContextMenuContent, ContextMenuItem, openContextMenu } from "../utils.tsx";

import { Folder } from "../model/photoGallery.ts";

export function makeDndFolderId(folder: Folder, idClass: "sortable" | "droppable"): string {
    return `folder_${idClass}:${folder.id}`;
}

export function getFolderIdFromDndId(dndId: string): number {
    return parseInt(dndId.split(":")[1]);
}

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
        id: makeDndFolderId(props.folder, "sortable"),
        index: props.index,
        element,
        type: "folder",
        group: "folders",
        accept: ["folder"],
    });

    const { isDropTarget } = useDroppable({
        id: makeDndFolderId(props.folder, "droppable"),
        element,
        type: "folder",
        accept: ["photo"],
    });
    const drag = useDragOperation();

    const menuTriggerRef = useRef<HTMLElement | null>(null);

    const shadowClass = isDragging ? "shadow-2xl shadow-slate-900" : "";
    const isPhotoBeingDragged = drag.source?.type === "photo";

    const backgroundClass = props.isSelected
        ? "bg-blue-100"
        : "bg-white hover:bg-gray-100 active:bg-gray-200";

    const outlineClass = isDropTarget
        ? "outline-4 outline-blue-500"
        : isPhotoBeingDragged
        ? "outline-2 outline-blue-300 outline-dashed"
        : props.isSelected
        ? "outline-2 outline-blue-500"
        : "";

    return (
        <ContextMenu.Root>
            <ContextMenu.Trigger ref={menuTriggerRef} asChild>
                <div
                    ref={setElement}
                    onClick={props.onSelect}
                    className={`relative w-20 h-20 min-w-20 min-h-20 m-1 flex flex-col items-center justify-center rounded-md cursor-pointer border border-gray-300 ${backgroundClass} ${outlineClass} ${shadowClass}`}
                >
                    <FontAwesomeIcon icon={faFolder} size="2x" />
                    <span className="w-full min-w-0 text-center text-sm/3 break-words line-clamp-3">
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
                <ContextMenuContent>
                    <ContextMenuItem onSelect={props.onRename}>
                        <FontAwesomeIcon icon={faPen} />
                        Rename
                    </ContextMenuItem>
                    <ContextMenuItem onSelect={props.onDelete} className="text-red-500">
                        <FontAwesomeIcon icon={faTrashCan} />
                        Delete
                    </ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu.Portal>
        </ContextMenu.Root>
    );
}

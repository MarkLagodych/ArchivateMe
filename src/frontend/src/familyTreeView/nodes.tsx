// Author: Frederik Karl Heck, xheckfr00

import { ComponentPropsWithRef, useState } from "react";

import { BaseEdge, EdgeProps, Handle, NodeProps, Position } from "@xyflow/react";

import { getFamilyEdgePath } from "./layout.ts";

import { FamilyEdge, PersonNode, PersonNodeData } from "./types.ts";

function HandleButton({ className, ...props }: ComponentPropsWithRef<"button">) {
    className ??= "";

    return (
        <button
            {...props}
            type="button"
            className={`nodrag absolute flex h-6 w-6 items-center justify-center rounded-full border bg-white text-xs shadow ${className}`}
        />
    );
}

function PersonNodeActions({ id, data }: { id: string; data: PersonNodeData }) {
    const [relationshipSide, setRelationshipSide] = useState<"left" | "right" | null>(null);

    const toggleRelationshipSide = (side: "left" | "right") => {
        setRelationshipSide((currentSide) => currentSide === side ? null : side);
    };

    const addPartner = () => {
        if (!relationshipSide) return;

        data.onAdd?.(id, relationshipSide);
        setRelationshipSide(null);
    };

    const menuPosition = relationshipSide === "left" ? "right-4 -translate-x-full" : "left-4";
    const childTitle = data.partnerName ? `Add child with ${data.partnerName}` : "Add child";

    return (
        <>
            <HandleButton
                className="left-1/2 -top-3 -translate-x-1/2"
                title="Add parent above"
                onClick={() => data.onAdd?.(id, "above")}
            >
                ▲
            </HandleButton>
            <HandleButton
                className="-left-3 top-1/2 -translate-y-1/2"
                disabled={Boolean(data.partnerName)}
                title="Add partner on the left"
                onClick={() => toggleRelationshipSide("left")}
            >
                ◀
            </HandleButton>
            <HandleButton
                className="-right-3 top-1/2 -translate-y-1/2"
                disabled={Boolean(data.partnerName)}
                title="Add partner on the right"
                onClick={() => toggleRelationshipSide("right")}
            >
                ▶
            </HandleButton>
            {relationshipSide && (
                <button
                    type="button"
                    className={`nodrag absolute top-1/2 z-10 rounded border bg-white p-2 text-sm shadow ${menuPosition}`}
                    onClick={addPartner}
                >
                    Add partner
                </button>
            )}
            <HandleButton
                className="bottom-[-12px] left-1/2 -translate-x-1/2"
                title={childTitle}
                onClick={() => data.onAdd?.(id, "below")}
            >
                ▼
            </HandleButton>
            <HandleButton
                className="-right-2 -top-2 border-red-200 bg-red-50 text-red-600"
                title="Remove person"
                onClick={() => data.onRemove?.(id)}
            >
                ✕
            </HandleButton>
        </>
    );
}

function PersonNodeHandles() {
    return (
        <>
            <Handle type="target" position={Position.Top} id="top-target" className="opacity-0" />
            <Handle type="source" position={Position.Top} id="top-source" className="opacity-0" />
            <Handle
                type="target"
                position={Position.Bottom}
                id="bottom-target"
                className="opacity-0"
            />
            <Handle
                type="source"
                position={Position.Bottom}
                id="bottom-source"
                className="opacity-0"
            />
            <Handle
                type="target"
                position={Position.Left}
                id="left-target"
                className="opacity-0"
            />
            <Handle
                type="source"
                position={Position.Left}
                id="left-source"
                className="opacity-0"
            />
            <Handle
                type="target"
                position={Position.Right}
                id="right-target"
                className="opacity-0"
            />
            <Handle
                type="source"
                position={Position.Right}
                id="right-source"
                className="opacity-0"
            />
        </>
    );
}

export function PersonNodeComponent({ id, data, selected }: NodeProps<PersonNode>) {
    const borderStyle = selected
        ? "border-2 border-sky-600 shadow-md"
        : "border border-slate-300 shadow-sm";

    return (
        <div
            className={`relative flex h-14 w-[188px] items-center justify-center rounded-xl bg-white px-4 ${borderStyle}`}
        >
            {selected && <PersonNodeActions id={id} data={data} />}
            <input
                className="nodrag w-full min-w-0 border-0 bg-transparent text-center text-sm font-semibold outline-none"
                aria-label="Person name"
                value={data.label}
                onChange={(event) => data.onRename?.(id, event.target.value)}
            />
            <PersonNodeHandles />
        </div>
    );
}

export function UnionNodeComponent() {
    return (
        <div className="relative h-[10px] w-[10px] rounded-full border-2 border-white bg-sky-600 shadow">
            <Handle type="target" position={Position.Left} id="left" className="opacity-0" />
            <Handle type="target" position={Position.Right} id="right" className="opacity-0" />
            <Handle type="source" position={Position.Bottom} id="bottom" className="opacity-0" />
            <Handle type="target" position={Position.Top} id="top" className="opacity-0" />
        </div>
    );
}

export function FamilyEdgeComponent(props: EdgeProps<FamilyEdge>) {
    const path = getFamilyEdgePath(
        props.sourceX,
        props.sourceY,
        props.targetX,
        props.targetY,
        props.data,
    );

    return (
        <BaseEdge
            id={props.id}
            path={path}
            markerEnd={props.markerEnd}
            style={props.style}
        />
    );
}

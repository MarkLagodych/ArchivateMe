// Author: Frederik Karl Heck, xheckfr00

import { ComponentPropsWithRef } from "react";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faArrowDown,
    faArrowUp,
    faCircleInfo,
    faTrash,
    faUserPlus,
} from "@fortawesome/free-solid-svg-icons";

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
    const childTitle = data.partnerName ? `Add child with ${data.partnerName}` : "Add child";

    return (
        <>
            <HandleButton
                className="left-1/2 -top-12 -translate-x-1/2"
                title="Add parent above"
                onClick={() => data.onAdd?.(id, "above")}
            >
                <FontAwesomeIcon icon={faArrowUp} />
            </HandleButton>
            <HandleButton
                className="bottom-[-48px] left-1/2 -translate-x-1/2"
                title={childTitle}
                onClick={() => data.onAdd?.(id, "below")}
            >
                <FontAwesomeIcon icon={faArrowDown} />
            </HandleButton>
            <div className="nodrag absolute -right-14 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-2">
                <button
                    type="button"
                    className="flex h-8 w-8 items-center justify-center rounded-full border bg-white text-sm shadow disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={Boolean(data.partnerName)}
                    title="Add partner"
                    aria-label="Add partner"
                    onClick={() => data.onAdd?.(id, "right")}
                >
                    <FontAwesomeIcon icon={faUserPlus} />
                </button>
                <button
                    type="button"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-red-200 bg-red-50 text-sm text-red-600 shadow hover:bg-red-100"
                    title="Remove person"
                    aria-label="Remove person"
                    onClick={() => {
                        const name = data.label.trim() || "this person";
                        if (
                            window.confirm(
                                `Remove ${name} from the family tree? This cannot be undone.`,
                            )
                        ) {
                            data.onRemove?.(id);
                        }
                    }}
                >
                    <FontAwesomeIcon icon={faTrash} />
                </button>
            </div>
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
    const lifetime = [data.birthLabel, data.deathLabel]
        .filter(Boolean)
        .join(" – ");

    return (
        <div
            className={`relative h-[220px] w-[188px] rounded-[24px] bg-white p-3 ${borderStyle}`}
        >
            <button
                type="button"
                className="nodrag absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full border bg-white text-sm shadow"
                title="Show details"
                aria-label="Show details"
                onClick={() => data.onShowDetail?.(id)}
            >
                <FontAwesomeIcon icon={faCircleInfo} />
            </button>
            {selected && <PersonNodeActions id={id} data={data} />}
            <div className="relative mx-auto flex h-[130px] w-[158px] items-end justify-center overflow-hidden rounded-[18px] border-2 border-slate-700 bg-slate-100">
                <svg
                    aria-label="Person portrait placeholder"
                    viewBox="0 0 158 130"
                    className="absolute inset-0 h-full w-full"
                >
                    <circle
                        cx="79"
                        cy="48"
                        r="27"
                        fill="#e5e7eb"
                        stroke="#334155"
                        strokeWidth="5"
                    />
                    <path
                        d="M31 130c4-43 20-57 48-57s44 14 48 57"
                        fill="#e5e7eb"
                        stroke="#334155"
                        strokeWidth="5"
                    />
                </svg>
                <img
                    key={data.profilePictureUrl}
                    src={data.profilePictureUrl}
                    alt={`${data.label || "Person"} portrait`}
                    className="relative h-full w-full object-cover"
                    onError={(event) => {
                        event.currentTarget.style.display = "none";
                    }}
                />
            </div>
            <input
                className="nodrag mt-2 w-full border-0 bg-transparent text-center text-lg font-bold text-slate-900 outline-none"
                aria-label="Person name"
                value={data.label}
                onChange={(event) => data.onRename?.(id, event.target.value)}
            />
            {lifetime && (
                <div className="mt-1 text-center text-sm font-semibold text-slate-600">
                    {lifetime}
                </div>
            )}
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

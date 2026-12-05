// Author: Frederik Karl Heck, xheckfr00

import { ComponentPropsWithRef, useEffect, useRef, useState } from "react";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faArrowDown,
    faArrowUp,
    faCalendarDays,
    faCamera,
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
    const hasMaximumParents = data.parentCount >= 2;

    return (
        <>
            <HandleButton
                className="left-1/2 -top-8 -translate-x-1/2 disabled:cursor-not-allowed disabled:border-slate-900 disabled:bg-slate-800 disabled:text-white disabled:opacity-90"
                disabled={hasMaximumParents}
                title={hasMaximumParents ? "Maximum of two parents reached" : "Add parent above"}
                aria-label={hasMaximumParents
                    ? "Maximum of two parents reached"
                    : "Add parent above"}
                onClick={() => data.onAdd?.(id, "above")}
            >
                <FontAwesomeIcon icon={faArrowUp} />
            </HandleButton>
            <HandleButton
                className="bottom-[-32px] left-1/2 -translate-x-1/2"
                title={childTitle}
                onClick={() => data.onAdd?.(id, "below")}
            >
                <FontAwesomeIcon icon={faArrowDown} />
            </HandleButton>
            <div className="nodrag absolute -right-10 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-2">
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
    const [editingDates, setEditingDates] = useState(false);
    const [birthDate, setBirthDate] = useState(data.birthDateValue);
    const [deathDate, setDeathDate] = useState(data.deathDateValue);
    const [dateError, setDateError] = useState<string | null>(null);
    const [profileError, setProfileError] = useState<string | null>(null);
    const [profilePictureUrl, setProfilePictureUrl] = useState(data.profilePictureUrl);
    const profileInputRef = useRef<HTMLInputElement>(null);
    const dateEditorRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setBirthDate(data.birthDateValue);
        setDeathDate(data.deathDateValue);
    }, [data.birthDateValue, data.deathDateValue]);

    useEffect(() => {
        if (!profilePictureUrl.startsWith("blob:")) return;
        return () => URL.revokeObjectURL(profilePictureUrl);
    }, [profilePictureUrl]);

    useEffect(() => {
        if (!editingDates) return;

        const closeOnOutsideClick = (event: PointerEvent) => {
            if (
                event.target instanceof Node &&
                !dateEditorRef.current?.contains(event.target)
            ) {
                setEditingDates(false);
            }
        };

        document.addEventListener("pointerdown", closeOnOutsideClick);
        return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
    }, [editingDates]);

    const borderStyle = selected
        ? "border border-slate-300 outline outline-2 outline-sky-600 shadow-md"
        : "border border-slate-300 shadow-sm";
    const lifetime = [birthDate.slice(0, 4), deathDate.slice(0, 4)]
        .filter(Boolean)
        .join(" – ");

    const setDate = (field: "birthDate" | "deathDate", value: string) => {
        const nextBirthDate = field === "birthDate" ? value : birthDate;
        const nextDeathDate = field === "deathDate" ? value : deathDate;
        const datesAreValid = !(
            nextBirthDate && nextDeathDate && nextBirthDate > nextDeathDate
        );
        if (!datesAreValid || !data.onSetDate?.(id, field, value)) {
            setDateError("Birth date cannot be later than death date.");
            return;
        }

        setDateError(null);
        if (field === "birthDate") setBirthDate(value);
        else setDeathDate(value);
    };

    const uploadProfile = async (picture: File | undefined) => {
        if (!picture) return;

        setProfileError(null);
        try {
            await data.onUploadProfile?.(id, picture);
            setProfilePictureUrl(URL.createObjectURL(picture));
        } catch (error) {
            setProfileError(error instanceof Error ? error.message : "Upload failed");
        }
    };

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
                    key={profilePictureUrl}
                    src={profilePictureUrl}
                    alt={`${data.label || "Person"} portrait`}
                    className="relative h-full w-full object-cover"
                    onError={(event) => {
                        event.currentTarget.style.display = "none";
                    }}
                />
                <input
                    ref={profileInputRef}
                    className="hidden"
                    type="file"
                    accept="image/*"
                    aria-label="Upload profile photo"
                    onChange={(event) => {
                        void uploadProfile(event.target.files?.[0]);
                        event.currentTarget.value = "";
                    }}
                />
                <button
                    type="button"
                    className="nodrag absolute bottom-2 left-2 flex h-8 w-8 items-center justify-center rounded-full border bg-white/95 text-sm shadow"
                    title="Upload profile photo"
                    aria-label="Upload profile photo"
                    onClick={() => profileInputRef.current?.click()}
                >
                    <FontAwesomeIcon icon={faCamera} />
                </button>
                {profileError && (
                    <span className="absolute bottom-2 left-12 right-2 rounded bg-red-50 px-1 text-xs text-red-700">
                        {profileError}
                    </span>
                )}
            </div>
            <input
                className="nodrag mt-2 w-full border-0 bg-transparent text-center text-lg font-bold text-slate-900 outline-none"
                aria-label="Person name"
                value={data.label}
                onChange={(event) => data.onRename?.(id, event.target.value)}
            />
            <div ref={dateEditorRef} className="relative mt-1">
                <button
                    type="button"
                    className="nodrag flex w-full items-center justify-center gap-1 text-center text-sm font-semibold text-slate-600"
                    title="Edit life dates"
                    aria-expanded={editingDates}
                    onClick={() => setEditingDates((current) => !current)}
                >
                    <span>{lifetime || "Add life dates"}</span>
                    <FontAwesomeIcon icon={faCalendarDays} />
                </button>
                {editingDates && (
                    <div className="nodrag nowheel absolute left-1/2 top-full z-30 mt-2 w-56 -translate-x-1/2 rounded border border-slate-200 bg-white p-3 text-left shadow-lg">
                        <label className="mb-2 flex flex-col gap-1 text-xs text-slate-700">
                            <span>Born</span>
                            <input
                                className="w-full rounded border bg-white px-2 py-1 text-sm"
                                type="date"
                                value={birthDate}
                                max={deathDate || undefined}
                                onChange={(event) => setDate("birthDate", event.target.value)}
                            />
                        </label>
                        <label className="flex flex-col gap-1 text-xs text-slate-700">
                            <span>Died</span>
                            <input
                                className="w-full rounded border bg-white px-2 py-1 text-sm"
                                type="date"
                                value={deathDate}
                                min={birthDate || undefined}
                                onChange={(event) => setDate("deathDate", event.target.value)}
                            />
                        </label>
                        {dateError && <p className="mt-2 text-xs text-red-700">{dateError}</p>}
                    </div>
                )}
            </div>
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

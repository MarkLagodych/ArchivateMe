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
    props: { person: Person; onClose: () => void; onPersonUpdated: () => void },
) {
    const [description, setDescription] = useState(props.person.description);
    const [birthDate, setBirthDate] = useState(formatDateInput(props.person.birthDate));
    const [deathDate, setDeathDate] = useState(formatDateInput(props.person.deathDate));
    const [profilePictureUrl, setProfilePictureUrl] = useState(
        props.person.getProfilePictureUrl(),
    );
    const [profileError, setProfileError] = useState<string | null>(null);
    const [dateError, setDateError] = useState<string | null>(null);

    const onSetDescription = (value: string) => {
        props.person.description = value;
        setDescription(value);
    };

    const onSetDate = (field: "birthDate" | "deathDate", value: string) => {
        const nextBirthDate = field === "birthDate" ? value : birthDate;
        const nextDeathDate = field === "deathDate" ? value : deathDate;
        if (nextBirthDate && nextDeathDate && nextBirthDate > nextDeathDate) {
            setDateError("Birth date cannot be later than death date.");
            return;
        }

        setDateError(null);
        const date = value ? new Date(`${value}T00:00:00.000Z`) : null;
        props.person[field] = date;

        if (field === "birthDate") setBirthDate(value);
        else setDeathDate(value);
        props.onPersonUpdated();
    };

    const onUploadProfile = async (file: File | undefined) => {
        if (!file) return;

        setProfileError(null);
        try {
            await props.person.saveProfile(file);
            setProfilePictureUrl(
                `${props.person.getProfilePictureUrl()}&v=${props.person.profilePictureVersion}`,
            );
            props.onPersonUpdated();
        } catch (error) {
            setProfileError(error instanceof Error ? error.message : "Upload failed");
        }
    };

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

            <div className="my-2 flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1 text-sm">
                    <span>Born</span>
                    <input
                        className="rounded border bg-white px-2 py-1"
                        type="date"
                        value={birthDate}
                        max={deathDate || undefined}
                        onChange={(event) => onSetDate("birthDate", event.target.value)}
                    />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                    <span>Died</span>
                    <input
                        className="rounded border bg-white px-2 py-1"
                        type="date"
                        value={deathDate}
                        min={birthDate || undefined}
                        onChange={(event) => onSetDate("deathDate", event.target.value)}
                    />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                    <span>Profile photo</span>
                    <input
                        className="max-w-full text-sm"
                        type="file"
                        accept="image/*"
                        onChange={(event) => void onUploadProfile(event.target.files?.[0])}
                    />
                </label>
            </div>
            {dateError && <p className="text-sm text-red-700">{dateError}</p>}
            {profileError && <p className="text-sm text-red-700">{profileError}</p>}
            <img
                key={profilePictureUrl}
                className="mb-2 h-32 w-32 rounded-lg bg-white object-cover"
                src={profilePictureUrl}
                alt={`${props.person.name || "Person"} profile`}
                onError={(event) => {
                    event.currentTarget.style.display = "none";
                }}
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
                        <GalleryView galleryPromise={galleryPromise} />
                    </Suspense>
                </ErrorBoundary>
            </div>
        </div>
    );
}

function formatDateInput(date: Date | null): string {
    return date?.toISOString().slice(0, 10) ?? "";
}

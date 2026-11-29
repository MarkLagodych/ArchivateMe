// Mark Lagodych, xlagodm00

import { Person } from "./model/familyTree.ts";

import { type ChangeEvent, useEffect, useState } from "react";
import { loadPhoto, savePhoto } from "./model/photoAlbum.ts";

const MAX_PROFILE_PHOTO_SIZE = 10 * 1024 * 1024;
const IMAGE_EXTENSIONS: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
};

export function FamilyMemberPanel(props: {
    person: Person;
    onClose: () => void;
    onDescriptionChange: (description: string) => void;
    onProfilePhotoChange: (filename: string | null) => void;
}) {
    const [photoUrl, setPhotoUrl] = useState<string | null>(null);
    const [photoError, setPhotoError] = useState<string | null>(null);
    const [isSavingPhoto, setIsSavingPhoto] = useState(false);

    useEffect(() => {
        let disposed = false;
        let objectUrl: string | null = null;

        if (props.person.profilePhoto) {
            loadPhoto(props.person.id, "profile", props.person.profilePhoto)
                .then((photo) => {
                    if (!photo) throw new Error("The saved profile picture could not be loaded.");
                    if (disposed) return;
                    objectUrl = URL.createObjectURL(photo);
                    setPhotoUrl(objectUrl);
                })
                .catch((error: unknown) => {
                    if (!disposed) {
                        setPhotoError(
                            error instanceof Error ? error.message : "Could not load the picture.",
                        );
                    }
                });
        }

        return () => {
            disposed = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [props.person.id, props.person.profilePhoto]);

    const onChoosePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (!file) return;

        if (!IMAGE_EXTENSIONS[file.type] || file.size > MAX_PROFILE_PHOTO_SIZE) {
            setPhotoError("Choose a JPG, PNG, WebP, or GIF image under 10 MB.");
            return;
        }

        setPhotoError(null);
        setIsSavingPhoto(true);
        try {
            const filename = `${crypto.randomUUID()}.${IMAGE_EXTENSIONS[file.type]}`;
            await savePhoto(props.person.id, "profile", filename, file);
            props.onProfilePhotoChange(filename);
        } catch (error) {
            setPhotoError(error instanceof Error ? error.message : "Could not save the picture.");
        } finally {
            setIsSavingPhoto(false);
        }
    };

    const onRemovePhoto = () => {
        setPhotoUrl(null);
        setPhotoError(null);
        props.onProfilePhotoChange(null);
    };

    const initials = props.person.name.trim().split(/\s+/).slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";

    return (
        <div className="flex h-full w-full flex-col gap-5 overflow-y-auto bg-slate-50 p-5 shadow-xl">
            <div className="flex items-center justify-between gap-3">
                <button
                    type="button"
                    className="rounded-full bg-white px-3 py-2 text-sm shadow-sm hover:bg-slate-100"
                    onClick={props.onClose}
                    aria-label="Close profile"
                >
                    Close
                </button>

                <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Family profile
                </span>
            </div>

            <div className="flex flex-col items-center gap-3 text-center">
                <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-sky-100 text-3xl font-semibold text-sky-800 ring-4 ring-white shadow">
                    {photoUrl
                        ? (
                            <img
                                src={photoUrl}
                                alt={`${props.person.name} profile`}
                                className="h-full w-full object-cover"
                            />
                        )
                        : <span aria-hidden="true">{initials}</span>}
                </div>
                <div>
                    <h2 className="text-2xl font-bold text-slate-900">
                        {props.person.name || "Unnamed person"}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">Profile picture</p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                    <label className="cursor-pointer rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800">
                        {isSavingPhoto ? "Uploading…" : photoUrl ? "Change picture" : "Add picture"}
                        <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            className="sr-only"
                            disabled={isSavingPhoto}
                            onChange={onChoosePhoto}
                            aria-label="Choose a profile picture"
                        />
                    </label>
                    {props.person.profilePhoto && (
                        <button
                            type="button"
                            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                            onClick={onRemovePhoto}
                        >
                            Remove
                        </button>
                    )}
                </div>
                <p className="max-w-xs text-xs text-slate-500">
                    JPG, PNG, WebP, or GIF · up to 10 MB
                </p>
                {photoError && <p role="alert" className="text-sm text-red-700">{photoError}</p>}
            </div>

            <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
                About
                <textarea
                    className="min-h-36 rounded-lg border border-slate-300 bg-white p-3 text-sm font-normal outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
                    value={props.person.description}
                    placeholder="Add a few details about this person…"
                    onChange={(event) => {
                        props.onDescriptionChange(event.target.value);
                    }}
                />
            </label>
        </div>
    );
}

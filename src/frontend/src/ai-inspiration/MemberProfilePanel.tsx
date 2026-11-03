import { useState } from "react";
import type { ChangeEvent } from "react";

export type MemberPhoto = {
    id: string;
    src: string;
    liked: boolean;
};

export type MemberAlbum = {
    id: string;
    title: string;
    photos: MemberPhoto[];
    linkedPersonIds: string[];
};

export type ProfilePerson = {
    id: string;
    label: string;
    profilePicture?: string;
    description?: string;
    albums?: MemberAlbum[];
};

export type ProfileRelationGroup = {
    label: string;
    people: Array<{ id: string; label: string }>;
};

type MemberProfilePanelProps = {
    member: ProfilePerson;
    people: Array<{ id: string; label: string }>;
    relations: ProfileRelationGroup[];
    onClose: () => void;
    onOpenPerson: (personId: string) => void;
    onUpdate: (memberId: string, updates: Partial<ProfilePerson>) => void;
};

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB placeholder for now, can be adjusted later if needed

const readImage = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
        if (!file.type.startsWith("image/")) {
            reject(new Error(`${file.name} is not an image.`));
            return;
        }
        if (file.size > MAX_IMAGE_SIZE) {
            reject(new Error(`${file.name} is too Large.`));
            return;
        }

        const reader = new FileReader();
        reader.onload = () =>
            typeof reader.result === "string"
                ? resolve(reader.result)
                : reject(new Error(`Could not read ${file.name}.`));
        reader.onerror = () => reject(reader.error ?? new Error(`Could not read ${file.name}.`));
        reader.readAsDataURL(file);
    });

const createId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function MemberProfilePanel({
    member,
    people,
    relations,
    onClose,
    onOpenPerson,
    onUpdate,
}: MemberProfilePanelProps) {
    const [albumTitle, setAlbumTitle] = useState("");
    const [error, setError] = useState("");
    const albums = member.albums ?? [];

    const updateAlbums = (nextAlbums: MemberAlbum[]) => onUpdate(member.id, { albums: nextAlbums });

    const handleProfilePicture = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (!file) return;

        try {
            const profilePicture = await readImage(file);
            onUpdate(member.id, { profilePicture });
            setError("");
        } catch (uploadError) {
            setError(
                uploadError instanceof Error
                    ? uploadError.message
                    : "Could not upload this picture.",
            );
        }
    };

    const createAlbum = () => {
        const title = albumTitle.trim();
        if (!title) return;
        updateAlbums([
            ...albums,
            { id: createId(), title, photos: [], linkedPersonIds: [] },
        ]);
        setAlbumTitle("");
        setError("");
    };

    const handleAlbumPhotos = async (
        albumId: string,
        event: ChangeEvent<HTMLInputElement>,
    ) => {
        const files = Array.from(event.currentTarget.files ?? []);
        event.currentTarget.value = "";
        if (!files.length) return;

        try {
            const sources = await Promise.all(files.map(readImage));
            updateAlbums(
                albums.map((album) =>
                    album.id === albumId
                        ? {
                            ...album,
                            photos: [
                                ...album.photos,
                                ...sources.map((src) => ({
                                    id: createId(),
                                    src,
                                    liked: false,
                                })),
                            ],
                        }
                        : album
                ),
            );
            setError("");
        } catch (uploadError) {
            setError(
                uploadError instanceof Error
                    ? uploadError.message
                    : "Could not upload these photos.",
            );
        }
    };

    const toggleLike = (albumId: string, photoId: string) => {
        updateAlbums(
            albums.map((album) =>
                album.id === albumId
                    ? {
                        ...album,
                        photos: album.photos.map((photo) =>
                            photo.id === photoId ? { ...photo, liked: !photo.liked } : photo
                        ),
                    }
                    : album
            ),
        );
    };

    const togglePerson = (albumId: string, personId: string) => {
        updateAlbums(
            albums.map((album) =>
                album.id === albumId
                    ? {
                        ...album,
                        linkedPersonIds: album.linkedPersonIds.includes(personId)
                            ? album.linkedPersonIds.filter((id) => id !== personId)
                            : [...album.linkedPersonIds, personId],
                    }
                    : album
            ),
        );
    };

    return (
        <aside
            className="absolute right-0 top-0 z-30 flex h-full w-[min(420px,100vw)] flex-col overflow-y-auto border-l border-slate-200 bg-white font-sans text-slate-800 shadow-[-8px_0_28px_rgba(26,32,44,0.14)] max-[480px]:w-screen"
            aria-label={`${member.label}'s profile`}
        >
            <header className="sticky top-0 z-[1] flex items-center justify-between border-b border-slate-100 bg-white px-6 py-[22px] pb-[18px]">
                <div>
                    <p className="m-0 text-xs font-bold uppercase tracking-wider text-slate-500">
                        Family member
                    </p>
                    <h2 className="mb-0 mt-[3px] text-[21px] font-semibold">
                        {member.label || "Unnamed member"}
                    </h2>
                </div>
                <button
                    className="h-[34px] w-[34px] cursor-pointer rounded-full border-0 bg-slate-100 text-2xl leading-none text-slate-600"
                    type="button"
                    aria-label="Close profile"
                    onClick={onClose}
                >
                    ×
                </button>
            </header>

            <section className="flex flex-col items-center gap-[9px] border-b border-slate-100 px-6 py-5">
                {member.profilePicture
                    ? (
                        <img
                            className="h-24 w-24 rounded-full border-[3px] border-sky-50 object-cover"
                            src={member.profilePicture}
                            alt={`${member.label}'s profile`}
                        />
                    )
                    : (
                        <div className="grid h-24 w-24 place-items-center rounded-full border-[3px] border-sky-50 bg-sky-50 text-[34px] font-bold text-sky-800">
                            {member.label?.trim().charAt(0).toUpperCase() || "?"}
                        </div>
                    )}
                <label className="inline-flex cursor-pointer items-center justify-center rounded-[7px] border border-sky-200 bg-sky-50 px-3 py-2 text-[13px] font-semibold text-sky-800 hover:bg-sky-200">
                    Change picture
                    <input
                        className="hidden"
                        type="file"
                        accept="image/*"
                        onChange={handleProfilePicture}
                    />
                </label>
            </section>

            <section className="border-b border-slate-100 px-6 py-5">
                <label
                    className="mb-2 block text-base font-bold"
                    htmlFor="member-profile-description"
                >
                    Description
                </label>
                <textarea
                    id="member-profile-description"
                    className="block max-h-[150px] min-h-[90px] w-full resize-y overflow-y-auto rounded-[7px] border border-slate-300 px-[11px] py-2.5 text-[13px] leading-6 text-slate-800 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-200/50"
                    value={member.description ?? ""}
                    onChange={(event) => onUpdate(member.id, { description: event.target.value })}
                    placeholder="Add details about this family member..."
                    maxLength={5000}
                />
            </section>

            {error && (
                <p
                    className="mx-6 mt-3 rounded-md bg-red-50 px-[11px] py-[9px] text-[13px] text-red-700"
                    role="alert"
                >
                    {error}
                </p>
            )}

            <section className="border-b border-slate-100 px-6 py-5">
                <h3 className="mb-3.5 text-base font-bold">Relationships</h3>
                <div className="grid gap-[13px]">
                    {relations.map((group) => (
                        <div key={group.label}>
                            <span className="mb-1.5 block text-xs font-bold text-slate-500">
                                {group.label}
                            </span>
                            {group.people.length
                                ? (
                                    <div className="flex flex-wrap gap-1.5">
                                        {group.people.map((person) => (
                                            <button
                                                key={person.id}
                                                type="button"
                                                className="cursor-pointer rounded-[14px] border-0 bg-slate-100 px-[9px] py-[5px] text-[13px] text-slate-800 hover:bg-slate-200"
                                                onClick={() => onOpenPerson(person.id)}
                                            >
                                                {person.label || "Unnamed member"}
                                            </button>
                                        ))}
                                    </div>
                                )
                                : <span className="text-xs text-slate-500">None listed</span>}
                        </div>
                    ))}
                </div>
            </section>

            <section className="border-b border-slate-100 px-6 py-5">
                <h3 className="mb-3.5 text-base font-bold">Photo albums</h3>
                <form
                    className="flex gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        createAlbum();
                    }}
                >
                    <input
                        className="min-w-0 flex-1 rounded-md border border-slate-300 px-2.5 py-2 text-sm outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-200/50"
                        aria-label="New album name"
                        placeholder="Album name"
                        value={albumTitle}
                        onChange={(event) => setAlbumTitle(event.target.value)}
                        maxLength={60}
                    />
                    <button
                        className="cursor-pointer whitespace-nowrap rounded-md border-0 bg-sky-200 px-2.5 py-2 font-semibold text-sky-800 hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-[0.55]"
                        type="submit"
                        disabled={!albumTitle.trim()}
                    >
                        Add album
                    </button>
                </form>

                {albums.length
                    ? (
                        <div className="mt-4 grid gap-3">
                            {albums.map((album) => (
                                <article
                                    className="rounded-[9px] border border-slate-200 p-[13px]"
                                    key={album.id}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <h4 className="mb-[3px] text-sm font-bold">
                                                {album.title}
                                            </h4>
                                            <span className="text-xs text-slate-500">
                                                {album.photos.length}{" "}
                                                {album.photos.length === 1 ? "photo" : "photos"}
                                            </span>
                                        </div>
                                        <label className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-[7px] border border-sky-200 bg-sky-50 px-[9px] py-1.5 text-[13px] font-semibold text-sky-800 hover:bg-sky-200">
                                            Add photos
                                            <input
                                                className="hidden"
                                                type="file"
                                                accept="image/*"
                                                multiple
                                                onChange={(event) =>
                                                    void handleAlbumPhotos(album.id, event)}
                                            />
                                        </label>
                                    </div>

                                    {album.photos.length > 0 && (
                                        <div className="mt-3 grid grid-cols-3 gap-2">
                                            {album.photos.map((photo) => (
                                                <figure
                                                    className="m-0 min-w-0"
                                                    key={photo.id}
                                                >
                                                    <img
                                                        className="block aspect-square w-full rounded-md bg-slate-100 object-cover"
                                                        src={photo.src}
                                                        alt=""
                                                    />
                                                    <button
                                                        type="button"
                                                        className={`mt-1 w-full cursor-pointer rounded border-0 px-0.5 py-1 text-[11px] ${
                                                            photo.liked
                                                                ? "bg-pink-50 text-rose-700"
                                                                : "bg-slate-100 text-slate-600"
                                                        }`}
                                                        aria-pressed={photo.liked}
                                                        onClick={() =>
                                                            toggleLike(album.id, photo.id)}
                                                    >
                                                        {photo.liked ? "♥ Liked" : "♡ Like"}
                                                    </button>
                                                </figure>
                                            ))}
                                        </div>
                                    )}

                                    <details className="mt-3 text-[13px]">
                                        <summary className="cursor-pointer font-semibold text-slate-600">
                                            People in this album (
                                            {album.linkedPersonIds.length})
                                        </summary>
                                        {people.length
                                            ? (
                                                <div className="mt-[9px] grid max-h-[150px] gap-[7px] overflow-y-auto">
                                                    {people.map((person) => (
                                                        <label
                                                            className="flex cursor-pointer items-center gap-[7px] text-slate-600"
                                                            key={person.id}
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={album.linkedPersonIds
                                                                    .includes(
                                                                        person.id,
                                                                    )}
                                                                onChange={() =>
                                                                    togglePerson(
                                                                        album.id,
                                                                        person.id,
                                                                    )}
                                                            />
                                                            {person.label || "Unnamed member"}
                                                        </label>
                                                    ))}
                                                </div>
                                            )
                                            : (
                                                <p className="text-xs text-slate-500">
                                                    Add family members to link them to this album.
                                                </p>
                                            )}
                                    </details>
                                </article>
                            ))}
                        </div>
                    )
                    : (
                        <p className="mt-3.5 text-[13px] text-slate-500">
                            No albums yet. Create an album to add photos and family members.
                        </p>
                    )}
            </section>
        </aside>
    );
}

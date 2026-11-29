// Author: Mark Lagodych, xlagodm00

import { FamilyTree } from "./model/familyTree.ts";

import { FamilyTreeView } from "./familyTreeView.tsx";
import { FamilyMemberPanel } from "./familyMemberPanel.tsx";
import { useCallback, useEffect, useRef, useState } from "react";

type SaveStatus = "loading" | "saved" | "unsaved" | "saving" | "error";
const AUTO_SAVE_DELAY_MS = 700;

function updateDescription(tree: FamilyTree, personId: string, description: string): void {
    const person = tree.members[personId];
    if (person) person.description = description;
}

function updateProfilePhoto(tree: FamilyTree, personId: string, filename: string | null): void {
    const person = tree.members[personId];
    if (person) person.profilePhoto = filename;
}

export function App() {
    const [familyTree] = useState(() => new FamilyTree());
    const [isLoaded, setIsLoaded] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [saveStatus, setSaveStatus] = useState<SaveStatus>("loading");
    const [saveError, setSaveError] = useState<string | null>(null);
    const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
    const [, setTreeRevision] = useState(0);
    const revision = useRef(0);
    const isReady = useRef(false);
    const saveTimer = useRef<number | null>(null);
    const saveQueue = useRef<Promise<void>>(Promise.resolve());
    const loadRequest = useRef(0);

    const loadTree = useCallback(async () => {
        const requestId = ++loadRequest.current;
        setIsLoaded(false);
        setLoadError(null);
        setSaveStatus("loading");

        try {
            const loadedTree = await FamilyTree.load();
            if (requestId !== loadRequest.current) return;
            Object.assign(familyTree, loadedTree ?? new FamilyTree());
            revision.current += 1;
            setTreeRevision((value) => value + 1);
            isReady.current = true;
            setIsLoaded(true);
            setSaveStatus("saved");
        } catch (error) {
            if (requestId !== loadRequest.current) return;
            isReady.current = false;
            setLoadError(
                error instanceof Error ? error.message : "The family tree could not be loaded.",
            );
        }
    }, [familyTree]);

    const saveNow = useCallback((): Promise<void> => {
        if (saveTimer.current !== null) {
            window.clearTimeout(saveTimer.current);
            saveTimer.current = null;
        }

        if (!isReady.current) return Promise.resolve();

        const saveTask = saveQueue.current
            .catch(() => undefined)
            .then(async () => {
                const savedRevision = revision.current;
                setSaveStatus("saving");
                setSaveError(null);
                await familyTree.save();

                if (savedRevision === revision.current) {
                    setSaveStatus("saved");
                } else {
                    setSaveStatus("unsaved");
                }
            })
            .catch((error: unknown) => {
                setSaveStatus("error");
                setSaveError(
                    error instanceof Error ? error.message : "Autosave failed. Try saving again.",
                );
            });

        saveQueue.current = saveTask;
        return saveTask;
    }, [familyTree]);

    const onTreeChange = useCallback(() => {
        if (!isReady.current) return;

        revision.current += 1;
        setTreeRevision((value) => value + 1);
        setSaveStatus("unsaved");
        if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
        saveTimer.current = window.setTimeout(() => {
            saveTimer.current = null;
            void saveNow();
        }, AUTO_SAVE_DELAY_MS);
    }, [saveNow]);

    const onDescriptionChange = useCallback((personId: string, description: string) => {
        if (!familyTree.members[personId]) return;
        updateDescription(familyTree, personId, description);
        onTreeChange();
    }, [familyTree, onTreeChange]);

    const onProfilePhotoChange = useCallback((personId: string, filename: string | null) => {
        if (!familyTree.members[personId]) return;
        updateProfilePhoto(familyTree, personId, filename);
        onTreeChange();
    }, [familyTree, onTreeChange]);

    useEffect(() => {
        // The initial network load is the external-system synchronization for this effect.
        // oxlint-disable-next-line react/set-state-in-effect
        void loadTree();
        return () => {
            if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
        };
    }, [loadTree]);

    const selectedPerson = selectedPersonId ? familyTree.members[selectedPersonId] : undefined;
    const statusLabel = saveStatus === "loading"
        ? "Loading family tree…"
        : saveStatus === "saving"
        ? "Saving…"
        : saveStatus === "unsaved"
        ? "Changes pending"
        : saveStatus === "error"
        ? "Save failed"
        : "All changes saved";

    return (
        <>
            {!isLoaded
                ? (
                    <div className="flex h-dvh w-dvw items-center justify-center bg-slate-50 p-6">
                        <div className="max-w-md rounded-2xl bg-white p-6 text-center shadow-lg">
                            <h1 className="text-xl font-bold text-slate-900">
                                {loadError
                                    ? "Could not open your family tree"
                                    : "Loading your family tree…"}
                            </h1>
                            {loadError && (
                                <>
                                    <p role="alert" className="mt-3 text-sm text-red-700">
                                        {loadError}
                                    </p>
                                    <button
                                        type="button"
                                        className="mt-5 rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800"
                                        onClick={() => void loadTree()}
                                    >
                                        Try again
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                )
                : (
                    <div className="absolute h-dvh w-dvw">
                        <FamilyTreeView
                            tree={familyTree}
                            onSave={saveNow}
                            onChange={onTreeChange}
                            onSelectPerson={setSelectedPersonId}
                            onShowDetail={setSelectedPersonId}
                        />
                        <div className="absolute right-4 top-4 z-10 flex max-w-[min(32rem,calc(100vw-2rem))] items-center gap-3 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-sm">
                            <span
                                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                                    saveStatus === "error"
                                        ? "bg-red-500"
                                        : saveStatus === "unsaved" || saveStatus === "saving"
                                        ? "bg-amber-500"
                                        : "bg-emerald-500"
                                }`}
                                aria-hidden="true"
                            />
                            <div className="min-w-0">
                                <p role="status" className="text-xs font-medium text-slate-700">
                                    {statusLabel}
                                </p>
                                {saveError && (
                                    <p className="truncate text-xs text-red-700">{saveError}</p>
                                )}
                            </div>
                            {saveStatus !== "saved" && (
                                <button
                                    type="button"
                                    className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-sky-800 hover:bg-sky-50"
                                    onClick={() => void saveNow()}
                                    disabled={saveStatus === "loading" || saveStatus === "saving"}
                                >
                                    Save now
                                </button>
                            )}
                        </div>
                    </div>
                )}
            {isLoaded && selectedPerson && (
                <div className="fixed right-0 top-0 z-20 h-dvh w-full max-w-md">
                    <FamilyMemberPanel
                        key={selectedPerson.id}
                        person={selectedPerson}
                        onClose={() => setSelectedPersonId(null)}
                        onDescriptionChange={(description) =>
                            onDescriptionChange(selectedPerson.id, description)}
                        onProfilePhotoChange={(filename) =>
                            onProfilePhotoChange(selectedPerson.id, filename)}
                    />
                </div>
            )}
        </>
    );
}

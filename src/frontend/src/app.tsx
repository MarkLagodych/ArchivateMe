// Author: Mark Lagodych, xlagodm00

import { useCallback, useState } from "react";

import { FamilyTree, Person } from "./model/familyTree.ts";
import { FamilyTreeHistory } from "./familyTreeView/familyTreeHistory.ts";
import { useFamilyTreeHistoryControls } from "./familyTreeView/useFamilyTreeHistoryControls.ts";

import { FamilyTreeView } from "./familyTreeView.tsx";
import { FamilyMemberPanel } from "./familyMemberPanel.tsx";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faCheck,
    faRotateLeft,
    faRotateRight,
} from "@fortawesome/free-solid-svg-icons";

const familyTree = new FamilyTree();
const familyTreeHistory = new FamilyTreeHistory(familyTree);

type SaveStatus = "saved" | "saving";

async function saveFamilyTree(): Promise<void> {
    await familyTree.save();
    console.log("Family tree saved.");
}

/**
 * Seconds. Each saved entity must be saved no more frequently than once per this period.
 */
const AUTOSAVE_PERIOD = 1.0;

/**
 * Saved entity ID -> Promise of the last scheduled save operation.
 *
 * The entity ID is e.g. "family_tree" or "gallery_{userId}".
 * All scheduled save operations except the last one are discarded
 *
 * because each one of them saves the whole state of the respective entity.
 */
const scheduledSaves: Record<string, Promise<void>> = {};

/**
 * Saved entity ID -> When it was last saved.
 */
const lastSavedTimes: Record<string, Date | null> = {};

function updateSaveStatus(setSaveStatus: (status: SaveStatus) => void) {
    setSaveStatus(Object.keys(scheduledSaves).length > 0 ? "saving" : "saved");
}

function triggerSave(
    saveObjectId: string,
    onSave: () => Promise<void>,
    setSaveStatus: (status: SaveStatus) => void,
): Promise<void> {
    const previousSave = scheduledSaves[saveObjectId] ?? Promise.resolve();
    const savePromise = previousSave
        .then(async () => {
            if (scheduledSaves[saveObjectId] !== savePromise) {
                return;
            }

            const lastSavedTime = lastSavedTimes[saveObjectId];
            const delay = lastSavedTime
                ? AUTOSAVE_PERIOD * 1000 - (Date.now() - lastSavedTime.getTime())
                : 0;
            if (delay > 0) {
                await new Promise<void>((resolve) => setTimeout(resolve, delay));
            }

            if (scheduledSaves[saveObjectId] !== savePromise) {
                return;
            }

            lastSavedTimes[saveObjectId] = new Date();
            await onSave();
        })
        .catch((error: unknown) => {
            console.error(`Failed to save ${saveObjectId}:`, error);
            alert("Failed to save.");
        })
        .finally(() => {
            if (scheduledSaves[saveObjectId] === savePromise) {
                delete scheduledSaves[saveObjectId];
            }
            updateSaveStatus(setSaveStatus);
        });

    scheduledSaves[saveObjectId] = savePromise;
    updateSaveStatus(setSaveStatus);
    return savePromise;
}

export function App() {
    const [showDetail, setShowDetail] = useState(false);
    const [detailPerson, setDetailPerson] = useState<Person | null>(null);
    const [treeRevision, setTreeRevision] = useState(0);
    const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
    const saveEntity = useCallback(
        (id: string, onSave: () => Promise<void>) =>
            triggerSave(id, onSave, setSaveStatus),
        [setSaveStatus],
    );
    const saveFamilyTreeOnChange = useCallback(
        () => saveEntity("family_tree", saveFamilyTree),
        [saveEntity],
    );

    const onTreeRestored = useCallback(() => {
        const restoredPerson = detailPerson
            ? familyTree.members[detailPerson.id] ?? null
            : null;
        setDetailPerson(restoredPerson);
        if (detailPerson && !restoredPerson) setShowDetail(false);
        setTreeRevision((revision) => revision + 1);
    }, [detailPerson]);

    const {
        applyHistory,
        canRedo,
        canUndo,
        historyError,
        isHistorySaving,
        onHistoryChange,
    } = useFamilyTreeHistoryControls(
        familyTreeHistory,
        onTreeRestored,
        saveFamilyTreeOnChange,
    );

    const onDescriptionChange = useCallback((description: string) => {
        if (!detailPerson) return;

        const person = familyTree.members[detailPerson.id];
        if (!person || person.description === description) return;
        familyTreeHistory.mutate(() => {
            person.description = description;
        }, `person:${person.id}:description`);
        onHistoryChange();
        void saveFamilyTreeOnChange();
    }, [detailPerson, onHistoryChange, saveFamilyTreeOnChange]);

    const onSetDetailPerson = useCallback((person: Person | null) => {
        setDetailPerson(person);

        if (person === null) {
            setShowDetail(false);
        }
    }, []);

    const onShowDetail = useCallback((person?: Person) => {
        const personToShow = person ?? detailPerson;
        if (personToShow === null || personToShow === undefined) {
            setShowDetail(false);
            return;
        }

        setDetailPerson(personToShow);
        setShowDetail(true);
    }, [detailPerson]);

    return (
        <>
            <div className="absolute w-dvw h-dvh">
                <FamilyTreeView
                    tree={familyTree}
                    history={familyTreeHistory}
                    treeRevision={treeRevision}
                    onSave={saveFamilyTreeOnChange}
                    onSetDetailPerson={onSetDetailPerson}
                    onShowDetail={onShowDetail}
                    onHistoryChange={onHistoryChange}
                />
            </div>
            <div className="fixed left-0 top-0 z-10 flex items-center gap-2 rounded-br bg-white p-2 shadow-md select-none">
                <span className="min-w-16">
                    {saveStatus === "saved" && (
                        <span className="text-green-600">
                            <FontAwesomeIcon icon={faCheck} className="mr-1" />
                            Saved
                        </span>
                    )}
                    {saveStatus === "saving" && (
                        <span className="text-gray-700">Saving...</span>
                    )}
                </span>
                <button
                    type="button"
                    className="rounded p-1 text-gray-700 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Undo"
                    title="Undo (Ctrl+Z / Cmd+Z)"
                    disabled={!canUndo || isHistorySaving}
                    onClick={() => void applyHistory("undo")}
                >
                    <FontAwesomeIcon icon={faRotateLeft} />
                </button>
                <button
                    type="button"
                    className="rounded p-1 text-gray-700 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Redo"
                    title="Redo (Ctrl+Y / Cmd+Shift+Z)"
                    disabled={!canRedo || isHistorySaving}
                    onClick={() => void applyHistory("redo")}
                >
                    <FontAwesomeIcon icon={faRotateRight} />
                </button>
                {historyError && (
                    <span className="text-sm text-red-700" role="alert">
                        {historyError}
                    </span>
                )}
            </div>
            {showDetail && detailPerson && (
                <div className="fixed right-0 w-md max-w-dvw h-dvh">
                    <FamilyMemberPanel
                        key={`${detailPerson.id}:${treeRevision}`}
                        person={detailPerson}
                        onDescriptionChange={onDescriptionChange}
                        onTriggerSave={saveEntity}
                        onClose={() => setShowDetail(false)}
                    />
                </div>
            )}
        </>
    );
}

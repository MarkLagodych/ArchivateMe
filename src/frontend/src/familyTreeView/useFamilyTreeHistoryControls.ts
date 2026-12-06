// Author: Frederik Karl Heck, xheckfr00

import { useCallback, useEffect, useState } from "react";

import { FamilyTreeHistory } from "./familyTreeHistory.ts";

export function useFamilyTreeHistoryControls(
    history: FamilyTreeHistory,
    onTreeRestored: () => void,
    saveFamilyTree: () => Promise<void>,
) {
    const [canUndo, setCanUndo] = useState(false);
    const [canRedo, setCanRedo] = useState(false);
    const [isHistorySaving, setIsHistorySaving] = useState(false);
    const [historyError, setHistoryError] = useState<string | null>(null);

    const onHistoryChange = useCallback(() => {
        setCanUndo(history.canUndo);
        setCanRedo(history.canRedo);
    }, [history]);

    const applyHistory = useCallback(async (direction: "undo" | "redo") => {
        if (isHistorySaving) return;

        const restored = direction === "undo" ? history.undo() : history.redo();
        if (!restored) return;

        onHistoryChange();
        onTreeRestored();
        setHistoryError(null);
        setIsHistorySaving(true);
        try {
            await saveFamilyTree();
        } catch (error) {
            console.error(`Failed to autosave after ${direction}:`, error);
            setHistoryError(`Autosave failed after ${direction}.`);
        } finally {
            setIsHistorySaving(false);
        }
    }, [history, isHistorySaving, onHistoryChange, onTreeRestored, saveFamilyTree]);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey)) return;
            const target = event.target;
            if (
                target instanceof HTMLElement &&
                (target.isContentEditable || target.matches("input, textarea, select"))
            ) {
                return;
            }

            const key = event.key.toLowerCase();
            if (key === "z") {
                event.preventDefault();
                void applyHistory(event.shiftKey ? "redo" : "undo");
            } else if (key === "y") {
                event.preventDefault();
                void applyHistory("redo");
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [applyHistory]);

    return {
        applyHistory,
        canRedo,
        canUndo,
        historyError,
        isHistorySaving,
        onHistoryChange,
    };
}

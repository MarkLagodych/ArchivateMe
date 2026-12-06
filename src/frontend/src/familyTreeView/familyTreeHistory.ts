// Author: Frederik Karl Heck, xheckfr00

import { FamilyTree, FamilyTreeJson } from "../model/familyTree.ts";

export class FamilyTreeHistory {
    private undoStack: FamilyTreeJson[] = [];
    private redoStack: FamilyTreeJson[] = [];
    private lastHistoryGroup: string | null = null;
    private lastHistoryUpdate = 0;

    constructor(private readonly tree: FamilyTree) {}

    get canUndo(): boolean {
        return this.undoStack.length > 0;
    }

    get canRedo(): boolean {
        return this.redoStack.length > 0;
    }

    mutate<T>(operation: () => T, historyGroup?: string): T {
        const before = this.tree.toJson();
        const result = operation();
        const after = this.tree.toJson();
        if (JSON.stringify(before) === JSON.stringify(after)) return result;

        const now = Date.now();
        const canCoalesce = historyGroup !== undefined &&
            this.lastHistoryGroup === historyGroup &&
            now - this.lastHistoryUpdate <= 750;
        if (!canCoalesce) {
            this.undoStack.push(before);
            if (this.undoStack.length > 100) this.undoStack.shift();
        }
        this.redoStack = [];
        this.lastHistoryGroup = historyGroup ?? null;
        this.lastHistoryUpdate = now;
        return result;
    }

    endGroup(): void {
        this.lastHistoryGroup = null;
    }

    undo(): boolean {
        const previous = this.undoStack.pop();
        if (previous === undefined) return false;

        this.redoStack.push(this.tree.toJson());
        this.tree.members = FamilyTree.fromJson(previous).members;
        this.endGroup();
        return true;
    }

    redo(): boolean {
        const next = this.redoStack.pop();
        if (next === undefined) return false;

        this.undoStack.push(this.tree.toJson());
        this.tree.members = FamilyTree.fromJson(next).members;
        this.endGroup();
        return true;
    }
}

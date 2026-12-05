// Frederik Karl Heck, xheckfr00

import { loadJson, makeGlobbedFileUrl, saveBlob, saveJson } from "../api/fileApi.ts";
import { getImageExtension } from "./imageUtils.ts";

/** UUID */
export type PersonId = string;

/** ISO date string */
export type IsoDate = string;

interface PersonJson {
    name: string;
    description: string;
    birthDate: IsoDate | null;
    deathDate: IsoDate | null;
    children: PersonId[];
    partner: PersonId | null;
    x: number;
    y: number;
}

interface FamilyTreeJson {
    members: Record<PersonId, PersonJson>;
}

const loadFamilyTreeJson = () => loadJson<FamilyTreeJson>("familyTree.json");
const saveFamilyTreeJson = (data: FamilyTreeJson) => saveJson(data, "familyTree.json");

const saveProfile = (personId: PersonId, photoName: string, profileBlob: Blob) =>
    saveBlob(profileBlob, `${personId}/${photoName}`);

export class Person {
    id: PersonId;
    name: string = "";
    description: string = "";
    birthDate: Date | null = null;
    deathDate: Date | null = null;
    parents: Set<Person> = new Set();
    children: Set<Person> = new Set();
    partner: Person | null = null;
    x: number = 0;
    y: number = 0;

    /**
     * Creates an empty Person.
     * @param id If not given, a new UUID will be generated.
     */
    constructor(id?: PersonId) {
        this.id = id ?? crypto.randomUUID();
    }

    static fromJsonShallow(id: PersonId, json: PersonJson): Person {
        const parseDate = (dateStr: IsoDate | null): Date | null => {
            return dateStr ? new Date(dateStr) : null;
        };

        const person = new Person(id);
        person.name = json.name;
        person.description = json.description;
        person.birthDate = parseDate(json.birthDate);
        person.deathDate = parseDate(json.deathDate);
        person.x = json.x;
        person.y = json.y;

        return person;
    }

    toJson(): PersonJson {
        const formatDate = (date: Date | null): IsoDate | null => {
            return date ? date.toISOString() : null;
        };

        return {
            name: this.name,
            description: this.description,
            birthDate: formatDate(this.birthDate),
            deathDate: formatDate(this.deathDate),
            children: Array.from(this.children, (child) => child.id),
            partner: this.partner?.id ?? null,
            x: this.x,
            y: this.y,
        };
    }

    canAddParent(parent: Person): boolean {
        if (parent === this || parent.partner === this) return false;
        if (this.parents.has(parent)) return true;

        const prospectiveParents = new Set(this.parents);
        prospectiveParents.add(parent);
        if (parent.partner) prospectiveParents.add(parent.partner);
        if (prospectiveParents.size > 2) return false;

        if (prospectiveParents.size === 2) {
            const [first, second] = prospectiveParents;
            return (!first.partner || first.partner === second) &&
                (!second.partner || second.partner === first);
        }

        return true;
    }

    addParent(parent: Person): boolean {
        if (!this.canAddParent(parent)) return false;
        if (this.parents.has(parent)) return true;

        const parentsToAdd = parent.partner ? [parent, parent.partner] : [parent];
        for (const candidate of parentsToAdd) {
            this.parents.add(candidate);
            candidate.children.add(this);
        }

        if (this.parents.size === 2) {
            const [first, second] = this.parents;
            if (first.partner !== second || second.partner !== first) {
                first.setPartner(second);
            }
        }

        return true;
    }

    removeParent(parent: Person): void {
        this.parents.delete(parent);
        parent.children.delete(this);
    }

    addChild(child: Person): boolean {
        return child.addParent(this);
    }

    removeChild(child: Person): void {
        child.removeParent(this);
    }

    /** Merges this and partner's children together. */
    setPartner(partner: Person): void {
        this.partner = partner;
        partner.partner = this;

        for (const child of this.children) {
            if (child.parents.size < 2 || child.parents.has(partner)) {
                partner.children.add(child);
                child.parents.add(partner);
            }
        }

        for (const child of partner.children) {
            if (child.parents.size < 2 || child.parents.has(this)) {
                this.children.add(child);
                child.parents.add(this);
            }
        }
    }

    /**
     * Only breaks the partnership between this and the partner.
     * This does not remove any children from either person because there is no way
     * to know how the children should be split between the two parents.
     */
    removePartner(partner: Person): void {
        this.partner = null;
        partner.partner = null;
    }

    removeAll(): void {
        for (const parent of [...this.parents]) {
            this.removeParent(parent);
        }

        for (const child of [...this.children]) {
            this.removeChild(child);
        }

        if (this.partner) {
            this.removePartner(this.partner);
        }
    }

    async saveProfile(profilePicture: File): Promise<void> {
        const name = "profile" + getImageExtension(profilePicture.type);

        await saveProfile(this.id, name, profilePicture);
    }

    getProfilePictureUrl(): string {
        return makeGlobbedFileUrl(`${this.id}/profile`);
    }
}

export class FamilyTree {
    members: Record<PersonId, Person>;
    private undoStack: string[] = [];
    private redoStack: string[] = [];
    private lastHistoryGroup: string | null = null;
    private lastHistoryUpdate = 0;

    constructor() {
        this.members = {};
    }

    get canUndo(): boolean {
        return this.undoStack.length > 0;
    }

    get canRedo(): boolean {
        return this.redoStack.length > 0;
    }

    private serialize(): string {
        const members: FamilyTreeJson["members"] = {};
        for (const [id, person] of Object.entries(this.members)) {
            members[id] = person.toJson();
        }
        return JSON.stringify({ members });
    }

    private static fromJson(json: FamilyTreeJson): FamilyTree {
        const tree = new FamilyTree();
        for (const [id, personJson] of Object.entries(json.members)) {
            tree.members[id] = Person.fromJsonShallow(id, personJson);
        }

        for (const [id, personJson] of Object.entries(json.members)) {
            const person = tree.members[id];
            for (const childId of personJson.children) {
                person.addChild(tree.members[childId]);
            }
            if (personJson.partner) {
                person.setPartner(tree.members[personJson.partner]);
            }
        }

        return tree;
    }

    private restore(snapshot: string): void {
        this.members = FamilyTree.fromJson(JSON.parse(snapshot) as FamilyTreeJson).members;
    }

    mutate<T>(operation: () => T, historyGroup?: string): T {
        const before = this.serialize();
        const result = operation();
        const after = this.serialize();
        if (before === after) return result;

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

    endHistoryGroup(): void {
        this.lastHistoryGroup = null;
    }

    undo(): boolean {
        const previous = this.undoStack.pop();
        if (previous === undefined) return false;

        this.redoStack.push(this.serialize());
        this.restore(previous);
        this.endHistoryGroup();
        return true;
    }

    redo(): boolean {
        const next = this.redoStack.pop();
        if (next === undefined) return false;

        this.undoStack.push(this.serialize());
        this.restore(next);
        this.endHistoryGroup();
        return true;
    }

    static async load(): Promise<FamilyTree | null> {
        const json = await loadFamilyTreeJson();

        // If the file does not exist, return an empty tree
        if (json === null) {
            return null;
        }

        return FamilyTree.fromJson(json);
    }

    async save(): Promise<void> {
        await saveFamilyTreeJson(JSON.parse(this.serialize()) as FamilyTreeJson);
    }

    newPerson(): Person {
        const person = new Person();
        this.members[person.id] = person;
        return person;
    }

    removePerson(person: Person): void {
        person.removeAll();
        delete this.members[person.id];
    }

    get allMembers(): Person[] {
        return Object.values(this.members);
    }
}

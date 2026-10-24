import { loadJson, saveJson } from "../api/fileApi.ts";

/** UUID */
type PersonId = string;

/** ISO date string */
type IsoDate = string;

// TODO: store image descriptions in text files with similar names but .json extension alongside
// the corresponding image files
type ImagePath = string;

interface PersonJson {
    name: string;
    description: string;
    birthDate: IsoDate | null;
    deathDate: IsoDate | null;
    children: PersonId[];
    partner: PersonId | null;
    profile: ImagePath | null;
    gallery: ImagePath[];
    x: number;
    y: number;
}

interface FamilyTreeJson {
    members: Record<PersonId, PersonJson>;
}

const loadFamilyTreeJson = () => loadJson<FamilyTreeJson>("familyTree.json");
const saveFamilyTreeJson = (data: FamilyTreeJson) => saveJson(data, "familyTree.json");

export class Person {
    public id: PersonId;
    public name: string = "";
    public description: string = "";
    public birthDate: Date | null = null;
    public deathDate: Date | null = null;
    public parents: Set<Person> = new Set();
    public children: Set<Person> = new Set();
    public partner: Person | null = null;
    public profile: ImagePath | null = null;
    public gallery: ImagePath[] = [];
    public x: number = 0;
    public y: number = 0;

    /**
     * Creates an empty Person.
     * @param id If not given, a new UUID will be generated.
     */
    public constructor(id?: PersonId) {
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
        person.profile = json.profile;
        person.gallery = [...json.gallery];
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
            profile: this.profile,
            gallery: [...this.gallery],
            x: this.x,
            y: this.y,
        };
    }

    public addParent(parent: Person): void {
        this.parents.add(parent);
        parent.children.add(this);

        if (parent.partner) {
            this.parents.add(parent.partner);
            parent.partner.children.add(this);
        }
    }

    public removeParent(parent: Person): void {
        this.parents.delete(parent);
        parent.children.delete(this);

        if (parent.partner) {
            this.parents.delete(parent.partner);
            parent.partner.children.delete(this);
        }
    }

    public addChild(child: Person): void {
        child.addParent(this);
    }

    public removeChild(child: Person): void {
        child.removeParent(this);
    }

    /** Merges this and partner's children together. */
    public setPartner(partner: Person): void {
        this.partner = partner;
        partner.partner = this;

        for (const child of this.children) {
            partner.children.add(child);
            child.parents.add(partner);
        }

        for (const child of partner.children) {
            this.children.add(child);
            child.parents.add(this);
        }
    }

    /**
     * Only breaks the partnership between this and the partner.
     * This does not remove any children from either person because there is no way
     * to know how the children should be split between the two parents.
     */
    public removePartner(partner: Person): void {
        this.partner = null;
        partner.partner = null;
    }

    public removeAll(): void {
        for (const parent of this.parents) {
            this.removeParent(parent);
        }

        for (const child of this.children) {
            this.removeChild(child);
        }

        if (this.partner) {
            this.removePartner(this.partner);
        }
    }
}

export class FamilyTree {
    public members: Record<PersonId, Person>;

    public constructor() {
        this.members = {};
    }

    public static async load(): Promise<FamilyTree> {
        const tree = new FamilyTree();

        const json = await loadFamilyTreeJson();

        // If the file does not exist, return an empty tree
        if (!json) {
            return tree;
        }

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

    public async save(): Promise<void> {
        const json: FamilyTreeJson = {
            members: {},
        };

        for (const [id, person] of Object.entries(this.members)) {
            json.members[id] = person.toJson();
        }

        await saveFamilyTreeJson(json);
    }

    public newPerson(): Person {
        const person = new Person();
        this.members[person.id] = person;
        return person;
    }

    public removePerson(person: Person): void {
        person.removeAll();
        delete this.members[person.id];
    }

    get allMembers(): Person[] {
        return Object.values(this.members);
    }
}

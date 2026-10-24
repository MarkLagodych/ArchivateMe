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
    partners: PersonId[];
    profile: ImagePath | null;
    gallery: ImagePath[];
}

interface FamilyTreeJson {
    members: Record<PersonId, PersonJson>;
}

const loadFamilyTreeJson = async () => {
    try {
        return await loadJson<FamilyTreeJson>("familyTree.json");
    } catch (error) {
        if (error instanceof Error) {
            console.error("Failed to load family tree JSON:", error);
            return { members: {} } as FamilyTreeJson;
        }
    }
};

const saveFamilyTreeJson = (data: FamilyTreeJson) => saveJson(data, "familyTree.json");

export class Person {
    public id: PersonId;
    public name: string = "";
    public description: string = "";
    public birthDate: Date | null = null;
    public deathDate: Date | null = null;
    public parents: Set<Person> = new Set();
    public children: Set<Person> = new Set();
    public partners: Set<Person> = new Set();
    public profile: ImagePath | null = null;
    public gallery: ImagePath[] = [];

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
            partners: Array.from(this.partners, (partner) => partner.id),
            profile: this.profile,
            gallery: [...this.gallery],
        };
    }

    public addParent(parent: Person): void {
        this.parents.add(parent);
        parent.children.add(this);
    }

    public removeParent(parent: Person): void {
        this.parents.delete(parent);
        parent.children.delete(this);
    }

    public addChild(child: Person): void {
        this.children.add(child);
        child.parents.add(this);
    }

    public removeChild(child: Person): void {
        this.children.delete(child);
        child.parents.delete(this);
    }

    public addPartner(partner: Person): void {
        this.partners.add(partner);
        partner.partners.add(this);
    }

    public removePartner(partner: Person): void {
        this.partners.delete(partner);
        partner.partners.delete(this);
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

        if (!json) {
            return tree; // Return empty tree
        }

        for (const [id, personJson] of Object.entries(json.members)) {
            tree.members[id] = Person.fromJsonShallow(id, personJson);
        }

        for (const [id, personJson] of Object.entries(json.members)) {
            const person = tree.members[id];

            for (const childId of personJson.children) {
                person.addChild(tree.members[childId]);
            }

            for (const partnerId of personJson.partners) {
                person.addPartner(tree.members[partnerId]);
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
}

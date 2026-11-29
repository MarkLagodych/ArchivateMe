// Author: Mark Lagodych, xlagodm00

import { // @ts-types="react"
    useCallback,
    useState,
} from "react";

import { FamilyTree, Person } from "./model/familyTree.ts";

import { FamilyTreeView } from "./familyTreeView.tsx";
import { FamilyMemberPanel } from "./familyMemberPanel.tsx";

const familyTree = new FamilyTree();

async function save() {
    await familyTree.save();
    console.log("Family tree saved.");
}

async function load() {
    const loadedTree = await FamilyTree.load();

    if (loadedTree === null) {
        alert("No family tree found. Please create a new one.");
        return;
    }

    console.log("Family tree loaded.");
    Object.assign(familyTree, loadedTree);
}

export function App() {
    const [showDetail, setShowDetail] = useState(false);
    const [detailPerson, setDetailPerson] = useState<Person | null>(null);

    const onSetDetailPerson = useCallback((person: Person | null) => {
        setDetailPerson(person);

        if (person === null) {
            setShowDetail(false);
        }
    }, []);

    const onShowDetail = useCallback(() => {
        if (detailPerson === null) {
            setShowDetail(false);
            return;
        }

        setShowDetail(true);
    }, [detailPerson]);

    return (
        <>
            <div className="absolute w-dvw h-dvh">
                <FamilyTreeView
                    tree={familyTree}
                    onSave={save}
                    onLoad={load}
                    onSetDetailPerson={onSetDetailPerson}
                    onShowDetail={onShowDetail}
                />
            </div>
            {showDetail && detailPerson && (
                <div className="fixed right-0 w-md h-dvh">
                    <FamilyMemberPanel
                        key={detailPerson.id}
                        person={detailPerson}
                        onClose={() => setShowDetail(false)}
                    />
                </div>
            )}
        </>
    );
}

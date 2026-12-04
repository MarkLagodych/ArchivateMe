// Author: Mark Lagodych, xlagodm00

import { useCallback, useState } from "react";

import { FamilyTree, Person } from "./model/familyTree.ts";

import { FamilyTreeView } from "./familyTreeView.tsx";
import { FamilyMemberPanel } from "./familyMemberPanel.tsx";

const familyTree = new FamilyTree();

// TODO remove family tree loading logic from App, move to FamiylTreeView

// TODO add autosave indicator; how to display save errors?

// TODO load the family tree on startup
async function loadFamilyTree(): Promise<void> {
    const loadedTree = await FamilyTree.load();

    if (loadedTree === null) {
        alert("No family tree found. Please create a new one.");
        return;
    }

    console.log("Family tree loaded.");
    Object.assign(familyTree, loadedTree);
}

// TODO implement autosave for the family tree
async function saveFamilyTree(): Promise<void> {
    await familyTree.save();
    console.log("Family tree saved.");
}

export function App() {
    const [showDetail, setShowDetail] = useState(false);
    const [detailPerson, setDetailPerson] = useState<Person | null>(null);
    const [treeRevision, setTreeRevision] = useState(0);

    const onPersonUpdated = useCallback(() => {
        setTreeRevision((revision) => revision + 1);
    }, []);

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
                    onSave={saveFamilyTree}
                    onLoad={loadFamilyTree}
                    onSetDetailPerson={onSetDetailPerson}
                    onShowDetail={onShowDetail}
                    revision={treeRevision}
                />
            </div>
            {showDetail && detailPerson && (
                <div className="fixed right-0 w-md h-dvh">
                    <FamilyMemberPanel
                        key={detailPerson.id}
                        person={detailPerson}
                        onClose={() => setShowDetail(false)}
                        onPersonUpdated={onPersonUpdated}
                    />
                </div>
            )}
        </>
    );
}

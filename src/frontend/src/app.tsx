// Author: Frederik Karl Heck, xheckfr00

import { FamilyTree } from "./domain/familyTree.ts";

import { FamilyTreeView } from "./familyTreeView.tsx";
import { FamilyMemberPanel } from "./familyMemberPanel.tsx";
import { useState } from "react";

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

    return (
        <>
            <div className="absolute w-dvw h-dvh">
                <FamilyTreeView
                    tree={familyTree}
                    onSave={save}
                    onLoad={load}
                    onShowDetail={() => setShowDetail(true)}
                />
            </div>
            {showDetail && (
                <div className="fixed right-0 w-md h-dvh">
                    <FamilyMemberPanel
                        person={familyTree.allMembers[0]}
                        onClose={() => setShowDetail(false)}
                    />
                </div>
            )}
        </>
    );
}

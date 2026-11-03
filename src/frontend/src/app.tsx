import { FamilyTreeView } from "./familyTreeView.tsx";
import { FamilyTree } from "./domain/familyTree.ts";

const familyTree = new FamilyTree();

async function save() {
    await familyTree.save().then(() => {
        console.log("Family tree saved.");
    });
}

async function load() {
    await FamilyTree.load().then((loadedTree) => {
        console.log("Family tree loaded.");
        Object.assign(familyTree, loadedTree);
    });
}

export function App() {
    return (
        <div style={{ width: "100vw", height: "100vh" }}>
            <FamilyTreeView tree={familyTree} save={save} load={load} />
        </div>
    );
}

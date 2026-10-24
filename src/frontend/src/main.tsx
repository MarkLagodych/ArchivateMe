import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
// import { App } from "./App.tsx";
import { FamilyTreeView } from "./familyTreeView.tsx";
import { FamilyTree, Person } from "./domain/familyTree.ts";

const familyTree = new FamilyTree();
const p1 = familyTree.newPerson();
p1.name = "Alice";
p1.x = 100;
p1.y = 100;

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <div style={{ width: "100vw", height: "100vh" }}>
            <FamilyTreeView tree={familyTree} />
        </div>
    </StrictMode>,
);

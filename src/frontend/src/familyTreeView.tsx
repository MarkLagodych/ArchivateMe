import { FamilyTree, Person } from "./domain/familyTree.tsx";

import {
    applyNodeChanges,
    Background,
    Controls,
    MiniMap,
    Node,
    NodeChange,
    ReactFlow,
} from "@xyflow/react";

import { useCallback, useState } from "react";

import "@xyflow/react/dist/style.css";

function makeInitialNodes(tree: FamilyTree): Node[] {
    return tree.allMembers.map((person) => ({
        id: person.id,
        data: { label: person.name },
        position: { x: person.x, y: person.y },
    }));
}

function applyTreeNodeChanges(changes: NodeChange[], nodes: Node[], tree: FamilyTree): Node[] {
    for (const change of changes) {
        if (change.type === "position" && change.position) {
            const person = tree.members[change.id];
            person.x = change.position.x;
            person.y = change.position.y;
        }
    }

    return applyNodeChanges(changes, nodes);
}

export function FamilyTreeView(props: { tree: FamilyTree }) {
    const [nodes, setNodes] = useState(makeInitialNodes(props.tree));

    const onNodesChange = useCallback((changes: NodeChange[]) => {
        setNodes((oldNodes) => applyTreeNodeChanges(changes, oldNodes, props.tree));
    }, []);

    const addNode = useCallback(() => {
        const newPerson = props.tree.newPerson();
        const newNode: Node = {
            id: newPerson.id,
            data: { label: newPerson.id },
            position: { x: 0, y: 0 },
        };
        setNodes((oldNodes) => [...oldNodes, newNode]);
    }, []);

    return (
        <>
            <button type="button" onClick={addNode}>
                Add Person
            </button>

            <ReactFlow
                nodes={nodes}
                onNodesChange={onNodesChange}
                fitView
            >
                <MiniMap />
                <Controls />
                <Background />
            </ReactFlow>
        </>
    );
}

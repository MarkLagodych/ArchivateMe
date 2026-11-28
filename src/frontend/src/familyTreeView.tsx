// Author: Frederik Karl Heck, xheckfr00

import { FamilyTree, Person } from "./model/familyTree.ts";

import { useCallback, useState } from "react";

import {
    applyNodeChanges,
    Background,
    Controls,
    MiniMap,
    Node,
    NodeChange,
    ReactFlow,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";

function personToNode(person: Person): Node {
    return {
        id: person.id,
        data: { label: person.name },
        position: { x: person.x, y: person.y },
    };
}

function appendNewNode(nodes: Node[], tree: FamilyTree): Node[] {
    const newPerson = tree.newPerson();
    newPerson.name = "Name Surname";
    newPerson.x = (Math.random() - 0.5) * 200;
    newPerson.y = (Math.random() - 0.5) * 200;

    const newNode = personToNode(newPerson);

    return [...nodes, newNode];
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

export function FamilyTreeView(
    props: {
        tree: FamilyTree;
        onSave: () => Promise<void>;
        onLoad: () => Promise<void>;
        onShowDetail: () => void;
    },
) {
    const [nodes, setNodes] = useState(props.tree.allMembers.map(personToNode));

    const onNodesChange = useCallback(
        (changes: NodeChange[]) =>
            setNodes((oldNodes) => applyTreeNodeChanges(changes, oldNodes, props.tree)),
        [],
    );

    const addNode = useCallback(
        () => setNodes((oldNodes) => appendNewNode(oldNodes, props.tree)),
        [],
    );

    const onLoad = useCallback(async () => {
        await props.onLoad();
        setNodes(props.tree.allMembers.map(personToNode));
    }, []);

    return (
        <>
            <ReactFlow
                nodes={nodes}
                onNodesChange={onNodesChange}
                fitView
            >
                <Background />
                <Controls />
                <MiniMap />
            </ReactFlow>

            <span className="absolute top-0 left-0 m-4">
                <ControlButton onClick={addNode}>
                    Add Person
                </ControlButton>
                <ControlButton onClick={props.onSave}>
                    Save
                </ControlButton>
                <ControlButton onClick={onLoad}>
                    Load
                </ControlButton>
                {nodes.length > 0 &&
                    (
                        <ControlButton onClick={props.onShowDetail}>
                            Show Detail
                        </ControlButton>
                    )}
            </span>
        </>
    );
}

function ControlButton(props: React.ComponentPropsWithRef<"button">) {
    props.type ??= "button";

    return (
        <button
            className="bg-gray-200 hover:bg-gray-300 active:bg-gray-400 px-2 py-1 rounded mx-2"
            {...props}
        />
    );
}

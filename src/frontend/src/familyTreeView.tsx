// Author: Frederik Karl Heck, xheckfr00

import { ComponentPropsWithRef, useCallback, useEffect, useMemo, useState } from "react";

import {
    applyEdgeChanges,
    Background,
    Connection,
    Controls,
    Edge,
    EdgeChange,
    MiniMap,
    NodeChange,
    Panel,
    ReactFlow,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";

import { Spinner } from "./utils.tsx";

import { FamilyTree, Person, PersonId } from "./model/familyTree.ts";

import {
    addPersonToTree,
    connectPeople,
    createFamilyGraph,
    createInteractiveNodes,
    isValidFamilyConnection,
    processNodeChanges,
} from "./familyTreeView/graph.ts";

import {
    FamilyEdgeComponent,
    PersonNodeComponent,
    UnionNodeComponent,
} from "./familyTreeView/nodes.tsx";

import { getFamilyEdgeLayout } from "./familyTreeView/layout.ts";

import { FamilyNode } from "./familyTreeView/types.ts";

function ControlButton(props: ComponentPropsWithRef<"button">) {
    return (
        <button
            type="button"
            className="mx-1 rounded bg-gray-200 px-2 py-1 hover:bg-gray-300 active:bg-gray-400"
            {...props}
        />
    );
}

export function FamilyTreeView(
    props: {
        tree: FamilyTree;
        onSave: () => Promise<void>;
        onSetDetailPerson: (person: Person | null) => void;
        onShowDetail: (person?: Person) => void;
    },
) {
    const [initialGraph] = useState(() => createFamilyGraph(props.tree));
    const [nodes, setNodes] = useState<FamilyNode[]>(initialGraph.nodes);
    const [edges, setEdges] = useState<Edge[]>(initialGraph.edges);
    const [isLoading, setIsLoading] = useState(true);
    const nodeTypes = useMemo(
        () => ({ person: PersonNodeComponent, union: UnionNodeComponent }),
        [],
    );
    const edgeTypes = useMemo(() => ({ family: FamilyEdgeComponent }), []);

    const refreshGraph = useCallback(() => {
        const graph = createFamilyGraph(props.tree);
        setNodes((currentNodes) => {
            const selectedIds = new Set(
                currentNodes.filter((node) => node.selected).map((node) => node.id),
            );
            return graph.nodes.map((node) =>
                selectedIds.has(node.id) ? { ...node, selected: true } : node
            );
        });
        setEdges(graph.edges);
    }, [props.tree]);

    const addPerson = useCallback((
        personId: string | null,
        direction: "above" | "below" | "left" | "right",
    ) => {
        const memberCount = Object.keys(props.tree.members).length;
        addPersonToTree(props.tree, personId, direction);
        refreshGraph();
        if (Object.keys(props.tree.members).length !== memberCount) {
            void props.onSave();
        }
    }, [props.tree, props.onSave, refreshGraph]);

    const removePerson = useCallback((id: string) => {
        const person = props.tree.members[id];
        if (!person) return;

        props.tree.removePerson(person);
        refreshGraph();
        void props.onSave();
    }, [props.tree, props.onSave, refreshGraph]);

    const renamePerson = useCallback((id: string, name: string) => {
        const person = props.tree.members[id];
        if (!person || person.name === name) return;

        person.name = name;
        setNodes((currentNodes) =>
            currentNodes.map((node) =>
                node.id === id && node.type === "person"
                    ? { ...node, data: { ...node.data, label: name } }
                    : node
            )
        );
        void props.onSave();
    }, [props.tree, props.onSave]);

    const setPersonDate = useCallback((
        id: string,
        field: "birthDate" | "deathDate",
        value: string,
    ): boolean => {
        const person = props.tree.members[id];
        if (!person) return false;

        const nextBirthDate = field === "birthDate"
            ? value
            : person.birthDate?.toISOString().slice(0, 10) ?? "";
        const nextDeathDate = field === "deathDate"
            ? value
            : person.deathDate?.toISOString().slice(0, 10) ?? "";
        if (nextBirthDate && nextDeathDate && nextBirthDate > nextDeathDate) return false;
        if (person[field]?.toISOString().slice(0, 10) === value || (!person[field] && !value)) {
            return true;
        }

        person[field] = value ? new Date(`${value}T00:00:00.000Z`) : null;
        refreshGraph();
        void props.onSave();
        return true;
    }, [props.tree, props.onSave, refreshGraph]);

    const uploadProfile = useCallback(async (id: string, picture: File) => {
        const person = props.tree.members[id];
        if (!person) return;

        await person.saveProfile(picture);
    }, [props.tree]);

    const showDetail = useCallback((id: string) => {
        const person = props.tree.members[id];
        if (!person) return;

        props.onSetDetailPerson(person);
        props.onShowDetail(person);
    }, [props.tree, props.onSetDetailPerson, props.onShowDetail]);

    const flowNodes = useMemo(
        () =>
            createInteractiveNodes(
                nodes,
                props.tree,
                addPerson,
                removePerson,
                renamePerson,
                setPersonDate,
                uploadProfile,
                showDetail,
            ),
        [
            nodes,
            props.tree,
            addPerson,
            removePerson,
            renamePerson,
            setPersonDate,
            uploadProfile,
            showDetail,
        ],
    );

    const flowEdges = useMemo(
        () => getFamilyEdgeLayout(flowNodes, edges),
        [flowNodes, edges],
    );

    const onNodesChange = useCallback((changes: NodeChange[]) => {
        const result = processNodeChanges(changes, nodes, props.tree);
        if (result.removedPeople) {
            refreshGraph();
            void props.onSave();
            return;
        }

        setNodes(result.nodes);
        if (result.edges) setEdges(result.edges);
        if (changes.some((change) => change.type === "position")) {
            void props.onSave();
        }
    }, [nodes, props.tree, props.onSave, refreshGraph]);

    const onEdgesChange = useCallback((changes: EdgeChange[]) => {
        setEdges((currentEdges) => applyEdgeChanges(changes, currentEdges));
    }, []);

    const onConnect = useCallback((connection: Connection) => {
        if (!isValidFamilyConnection(connection, props.tree)) return;

        connectPeople(props.tree, connection);
        refreshGraph();
        void props.onSave();
    }, [props.tree, props.onSave, refreshGraph]);

    const onSelectionChange = useCallback((selection: { nodes: FamilyNode[] }) => {
        if (selection.nodes.length === 1 && selection.nodes[0].type === "person") {
            const personId = selection.nodes[0].id as PersonId;
            const selectedPerson = props.tree.members[personId];

            props.onSetDetailPerson(selectedPerson);
        } else {
            props.onSetDetailPerson(null);
        }
    }, [props.tree, props.onSetDetailPerson]);

    const isValidConnection = useCallback(
        (connection: Connection | Edge) => isValidFamilyConnection(connection, props.tree),
        [props.tree],
    );

    const loadTree = useCallback(async () => {
        try {
            const loadedTree = await FamilyTree.load();

            if (loadedTree === null) {
                alert("No family tree found. Please create a new one.");
            } else {
                console.log("Family tree loaded.");
                Object.assign(props.tree, loadedTree);
            }

            refreshGraph();
        } catch (error) {
            console.error("Failed to load family tree:", error);
            alert("Failed to load family tree.");
        }
    }, [props.tree, refreshGraph]);

    useEffect(() => {
        let isMounted = true;
        void loadTree().finally(() => {
            if (isMounted) {
                setIsLoading(false);
            }
        });

        return () => {
            isMounted = false;
        };
    }, [loadTree]);

    const addRootPerson = useCallback(
        () => addPerson(null, "below"),
        [addPerson],
    );
    const hasPeople = nodes.some((node) => node.type === "person");

    return (
        <>
            <ReactFlow
                nodes={flowNodes}
                edges={flowEdges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onSelectionChange={onSelectionChange}
                isValidConnection={isValidConnection}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                fitView
            >
                <Background />
                <Controls />
                <MiniMap />
                {isLoading && (
                    <Panel
                        position="top-center"
                        style={{ top: "50%", transform: "translate(-50%, -50%)" }}
                    >
                        <Spinner /> Loading...
                    </Panel>
                )}
                {!isLoading && !hasPeople && (
                    <Panel
                        position="top-center"
                        style={{ top: "50%", transform: "translate(-50%, -50%)" }}
                    >
                        <ControlButton onClick={addRootPerson}>Add first person</ControlButton>
                    </Panel>
                )}
            </ReactFlow>

        </>
    );
}

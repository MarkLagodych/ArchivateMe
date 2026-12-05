// Author: Frederik Karl Heck, xheckfr00

import {
    ComponentPropsWithRef,
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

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
import { FamilyTreeHistory } from "./familyTreeView/familyTreeHistory.ts";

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
        history: FamilyTreeHistory;
        onSave: () => Promise<void>;
        onSetDetailPerson: (person: Person | null) => void;
        onShowDetail: (person?: Person) => void;
        onTreeRestored: () => void;
        onHistoryChange: () => void;
        canUndo: boolean;
        canRedo: boolean;
    },
) {
    const {
        tree,
        history,
        onSave,
        onSetDetailPerson,
        onShowDetail,
        onTreeRestored,
        onHistoryChange,
    } = props;
    const [initialGraph] = useState(() => createFamilyGraph(tree));
    const [nodes, setNodes] = useState<FamilyNode[]>(initialGraph.nodes);
    const [edges, setEdges] = useState<Edge[]>(initialGraph.edges);
    const [isLoading, setIsLoading] = useState(true);
    const [isHistorySaving, setIsHistorySaving] = useState(false);
    const [historyError, setHistoryError] = useState<string | null>(null);
    const nodeTypes = useMemo(
        () => ({ person: PersonNodeComponent, union: UnionNodeComponent }),
        [],
    );
    const edgeTypes = useMemo(() => ({ family: FamilyEdgeComponent }), []);
    const mutateTree = useCallback(
        <T,>(operation: () => T, historyGroup?: string): T => {
            const result = history.mutate(operation, historyGroup);
            onHistoryChange();
            return result;
        },
        [history, onHistoryChange],
    );

    const refreshGraph = useCallback(() => {
        const graph = createFamilyGraph(tree);
        setNodes((currentNodes) => {
            const selectedIds = new Set(
                currentNodes.filter((node) => node.selected).map((node) => node.id),
            );
            return graph.nodes.map((node) =>
                selectedIds.has(node.id) ? { ...node, selected: true } : node
            );
        });
        setEdges(graph.edges);
    }, [tree]);

    const addPerson = useCallback((
        personId: string | null,
        direction: "above" | "below" | "left" | "right",
    ) => {
        const memberCount = Object.keys(tree.members).length;
        mutateTree(() => addPersonToTree(tree, personId, direction));
        refreshGraph();
        if (Object.keys(tree.members).length !== memberCount) {
            void onSave();
        }
    }, [tree, onSave, refreshGraph, mutateTree]);

    const removePerson = useCallback((id: string) => {
        const person = tree.members[id];
        if (!person) return;

        mutateTree(() => tree.removePerson(person));
        refreshGraph();
        void onSave();
    }, [tree, onSave, refreshGraph, mutateTree]);

    const renamePerson = useCallback((id: string, name: string) => {
        const person = tree.members[id];
        if (!person || person.name === name) return;

        mutateTree(() => {
            person.name = name;
        }, `person:${id}:name`);
        setNodes((currentNodes) =>
            currentNodes.map((node) =>
                node.id === id && node.type === "person"
                    ? { ...node, data: { ...node.data, label: name } }
                    : node
            )
        );
        void onSave();
    }, [tree, onSave, mutateTree]);

    const setPersonDate = useCallback((
        id: string,
        field: "birthDate" | "deathDate",
        value: string,
    ): boolean => {
        const person = tree.members[id];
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

        mutateTree(() => {
            person[field] = value ? new Date(`${value}T00:00:00.000Z`) : null;
        });
        refreshGraph();
        void onSave();
        return true;
    }, [tree, onSave, refreshGraph, mutateTree]);

    const uploadProfile = useCallback(async (id: string, picture: File) => {
        const person = tree.members[id];
        if (!person) return;

        await person.saveProfile(picture);
    }, [tree]);

    const showDetail = useCallback((id: string) => {
        const person = tree.members[id];
        if (!person) return;

        onSetDetailPerson(person);
        onShowDetail(person);
    }, [tree, onSetDetailPerson, onShowDetail]);

    const flowNodes = useMemo(
        () =>
            createInteractiveNodes(
                nodes,
                tree,
                addPerson,
                removePerson,
                renamePerson,
                setPersonDate,
                uploadProfile,
                showDetail,
            ),
        [
            nodes,
            tree,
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

    const applyHistory = useCallback(async (direction: "undo" | "redo") => {
        if (isHistorySaving) return;

        const restored = direction === "undo" ? history.undo() : history.redo();
        if (!restored) return;

        onHistoryChange();
        setHistoryError(null);
        refreshGraph();
        onTreeRestored();
        setIsHistorySaving(true);
        try {
            await onSave();
        } catch (error) {
            console.error(`Failed to autosave after ${direction}:`, error);
            setHistoryError(`Autosave failed after ${direction}.`);
        } finally {
            setIsHistorySaving(false);
        }
    }, [
        isHistorySaving,
        history,
        onSave,
        onTreeRestored,
        onHistoryChange,
        refreshGraph,
    ]);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey)) return;
            const target = event.target;
            if (
                target instanceof HTMLElement &&
                (target.isContentEditable || target.matches("input, textarea, select"))
            ) {
                return;
            }

            const key = event.key.toLowerCase();
            if (key === "z") {
                event.preventDefault();
                void applyHistory(event.shiftKey ? "redo" : "undo");
            } else if (key === "y") {
                event.preventDefault();
                void applyHistory("redo");
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [applyHistory]);

    const onNodesChange = useCallback((changes: NodeChange[]) => {
        const isHistoryChange = changes.some((change) =>
            change.type === "position" || change.type === "remove"
        );
        const result = isHistoryChange
            ? mutateTree(
                () => processNodeChanges(changes, nodes, tree),
                changes.some((change) => change.type === "position")
                    ? "node-position"
                    : undefined,
            )
            : processNodeChanges(changes, nodes, tree);
        if (changes.some((change) => change.type === "position" && !change.dragging)) {
            history.endGroup();
        }
        if (result.removedPeople) {
            refreshGraph();
            void onSave();
            return;
        }

        setNodes(result.nodes);
        if (result.edges) setEdges(result.edges);
        if (changes.some((change) => change.type === "position")) {
            void onSave();
        }
    }, [nodes, tree, history, onSave, refreshGraph, mutateTree]);

    const onEdgesChange = useCallback((changes: EdgeChange[]) => {
        setEdges((currentEdges) => applyEdgeChanges(changes, currentEdges));
    }, []);

    const onConnect = useCallback((connection: Connection) => {
        if (!isValidFamilyConnection(connection, tree)) return;

        mutateTree(() => connectPeople(tree, connection));
        refreshGraph();
        void onSave();
    }, [tree, onSave, refreshGraph, mutateTree]);

    const onSelectionChange = useCallback((selection: { nodes: FamilyNode[] }) => {
        if (selection.nodes.length === 1 && selection.nodes[0].type === "person") {
            const personId = selection.nodes[0].id as PersonId;
            const selectedPerson = tree.members[personId];

            onSetDetailPerson(selectedPerson);
        } else {
            onSetDetailPerson(null);
        }
    }, [tree, onSetDetailPerson]);

    const isValidConnection = useCallback(
        (connection: Connection | Edge) => isValidFamilyConnection(connection, tree),
        [tree],
    );

    const loadTree = useCallback(async () => {
        try {
            const loadedTree = await FamilyTree.load();

            if (loadedTree === null) {
                alert("No family tree found. Please create a new one.");
            } else {
                console.log("Family tree loaded.");
                Object.assign(tree, loadedTree);
            }

            refreshGraph();
        } catch (error) {
            console.error("Failed to load family tree:", error);
            alert("Failed to load family tree.");
        }
    }, [tree, refreshGraph]);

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
                <Panel position="top-right">
                    <div className="flex flex-col items-end gap-1">
                        <div className="rounded bg-white/90 p-1 shadow">
                            <ControlButton
                                disabled={!props.canUndo || isHistorySaving}
                                title="Undo (Ctrl+Z / Cmd+Z)"
                                onClick={() => void applyHistory("undo")}
                            >
                                Undo
                            </ControlButton>
                            <ControlButton
                                disabled={!props.canRedo || isHistorySaving}
                                title="Redo (Ctrl+Y / Cmd+Shift+Z)"
                                onClick={() => void applyHistory("redo")}
                            >
                                Redo
                            </ControlButton>
                        </div>
                        {isHistorySaving && (
                            <span className="rounded bg-white/90 px-2 py-1 text-sm shadow">
                                Saving history change...
                            </span>
                        )}
                        {historyError && (
                            <span
                                className="rounded bg-red-50 px-2 py-1 text-sm text-red-700 shadow"
                                role="alert"
                            >
                                {historyError}
                            </span>
                        )}
                    </div>
                </Panel>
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

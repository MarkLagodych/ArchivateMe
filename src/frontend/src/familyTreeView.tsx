// Author: Frederik Karl Heck, xheckfr00

import { FamilyTree, Person } from "./model/familyTree.ts";

import { useCallback, useMemo, useState } from "react";

import {
    applyEdgeChanges,
    applyNodeChanges,
    Background,
    BaseEdge,
    Connection,
    Controls,
    Edge,
    EdgeChange,
    EdgeProps,
    Handle,
    MiniMap,
    Node,
    NodeChange,
    NodeProps,
    Position,
    ReactFlow,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";

const NODE_WIDTH = 188;
const NODE_HEIGHT = 56;
const UNION_SIZE = 10;

type PersonNodeData = {
    label: string;
    onAdd?: (id: string, direction: "above" | "below" | "left" | "right") => void;
    onRemove?: (id: string) => void;
    onRename?: (id: string, name: string) => void;
    partnerName?: string;
};

type PersonNode = Node<PersonNodeData, "person">;
type UnionNode = Node<Record<string, never>, "union">;
type FamilyNode = PersonNode | UnionNode;

type FamilyEdgeData = {
    routeY: number;
    childBarLeft: number;
    childBarRight: number;
    drawFamilyBranch: boolean;
};

type FamilyEdge = Edge<FamilyEdgeData, "family">;

type LayoutEdge = {
    source: string;
    target: string;
    sourceHandle?: string | null;
    targetHandle?: string | null;
};

type NodeChangeResult = {
    nodes: FamilyNode[];
    edges?: Edge[];
    removedPeople: boolean;
};

function personToNode(person: Person): PersonNode {
    return {
        id: person.id,
        type: "person",
        data: { label: person.name },
        position: { x: person.x, y: person.y },
    };
}

function getUnionId(firstId: string, secondId: string): string {
    return `union:${[firstId, secondId].sort().join(":")}`;
}

function getPartnerPositions(person: Person, partner: Person): {
    left: Person;
    right: Person;
} {
    if (person.x <= partner.x) {
        return { left: person, right: partner };
    }

    return { left: partner, right: person };
}

function createUnionNode(leftPerson: Person, rightPerson: Person): UnionNode {
    const unionId = getUnionId(leftPerson.id, rightPerson.id);
    const centerX = (leftPerson.x + rightPerson.x + NODE_WIDTH) / 2;
    const centerY = leftPerson.y + NODE_HEIGHT / 2;

    return {
        id: unionId,
        type: "union",
        data: {},
        position: {
            x: centerX - UNION_SIZE / 2,
            y: centerY - UNION_SIZE / 2,
        },
        draggable: false,
        selectable: false,
    };
}

function createPartnerEdges(
    leftPerson: Person,
    rightPerson: Person,
    unionId: string,
): Edge[] {
    const leftPartnerEdge: Edge = {
        id: `partner:${leftPerson.id}:${unionId}`,
        source: leftPerson.id,
        target: unionId,
        sourceHandle: "right-source",
        targetHandle: "left",
        type: "bezier",
        style: { stroke: "#3182ce", strokeWidth: 2 },
        deletable: false,
    };
    const rightPartnerEdge: Edge = {
        id: `partner:${rightPerson.id}:${unionId}`,
        source: rightPerson.id,
        target: unionId,
        sourceHandle: "left-source",
        targetHandle: "right",
        type: "bezier",
        style: { stroke: "#3182ce", strokeWidth: 2 },
        deletable: false,
    };

    return [leftPartnerEdge, rightPartnerEdge];
}

function addPartnerRelationships(
    people: Person[],
    nodes: FamilyNode[],
    edges: Edge[],
): void {
    for (const person of people) {
        const partner = person.partner;
        if (!partner || person.id >= partner.id) continue;

        const positions = getPartnerPositions(person, partner);
        const unionNode = createUnionNode(positions.left, positions.right);
        nodes.push(unionNode);
        edges.push(
            ...createPartnerEdges(
                positions.left,
                positions.right,
                unionNode.id,
            ),
        );
    }
}

function addParentChildRelationships(tree: FamilyTree, edges: Edge[]): void {
    const addedFamilyEdges = new Set<string>();

    for (const child of tree.allMembers) {
        for (const parent of child.parents) {
            const partner = parent.partner;
            const shareParentRelationship = partner !== null &&
                child.parents.has(partner);
            const sourceId = shareParentRelationship
                ? getUnionId(parent.id, partner.id)
                : parent.id;
            const edgeId = `family:${sourceId}:${child.id}`;
            if (addedFamilyEdges.has(edgeId)) continue;

            addedFamilyEdges.add(edgeId);
            edges.push({
                id: edgeId,
                source: sourceId,
                target: child.id,
                sourceHandle: shareParentRelationship ? "bottom" : "bottom-source",
                targetHandle: "top-target",
                type: "family",
                deletable: false,
            });
        }
    }
}

function createFamilyGraph(tree: FamilyTree): {
    nodes: FamilyNode[];
    edges: Edge[];
} {
    const nodes: FamilyNode[] = tree.allMembers.map(personToNode);
    const edges: Edge[] = [];
    const people = tree.allMembers;

    addPartnerRelationships(people, nodes, edges);
    addParentChildRelationships(tree, edges);

    return { nodes, edges };
}

function getGenerationY(
    node: FamilyNode,
    nodes: FamilyNode[],
    edges: LayoutEdge[],
): number {
    if (node.type !== "union") return node.position.y;

    const partnerEdge = edges.find(
        (edge) =>
            edge.target === node.id &&
            (edge.targetHandle === "left" || edge.targetHandle === "right"),
    );
    const partner = nodes.find((candidate) => candidate.id === partnerEdge?.source);
    return partner?.position.y ?? node.position.y;
}

function updatePersonPositions(tree: FamilyTree, nodes: FamilyNode[]): void {
    for (const node of nodes) {
        if (node.type !== "person") continue;
        const person = tree.members[node.id];
        if (!person) continue;

        person.x = node.position.x;
        person.y = node.position.y;
    }
}

function addPersonToTree(
    tree: FamilyTree,
    parentId: string | null,
    direction: "above" | "below" | "left" | "right",
): void {
    const parent = parentId ? tree.members[parentId] : undefined;
    const person = tree.newPerson();
    person.name = "Name Surname";

    if (!parent) {
        person.x = 0;
        person.y = 0;
        return;
    }

    person.x = parent.x;
    person.y = parent.y;

    if (direction === "above") {
        parent.addParent(person);
        return;
    }

    if (direction === "below") {
        parent.addChild(person);
        return;
    }

    if (parent.partner) {
        tree.removePerson(person);
        return;
    }

    parent.setPartner(person);
}

function connectPeople(tree: FamilyTree, connection: Connection): void {
    const source = tree.members[connection.source];
    const target = tree.members[connection.target];
    if (!source || !target) return;

    if (isPartnerConnection(connection)) {
        source.setPartner(target);
        return;
    }

    if (connection.sourceHandle === "bottom-source") {
        source.addChild(target);
        return;
    }

    target.addChild(source);
}

function createInteractiveNodes(
    nodes: FamilyNode[],
    tree: FamilyTree,
    addPerson: NonNullable<PersonNodeData["onAdd"]>,
    removePerson: NonNullable<PersonNodeData["onRemove"]>,
    renamePerson: NonNullable<PersonNodeData["onRename"]>,
): FamilyNode[] {
    return nodes.map((node) => {
        if (node.type !== "person") return node;

        const person = tree.members[node.id];
        return {
            ...node,
            data: {
                ...node.data,
                partnerName: person?.partner?.name,
                onAdd: addPerson,
                onRemove: removePerson,
                onRename: renamePerson,
            },
        };
    });
}

function processNodeChanges(
    changes: NodeChange[],
    nodes: FamilyNode[],
    tree: FamilyTree,
): NodeChangeResult {
    const removedIds = getRemovedNodeIds(changes);
    if (removedIds.length > 0) {
        removePeople(tree, removedIds);
        return { nodes, removedPeople: true };
    }

    const updatedNodes = applyNodeChanges(changes, nodes) as FamilyNode[];
    const containsPositionChange = changes.some((change) => change.type === "position");
    if (!containsPositionChange) {
        return { nodes: updatedNodes, removedPeople: false };
    }

    updatePersonPositions(tree, updatedNodes);
    const graph = createFamilyGraph(tree);
    return {
        nodes: preserveNodeSelection(graph.nodes, updatedNodes),
        edges: graph.edges,
        removedPeople: false,
    };
}

function getRemovedNodeIds(changes: NodeChange[]): string[] {
    return changes.flatMap((change) => change.type === "remove" ? [change.id] : []);
}

function removePeople(tree: FamilyTree, ids: string[]): void {
    for (const id of ids) {
        const person = tree.members[id];
        if (person) tree.removePerson(person);
    }
}

function renamePersonInTree(tree: FamilyTree, id: string, name: string): boolean {
    const person = tree.members[id];
    if (!person) return false;

    person.name = name;
    return true;
}

function preserveNodeSelection(
    graphNodes: FamilyNode[],
    updatedNodes: FamilyNode[],
): FamilyNode[] {
    return graphNodes.map((node) => {
        const updatedNode = updatedNodes.find((candidate) => candidate.id === node.id);
        if (!updatedNode) return node;
        return { ...node, selected: updatedNode.selected };
    });
}

function isValidFamilyConnection(
    connection: Connection | Edge,
    tree: FamilyTree,
): boolean {
    const source = tree.members[connection.source];
    const target = tree.members[connection.target];
    if (!source || !target) return false;

    if (isPartnerConnection(connection)) {
        return hasAvailablePartner(source, target);
    }

    return isParentChildConnection(connection);
}

function isPartnerConnection(connection: Connection | Edge): boolean {
    const sourceHandle = connection.sourceHandle;
    const targetHandle = connection.targetHandle;
    const connectsLeftToRight = sourceHandle === "left-source" && targetHandle === "right-target";
    const connectsRightToLeft = sourceHandle === "right-source" && targetHandle === "left-target";

    return connectsLeftToRight || connectsRightToLeft;
}

function hasAvailablePartner(first: Person, second: Person): boolean {
    if (first === second) return false;

    const firstCanPartner = !first.partner || first.partner === second;
    const secondCanPartner = !second.partner || second.partner === first;
    return firstCanPartner && secondCanPartner;
}

function isParentChildConnection(connection: Connection | Edge): boolean {
    const connectsParentToChild = connection.sourceHandle === "bottom-source" &&
        connection.targetHandle === "top-target";
    const connectsChildToParent = connection.sourceHandle === "top-source" &&
        connection.targetHandle === "bottom-target";

    return connectsParentToChild || connectsChildToParent;
}

function groupEdgesByGeneration(
    familyEdges: Edge[],
    nodes: FamilyNode[],
    allEdges: Edge[],
): Map<number, Edge[]> {
    const edgesByGeneration = new Map<number, Edge[]>();

    for (const edge of familyEdges) {
        const sourceNode = nodes.find((node) => node.id === edge.source);
        if (!sourceNode) continue;

        const generationY = getGenerationY(sourceNode, nodes, allEdges);
        const generationEdges = edgesByGeneration.get(generationY) ?? [];
        generationEdges.push(edge);
        edgesByGeneration.set(generationY, generationEdges);
    }

    return edgesByGeneration;
}

function groupEdgesBySource(edges: Edge[]): Map<string, Edge[]> {
    const edgesBySource = new Map<string, Edge[]>();

    for (const edge of edges) {
        const sourceEdges = edgesBySource.get(edge.source) ?? [];
        sourceEdges.push(edge);
        edgesBySource.set(edge.source, sourceEdges);
    }

    return edgesBySource;
}

function sortFamiliesByX(
    edgesBySource: Map<string, Edge[]>,
    nodesById: Map<string, FamilyNode>,
): Array<[string, Edge[]]> {
    return Array.from(edgesBySource.entries()).sort(([firstId], [secondId]) => {
        const firstX = nodesById.get(firstId)?.position.x ?? 0;
        const secondX = nodesById.get(secondId)?.position.x ?? 0;
        return firstX - secondX;
    });
}

function getTargetTop(edges: Edge[], nodesById: Map<string, FamilyNode>): number {
    return edges.reduce((highestTop, edge) => {
        const target = nodesById.get(edge.target);
        if (!target) return highestTop;
        return Math.min(highestTop, target.position.y);
    }, Infinity);
}

function getSourceBottom(
    families: Array<[string, Edge[]]>,
    nodesById: Map<string, FamilyNode>,
): number {
    return families.reduce((lowestBottom, [sourceId]) => {
        const source = nodesById.get(sourceId);
        if (!source) return lowestBottom;

        const sourceHeight = source.type === "union" ? UNION_SIZE : NODE_HEIGHT;
        return Math.max(lowestBottom, source.position.y + sourceHeight);
    }, -Infinity);
}

function getFamilyRouteY(
    familyIndex: number,
    familyCount: number,
    sourceBottom: number,
    targetTop: number,
): number {
    const routeFraction = (familyIndex + 1) / (familyCount + 1);
    const routeDistance = targetTop - sourceBottom;
    return sourceBottom + routeDistance * routeFraction;
}

function getChildBarBounds(
    childEdges: Edge[],
    nodesById: Map<string, FamilyNode>,
): { left: number; right: number; orderedEdges: Edge[] } {
    const orderedEdges = [...childEdges].sort((first, second) => {
        const firstChild = nodesById.get(first.target);
        const secondChild = nodesById.get(second.target);
        return (firstChild?.position.x ?? 0) - (secondChild?.position.x ?? 0);
    });
    const firstChild = nodesById.get(orderedEdges[0].target);
    const lastChild = nodesById.get(orderedEdges[orderedEdges.length - 1].target);

    return {
        left: (firstChild?.position.x ?? 0) + NODE_WIDTH / 2,
        right: (lastChild?.position.x ?? 0) + NODE_WIDTH / 2,
        orderedEdges,
    };
}

function addFamilyEdgeLayouts(
    rowEdges: Edge[],
    nodesById: Map<string, FamilyNode>,
    edgeLayouts: Map<string, FamilyEdgeData>,
): void {
    const edgesBySource = groupEdgesBySource(rowEdges);
    const sortedFamilies = sortFamiliesByX(edgesBySource, nodesById);
    const targetTop = getTargetTop(rowEdges, nodesById);
    const sourceBottom = getSourceBottom(sortedFamilies, nodesById);

    sortedFamilies.forEach(([, childEdges], familyIndex) => {
        const routeY = getFamilyRouteY(
            familyIndex,
            sortedFamilies.length,
            sourceBottom,
            targetTop,
        );
        const childBar = getChildBarBounds(childEdges, nodesById);

        childBar.orderedEdges.forEach((edge, childIndex) => {
            edgeLayouts.set(edge.id, {
                routeY,
                childBarLeft: childBar.left,
                childBarRight: childBar.right,
                drawFamilyBranch: childIndex === 0,
            });
        });
    });
}

function getFamilyEdgeLayout(nodes: FamilyNode[], edges: Edge[]): Edge[] {
    const familyEdges = edges.filter((edge) => edge.type === "family");
    const nodesById = new Map(nodes.map((node) => [node.id, node]));
    const edgesByGeneration = groupEdgesByGeneration(familyEdges, nodes, edges);
    const edgeLayouts = new Map<string, FamilyEdgeData>();

    for (const rowEdges of edgesByGeneration.values()) {
        addFamilyEdgeLayouts(rowEdges, nodesById, edgeLayouts);
    }

    return edges.map((edge) => {
        const familyEdgeData = edgeLayouts.get(edge.id);
        if (!familyEdgeData) return edge;
        return { ...edge, data: familyEdgeData };
    });
}

function getFamilyEdgePath(
    sourceX: number,
    sourceY: number,
    targetX: number,
    targetY: number,
    data: FamilyEdgeData | undefined,
): string {
    const routeY = data?.routeY ?? (sourceY + targetY) / 2;
    const childPath = `M ${targetX},${routeY} V ${targetY}`;
    if (!data?.drawFamilyBranch) return childPath;

    const branchLeft = Math.min(sourceX, data.childBarLeft);
    const branchRight = Math.max(sourceX, data.childBarRight);
    const sourcePath = `M ${sourceX},${sourceY} V ${routeY}`;
    const branchPath = `M ${branchLeft},${routeY} H ${branchRight}`;
    return [sourcePath, branchPath, childPath].join(" ");
}

function FamilyEdgeComponent(props: EdgeProps<FamilyEdge>) {
    const path = getFamilyEdgePath(
        props.sourceX,
        props.sourceY,
        props.targetX,
        props.targetY,
        props.data,
    );

    return (
        <BaseEdge
            id={props.id}
            path={path}
            markerEnd={props.markerEnd}
            style={props.style}
        />
    );
}

const actionButtonClass =
    "nodrag absolute flex h-6 w-6 items-center justify-center rounded-full border bg-white text-xs shadow";

function PersonNodeActions({ id, data }: { id: string; data: PersonNodeData }) {
    const [relationshipSide, setRelationshipSide] = useState<"left" | "right" | null>(null);

    const toggleRelationshipSide = (side: "left" | "right") => {
        setRelationshipSide((currentSide) => currentSide === side ? null : side);
    };

    const addPartner = () => {
        if (!relationshipSide) return;

        data.onAdd?.(id, relationshipSide);
        setRelationshipSide(null);
    };

    const menuPosition = relationshipSide === "left" ? "right-4 -translate-x-full" : "left-4";
    const childTitle = data.partnerName ? `Add child with ${data.partnerName}` : "Add child";

    return (
        <>
            <button
                type="button"
                className={`${actionButtonClass} left-1/2 -top-3 -translate-x-1/2`}
                title="Add parent above"
                onClick={() => data.onAdd?.(id, "above")}
            >
                ▲
            </button>
            <button
                type="button"
                className={`${actionButtonClass} -left-3 top-1/2 -translate-y-1/2`}
                disabled={Boolean(data.partnerName)}
                title="Add partner on the left"
                onClick={() => toggleRelationshipSide("left")}
            >
                ◀
            </button>
            <button
                type="button"
                className={`${actionButtonClass} -right-3 top-1/2 -translate-y-1/2`}
                disabled={Boolean(data.partnerName)}
                title="Add partner on the right"
                onClick={() => toggleRelationshipSide("right")}
            >
                ▶
            </button>
            {relationshipSide && (
                <button
                    type="button"
                    className={`nodrag absolute top-1/2 z-10 rounded border bg-white p-2 text-sm shadow ${menuPosition}`}
                    onClick={addPartner}
                >
                    Add partner
                </button>
            )}
            <button
                type="button"
                className={`${actionButtonClass} bottom-[-12px] left-1/2 -translate-x-1/2`}
                title={childTitle}
                onClick={() => data.onAdd?.(id, "below")}
            >
                ▼
            </button>
            <button
                type="button"
                className={`${actionButtonClass} -right-2 -top-2 border-red-200 bg-red-50 text-red-600`}
                title="Remove person"
                onClick={() => data.onRemove?.(id)}
            >
                ✕
            </button>
        </>
    );
}

function PersonNodeHandles() {
    return (
        <>
            <Handle type="target" position={Position.Top} id="top-target" className="opacity-0" />
            <Handle type="source" position={Position.Top} id="top-source" className="opacity-0" />
            <Handle
                type="target"
                position={Position.Bottom}
                id="bottom-target"
                className="opacity-0"
            />
            <Handle
                type="source"
                position={Position.Bottom}
                id="bottom-source"
                className="opacity-0"
            />
            <Handle
                type="target"
                position={Position.Left}
                id="left-target"
                className="opacity-0"
            />
            <Handle
                type="source"
                position={Position.Left}
                id="left-source"
                className="opacity-0"
            />
            <Handle
                type="target"
                position={Position.Right}
                id="right-target"
                className="opacity-0"
            />
            <Handle
                type="source"
                position={Position.Right}
                id="right-source"
                className="opacity-0"
            />
        </>
    );
}

function PersonNodeComponent({ id, data, selected }: NodeProps<PersonNode>) {
    const borderStyle = selected
        ? "border-2 border-sky-600 shadow-md"
        : "border border-slate-300 shadow-sm";

    return (
        <div
            className={`relative flex h-14 w-[188px] items-center justify-center rounded-xl bg-white px-4 ${borderStyle}`}
        >
            {selected && <PersonNodeActions id={id} data={data} />}
            <input
                className="nodrag w-full min-w-0 border-0 bg-transparent text-center text-sm font-semibold outline-none"
                aria-label="Person name"
                value={data.label}
                onChange={(event) => data.onRename?.(id, event.target.value)}
            />
            <PersonNodeHandles />
        </div>
    );
}

function UnionNodeComponent() {
    return (
        <div className="relative h-[10px] w-[10px] rounded-full border-2 border-white bg-sky-600 shadow">
            <Handle type="target" position={Position.Left} id="left" className="opacity-0" />
            <Handle type="target" position={Position.Right} id="right" className="opacity-0" />
            <Handle type="source" position={Position.Bottom} id="bottom" className="opacity-0" />
            <Handle type="target" position={Position.Top} id="top" className="opacity-0" />
        </div>
    );
}

function ControlButton(props: React.ComponentPropsWithRef<"button">) {
    props.type ??= "button";

    return (
        <button
            className="mx-1 rounded bg-gray-200 px-2 py-1 hover:bg-gray-300 active:bg-gray-400"
            {...props}
        />
    );
}

export function FamilyTreeView(
    props: {
        tree: FamilyTree;
        onSave: () => Promise<void>;
        onChange: () => void;
        onSelectPerson: (id: string | null) => void;
        onShowDetail: (id: string) => void;
    },
) {
    const [initialGraph] = useState(() => createFamilyGraph(props.tree));
    const [nodes, setNodes] = useState<FamilyNode[]>(initialGraph.nodes);
    const [edges, setEdges] = useState<Edge[]>(initialGraph.edges);
    const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
    const { tree, onChange, onSelectPerson } = props;
    const nodeTypes = useMemo(
        () => ({ person: PersonNodeComponent, union: UnionNodeComponent }),
        [],
    );
    const edgeTypes = useMemo(() => ({ family: FamilyEdgeComponent }), []);

    const refreshGraph = useCallback(() => {
        const graph = createFamilyGraph(props.tree);
        setNodes(graph.nodes);
        setEdges(graph.edges);
    }, [props.tree]);

    const addPerson = useCallback((
        parentId: string | null,
        direction: "above" | "below" | "left" | "right",
    ) => {
        addPersonToTree(tree, parentId, direction);
        refreshGraph();
        onChange();
    }, [tree, onChange, refreshGraph]);

    const removePerson = useCallback((id: string) => {
        const person = tree.members[id];
        if (!person) return;

        tree.removePerson(person);
        refreshGraph();
        if (selectedPersonId === id) {
            setSelectedPersonId(null);
            onSelectPerson(null);
        }
        onChange();
    }, [tree, onChange, onSelectPerson, refreshGraph, selectedPersonId]);

    const renamePerson = useCallback((id: string, name: string) => {
        if (!renamePersonInTree(tree, id, name)) return;
        setNodes((currentNodes) =>
            currentNodes.map((node) =>
                node.id === id && node.type === "person"
                    ? { ...node, data: { ...node.data, label: name } }
                    : node
            )
        );
        onChange();
    }, [tree, onChange]);

    const flowNodes = useMemo(
        () => createInteractiveNodes(nodes, props.tree, addPerson, removePerson, renamePerson),
        [nodes, props.tree, addPerson, removePerson, renamePerson],
    );

    const flowEdges = useMemo(
        () => getFamilyEdgeLayout(flowNodes, edges),
        [flowNodes, edges],
    );

    const onNodesChange = useCallback((changes: NodeChange[]) => {
        const result = processNodeChanges(changes, nodes, tree);
        if (result.removedPeople) {
            refreshGraph();
            if (
                selectedPersonId &&
                changes.some((change) => change.type === "remove" && change.id === selectedPersonId)
            ) {
                setSelectedPersonId(null);
                onSelectPerson(null);
            }
            onChange();
            return;
        }

        setNodes(result.nodes);
        if (result.edges) setEdges(result.edges);
        if (changes.some((change) => change.type === "position")) onChange();
    }, [nodes, tree, onChange, onSelectPerson, refreshGraph, selectedPersonId]);

    const onEdgesChange = useCallback((changes: EdgeChange[]) => {
        setEdges((currentEdges) => applyEdgeChanges(changes, currentEdges));
    }, []);

    const onConnect = useCallback((connection: Connection) => {
        if (!isValidFamilyConnection(connection, tree)) return;

        connectPeople(tree, connection);
        refreshGraph();
        onChange();
    }, [tree, onChange, refreshGraph]);

    const isValidConnection = useCallback(
        (connection: Connection | Edge) => isValidFamilyConnection(connection, tree),
        [tree],
    );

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
                isValidConnection={isValidConnection}
                onNodeClick={(_, node) => {
                    if (node.type !== "person") return;
                    setSelectedPersonId(node.id);
                    props.onSelectPerson(node.id);
                }}
                onPaneClick={() => {
                    setSelectedPersonId(null);
                    props.onSelectPerson(null);
                }}
                onNodeDoubleClick={(_, node) => {
                    if (node.type === "person") props.onShowDetail(node.id);
                }}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                fitView
            >
                <Background />
                <Controls />
                <MiniMap />
            </ReactFlow>

            <span className="absolute left-0 top-0 m-4">
                <ControlButton onClick={addRootPerson}>Add Person</ControlButton>
                <ControlButton onClick={() => void props.onSave()}>Save now</ControlButton>
                {hasPeople && selectedPersonId && props.tree.members[selectedPersonId] && (
                    <ControlButton onClick={() => props.onShowDetail(selectedPersonId)}>
                        Open Profile
                    </ControlButton>
                )}
            </span>
        </>
    );
}

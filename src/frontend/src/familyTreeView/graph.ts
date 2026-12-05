// Author: Frederik Karl Heck, xheckfr00

// Contains main graph logic for creating and updating nodes/edges.

import { applyNodeChanges, Connection, Edge, NodeChange } from "@xyflow/react";

import { FamilyTree, Person } from "../model/familyTree.ts";

import {
    FamilyNode,
    NODE_HEIGHT,
    NODE_WIDTH,
    NodeChangeResult,
    PersonNode,
    PersonNodeData,
    UNION_SIZE,
    UnionNode,
} from "./types.ts";

function personToNode(person: Person): PersonNode {
    return {
        id: person.id,
        type: "person",
        data: {
            label: person.name,
            birthLabel: person.birthDate?.getUTCFullYear().toString(),
            deathLabel: person.deathDate?.getUTCFullYear().toString(),
            birthDateValue: person.birthDate?.toISOString().slice(0, 10) ?? "",
            deathDateValue: person.deathDate?.toISOString().slice(0, 10) ?? "",
            parentCount: person.parents.size,
            profilePictureUrl: person.getProfilePictureUrl(),
        },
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

export function createFamilyGraph(tree: FamilyTree): {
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

function updatePersonPositions(tree: FamilyTree, nodes: FamilyNode[]): void {
    for (const node of nodes) {
        if (node.type !== "person") continue;
        const person = tree.members[node.id];
        if (!person) continue;

        person.x = node.position.x;
        person.y = node.position.y;
    }
}

function getNewPersonPosition(
    person: Person,
    direction: "above" | "below" | "left" | "right",
): { x: number; y: number } {
    const [dx, dy] = [NODE_WIDTH * 2, NODE_HEIGHT * 2];

    switch (direction) {
        case "above":
            return { x: person.x, y: person.y - dy };
        case "below":
            return { x: person.x, y: person.y + dy };
        case "left":
            return { x: person.x - dx, y: person.y };
        case "right":
            return { x: person.x + dx, y: person.y };
    }
}

function arrangeChildren(parent: Person): void {
    const children = [...parent.children].sort((first, second) =>
        first.x - second.x || first.id.localeCompare(second.id)
    );
    const groups: { first: Person; second: Person | null; x: number }[] = [];
    const arranged = new Set<Person>();

    for (const child of children) {
        if (arranged.has(child)) continue;

        const partner = child.partner;
        const first = partner && partner.x < child.x ? partner : child;
        const second = partner && partner !== child ? (first === child ? partner : child) : null;
        groups.push({ first, second, x: Math.min(child.x, partner?.x ?? child.x) });
        arranged.add(child);
        if (second && parent.children.has(second)) arranged.add(second);
    }

    groups.sort((first, second) =>
        first.x - second.x || first.first.id.localeCompare(second.first.id)
    );

    const groupSpacing = 32;
    const groupWidths = groups.map(({ second }) => second ? NODE_WIDTH * 3 : NODE_WIDTH);
    const totalWidth = groupWidths.reduce((sum, width) => sum + width, 0) +
        Math.max(0, groups.length - 1) * groupSpacing;
    const parentCenterX = parent.partner
        ? (parent.x + parent.partner.x + NODE_WIDTH) / 2
        : parent.x + NODE_WIDTH / 2;
    const childY = parent.y + NODE_HEIGHT * 2;
    let nextX = parentCenterX - totalWidth / 2;

    groups.forEach(({ first, second }, index) => {
        first.x = nextX;
        first.y = childY;
        if (second) {
            second.x = nextX + NODE_WIDTH * 2;
            second.y = childY;
        }
        nextX += groupWidths[index] + groupSpacing;
    });
}

function arrangePartnerFamily(person: Person): void {
    const parents = new Set([...person.parents, ...(person.partner?.parents ?? [])]);
    for (const parent of parents) {
        arrangeChildren(parent);
    }
}

function arrangeParents(child: Person): void {
    const parents = [...child.parents].sort((first, second) =>
        first.x - second.x || first.id.localeCompare(second.id)
    );
    const spacing = NODE_WIDTH + 32;
    const childCenterX = child.x + NODE_WIDTH / 2;
    const firstParentX = childCenterX - NODE_WIDTH / 2 -
        ((parents.length - 1) * spacing) / 2;
    const parentY = child.y - NODE_HEIGHT * 2;

    parents.forEach((parent, index) => {
        parent.x = firstParentX + index * spacing;
        parent.y = parentY;
    });
}

export function addPersonToTree(
    tree: FamilyTree,
    personId: string | null,
    direction: "above" | "below" | "left" | "right",
): void {
    const person = personId ? tree.members[personId] : undefined;
    const newPerson = tree.newPerson();
    newPerson.name = "Name Surname";

    if (!person) {
        newPerson.x = 0;
        newPerson.y = 0;
        return;
    }

    ({ x: newPerson.x, y: newPerson.y } = getNewPersonPosition(person, direction));

    if (direction === "above") {
        if (!person.addParent(newPerson)) {
            tree.removePerson(newPerson);
        } else if (person.parents.size === 2) {
            arrangeParents(person);
        }
        return;
    }

    if (direction === "below") {
        if (!person.addChild(newPerson)) {
            tree.removePerson(newPerson);
            return;
        }
        arrangeChildren(person);
        return;
    }

    if (person.partner) {
        tree.removePerson(newPerson);
        return;
    }

    person.setPartner(newPerson);
    arrangePartnerFamily(person);
}

function isPartnerConnection(connection: Connection | Edge): boolean {
    const sourceHandle = connection.sourceHandle;
    const targetHandle = connection.targetHandle;
    const connectsLeftToRight = sourceHandle === "left-source" && targetHandle === "right-target";
    const connectsRightToLeft = sourceHandle === "right-source" && targetHandle === "left-target";

    return connectsLeftToRight || connectsRightToLeft;
}

export function connectPeople(tree: FamilyTree, connection: Connection): void {
    const source = tree.members[connection.source];
    const target = tree.members[connection.target];
    if (!source || !target) return;

    if (isPartnerConnection(connection)) {
        source.setPartner(target);
        arrangePartnerFamily(source);
        arrangePartnerFamily(target);
        return;
    }

    if (connection.sourceHandle === "bottom-source") {
        source.addChild(target);
        return;
    }

    target.addChild(source);
}

export function createInteractiveNodes(
    nodes: FamilyNode[],
    tree: FamilyTree,
    addPerson: NonNullable<PersonNodeData["onAdd"]>,
    removePerson: NonNullable<PersonNodeData["onRemove"]>,
    renamePerson: NonNullable<PersonNodeData["onRename"]>,
    setPersonDate: NonNullable<PersonNodeData["onSetDate"]>,
    uploadProfile: NonNullable<PersonNodeData["onUploadProfile"]>,
    showDetail: NonNullable<PersonNodeData["onShowDetail"]>,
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
                onSetDate: setPersonDate,
                onUploadProfile: uploadProfile,
                onShowDetail: showDetail,
            },
        };
    });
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

function constrainVerticalPositions(
    nodes: FamilyNode[],
    originalNodes: FamilyNode[],
    changedIds: Set<string>,
    tree: FamilyTree,
): void {
    const nodesById = new Map(nodes.map((node) => [node.id, node]));
    const originalNodesById = new Map(originalNodes.map((node) => [node.id, node]));

    for (const id of changedIds) {
        const node = nodesById.get(id);
        const originalNode = originalNodesById.get(id);
        const person = tree.members[id];
        if (node?.type !== "person" || originalNode?.type !== "person" || !person) continue;

        let minY = -Infinity;
        let maxY = Infinity;
        for (const parent of person.parents) {
            const parentNode = nodesById.get(parent.id);
            if (parentNode) minY = Math.max(minY, parentNode.position.y + NODE_HEIGHT);
        }
        for (const child of person.children) {
            const childNode = nodesById.get(child.id);
            if (childNode) maxY = Math.min(maxY, childNode.position.y - NODE_HEIGHT);
        }

        if (minY > maxY) {
            node.position = originalNode.position;
            continue;
        }

        node.position = {
            ...node.position,
            y: Math.max(minY, Math.min(maxY, node.position.y)),
        };
    }
}

export function processNodeChanges(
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
    const positionChanges = changes.filter((change) => change.type === "position");
    if (positionChanges.length === 0) {
        return { nodes: updatedNodes, removedPeople: false };
    }

    constrainVerticalPositions(
        updatedNodes,
        nodes,
        new Set(positionChanges.map((change) => change.id)),
        tree,
    );
    updatePersonPositions(tree, updatedNodes);
    const graph = createFamilyGraph(tree);
    return {
        nodes: preserveNodeSelection(graph.nodes, updatedNodes),
        edges: graph.edges,
        removedPeople: false,
    };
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

export function isValidFamilyConnection(
    connection: Connection | Edge,
    tree: FamilyTree,
): boolean {
    const source = tree.members[connection.source];
    const target = tree.members[connection.target];
    if (!source || !target) return false;

    if (isPartnerConnection(connection)) {
        return hasAvailablePartner(source, target);
    }

    if (!isParentChildConnection(connection)) return false;

    return connection.sourceHandle === "bottom-source"
        ? target.canAddParent(source)
        : source.canAddParent(target);
}

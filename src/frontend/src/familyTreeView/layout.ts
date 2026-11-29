// Author: Frederik Karl Heck, xheckfr00

// Calculates family relationship edges.

import { Edge } from "@xyflow/react";
import {
    FamilyEdgeData,
    FamilyNode,
    LayoutEdge,
    NODE_HEIGHT,
    NODE_WIDTH,
    UNION_SIZE,
} from "./types.ts";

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

export function getFamilyEdgeLayout(nodes: FamilyNode[], edges: Edge[]): Edge[] {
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

export function getFamilyEdgePath(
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

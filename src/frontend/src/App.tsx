import React, { useCallback, useMemo, useState } from "react";
import {
    applyEdgeChanges,
    applyNodeChanges,
    Background,
    BaseEdge,
    Controls,
    Handle,
    MiniMap,
    Position,
    ReactFlow,
} from "@xyflow/react";
import type { Edge, EdgeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
    MemberProfilePanel,
    type MemberAlbum,
    type ProfilePerson,
    type ProfileRelationGroup,
} from "./MemberProfilePanel";

const MEMBER_NODE_WIDTH = 188;
const MEMBER_NODE_HEIGHT = 56;
const UNION_NODE_SIZE = 10;
const GENERATION_GAP = 220;
const HORIZONTAL_GAP = 52;

const isRelationshipSideOccupied = (
    nodeId: string,
    side: "left" | "right",
    edges: Edge[],
): boolean => {
    const sourceHandle = side === "left" ? "left-source" : "right-source";
    return edges.some(
        (edge) => edge.source === nodeId && edge.sourceHandle === sourceHandle,
    );
};

type FamilyEdgeData = {
    routeY: number;
    childBarLeft: number;
    childBarRight: number;
    drawFamilyBranch: boolean;
};
type FamilyEdgeType = Edge<FamilyEdgeData, "family">;

type LayoutNode = {
    id: string;
    type?: string;
    position: { x: number; y: number };
    data?: Record<string, unknown>;
};

type LayoutEdge = {
    source: string;
    target: string;
    sourceHandle?: string | null;
    targetHandle?: string | null;
};

const FamilyEdge = ({
    id,
    sourceX,
    sourceY,
    targetX,
    targetY,
    data,
    markerEnd,
    style,
}: EdgeProps<FamilyEdgeType>) => {
    const routeY = data?.routeY ?? (sourceY + targetY) / 2;
    const pathParts: string[] = [];
    if (data?.drawFamilyBranch) {
        const branchStart = Math.min(sourceX, data.childBarLeft);
        const branchEnd = Math.max(sourceX, data.childBarRight);
        pathParts.push(
            `M ${sourceX},${sourceY} V ${routeY}`,
            `M ${branchStart},${routeY} H ${branchEnd}`,
        );
    }
    pathParts.push(`M ${targetX},${routeY} V ${targetY}`);

    return <BaseEdge id={id} path={pathParts.join(" ")} markerEnd={markerEnd} style={style} />;
};

const layoutFamilyGeneration = <TNode extends LayoutNode>(
    nodes: TNode[],
    edges: LayoutEdge[],
    generationY: number,
): TNode[] => {
    const nodesById = new Map<string, TNode>(
        nodes.map((node) => [node.id, node]),
    );
    const getGenerationY = (node: LayoutNode): number => {
        if (node.type !== "union") return node.position.y;
        const partnerEdge = edges.find(
            (edge) =>
                edge.target === node.id &&
                (edge.targetHandle === "left" || edge.targetHandle === "right"),
        );
        const partner = partnerEdge ? nodesById.get(partnerEdge.source) : undefined;
        return (
            partner?.position.y ??
            node.position.y - (MEMBER_NODE_HEIGHT - UNION_NODE_SIZE) / 2
        );
    };
    const familyChildren = new Map<string, string[]>();

    edges.forEach((edge) => {
        if (
            edge.sourceHandle !== "bottom" &&
            edge.sourceHandle !== "bottom-source"
        ) {
            return;
        }
        const source = nodesById.get(edge.source);
        const child = nodesById.get(edge.target);
        if (
            !source ||
            !child ||
            child.type !== "custom" ||
            Math.abs(getGenerationY(source) - generationY) > 1
        ) {
            return;
        }

        const children = familyChildren.get(source.id) ?? [];
        if (!children.includes(child.id)) children.push(child.id);
        familyChildren.set(source.id, children);
    });

    const families = Array.from(familyChildren, ([sourceId, childIds]) => {
        const source = nodesById.get(sourceId);
        if (!source) return null;
        return {
            sourceId,
            childIds,
            centerX:
                source.position.x +
                (source.type === "union" ? UNION_NODE_SIZE : MEMBER_NODE_WIDTH) / 2,
            width:
                childIds.length * MEMBER_NODE_WIDTH +
                (childIds.length - 1) * HORIZONTAL_GAP,
        };
    })
        .filter((family) => family !== null)
        .sort((first, second) => first.centerX - second.centerX);

    if (!families.length) return nodes;

    const childPositions = new Map<string, { x: number; y: number }>();
    const placedFamilyRanges: Array<{ left: number; right: number }> = [];
    const positionedChildIds = new Set(families.flatMap((family) => family.childIds));
    const rowY = generationY + GENERATION_GAP;
    const occupiedRanges = nodes
        .filter(
            (node) =>
                node.type === "custom" &&
                Math.abs(node.position.y - rowY) <= 1 &&
                !positionedChildIds.has(node.id),
        )
        .map((node) => ({
            left: node.position.x,
            right: node.position.x + MEMBER_NODE_WIDTH,
        }));
    const familyGap = MEMBER_NODE_WIDTH + HORIZONTAL_GAP;

    families.forEach((family) => {
        let familyLeft = family.centerX - family.width / 2;
        while (
            [...occupiedRanges, ...placedFamilyRanges].some(
                (range) =>
                    familyLeft < range.right + familyGap &&
                    familyLeft + family.width + familyGap > range.left,
            )
        ) {
            const blockingRanges = [...occupiedRanges, ...placedFamilyRanges].filter(
                (range) =>
                    familyLeft < range.right + familyGap &&
                    familyLeft + family.width + familyGap > range.left,
            );
            familyLeft = Math.max(...blockingRanges.map((range) => range.right)) + familyGap;
        }

        family.childIds.forEach((childId, index) => {
            childPositions.set(childId, {
                x: familyLeft + index * (MEMBER_NODE_WIDTH + HORIZONTAL_GAP),
                y: rowY,
            });
        });
        placedFamilyRanges.push({
            left: familyLeft,
            right: familyLeft + family.width,
        });
    });

    return nodes.map((node): TNode => {
        const position = childPositions.get(node.id);
        return position ? { ...node, position } : node;
    });
};

const layoutFamilyTree = <TNode extends LayoutNode>(
    nodes: TNode[],
    edges: LayoutEdge[],
    startGenerationY: number,
): TNode[] => {
    const generationRows = [
        ...new Set(
            nodes
                .filter(
                    (node) =>
                        node.type === "custom" &&
                        node.position.y >= startGenerationY,
                )
                .map((node) => node.position.y),
        ),
    ].sort((first, second) => first - second);

    return generationRows.reduce(
        (layoutNodes, generationY) =>
            layoutFamilyGeneration(layoutNodes, edges, generationY),
        nodes,
    );
};

const getProfileRelations = (
    memberId: string,
    nodes: Array<{ id: string; type?: string; data?: { label?: string } }>,
    edges: Edge[],
): ProfileRelationGroup[] => {
    const isKnownMember = (
        person: { id: string; label: string } | undefined,
    ): person is { id: string; label: string } => person !== undefined;
    const members = new Map(
        nodes
            .filter((node) => node.type === "custom")
            .map((node) => [
                node.id,
                { id: node.id, label: node.data?.label ?? "Unnamed member" },
            ]),
    );
    const partnerEdges = edges.filter(
        (edge) =>
            edge.targetHandle === "left" || edge.targetHandle === "right",
    );
    const unionIds = new Set(
        partnerEdges
            .filter((edge) => edge.source === memberId)
            .map((edge) => edge.target),
    );
    const partners = partnerEdges
        .filter((edge) => unionIds.has(edge.target) && edge.source !== memberId)
        .map((edge) => members.get(edge.source))
        .filter(isKnownMember);

    const coParents = edges
        .filter(
            (edge) =>
                (edge.source === memberId || edge.target === memberId) &&
                (edge.sourceHandle === "left-source" ||
                    edge.sourceHandle === "right-source") &&
                members.has(edge.source === memberId ? edge.target : edge.source),
        )
        .map((edge) =>
            members.get(edge.source === memberId ? edge.target : edge.source),
        )
        .filter(isKnownMember);

    const familyEdges = edges.filter(
        (edge) =>
            edge.type === "family" &&
            (edge.sourceHandle === "bottom" ||
                edge.sourceHandle === "bottom-source"),
    );
    const parents = familyEdges
        .filter((edge) => edge.target === memberId)
        .flatMap((edge) =>
            nodes.find((node) => node.id === edge.source)?.type === "union"
                ? partnerEdges
                      .filter((partnerEdge) => partnerEdge.target === edge.source)
                      .map((partnerEdge) => members.get(partnerEdge.source))
                : [members.get(edge.source)],
        )
        .filter(
            (person): person is { id: string; label: string } =>
                isKnownMember(person) && person.id !== memberId,
        );
    const children = familyEdges
        .filter(
            (edge) =>
                edge.source === memberId || unionIds.has(edge.source),
        )
        .map((edge) => members.get(edge.target))
        .filter(isKnownMember);

    const uniquePeople = (people: Array<{ id: string; label: string }>) =>
        Array.from(new Map(people.map((person) => [person.id, person])).values());

    return [
        { label: "Parents", people: uniquePeople(parents) },
        { label: "Partners", people: uniquePeople(partners) },
        { label: "Co-parents", people: uniquePeople(coParents) },
        { label: "Children", people: uniquePeople(children) },
    ];
};

const floatingBtnClass =
    "nodrag absolute z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-slate-600 bg-white text-[11px] text-slate-800 shadow-[0_2px_6px_rgba(0,0,0,0.15)] transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-[0.45]";
const relationshipChoiceClass =
    "nodrag nopan block w-full cursor-pointer rounded-md border-0 bg-white p-2 text-left text-[13px] text-slate-800 hover:bg-slate-100";

// 1. Custom Person Node Component
const CustomNode = ({ id, data, selected }) => {
    const [showRelationshipChoices, setShowRelationshipChoices] = useState(false);
    const [relationshipActionSide, setRelationshipActionSide] = useState(null);

    return (
        <div
            className={`relative box-border flex h-[56px] w-[188px] items-center justify-center overflow-visible rounded-xl bg-white px-[18px] py-[14px] ${
                selected
                    ? "border-2 border-sky-600 shadow-[0_0_0_3px_rgba(66,153,225,0.3),0_4px_12px_rgba(0,0,0,0.1)]"
                    : "border border-slate-300 shadow-[0_2px_8px_rgba(0,0,0,0.06)]"
            }`}
        >
            {/* --- FLOATING ACTION BUTTONS (Visible when selected) --- */}
            {selected && (
                <>
                    {/* Top (Add Parent Above) */}
                    <button
                        className={`${floatingBtnClass} left-1/2 top-[-13px] -translate-x-1/2`}
                        onClick={() => data.onAddNode(id, "above")}
                        title="Add Parent / Ancestor Above"
                    >
                        ▲
                    </button>

                    {/* Left (Add relationship) */}
                    <button
                        className={`${floatingBtnClass} left-[-13px] top-1/2 -translate-y-1/2`}
                        disabled={data.occupiedSides.left}
                        onClick={() =>
                            setRelationshipActionSide((side) =>
                                side === "left" ? null : "left",
                            )
                        }
                        title={
                            data.occupiedSides.left
                                ? "This member already has a relationship on the left"
                                : "Add partner or co-parent on the left"
                        }
                    >
                        ◄
                    </button>

                    {/* Right (Add relationship) */}
                    <button
                        className={`${floatingBtnClass} right-[-13px] top-1/2 -translate-y-1/2`}
                        disabled={data.occupiedSides.right}
                        onClick={() =>
                            setRelationshipActionSide((side) =>
                                side === "right" ? null : "right",
                            )
                        }
                        title={
                            data.occupiedSides.right
                                ? "This member already has a relationship on the right"
                                : "Add partner or co-parent on the right"
                        }
                    >
                        ►
                    </button>

                    {relationshipActionSide && (
                        <div
                            className={`nodrag nopan absolute top-1/2 z-20 w-[190px] -translate-y-1/2 rounded-[10px] border border-slate-300 bg-white p-2 shadow-[0_4px_14px_rgba(0,0,0,0.15)] ${
                                relationshipActionSide === "left"
                                    ? "right-[18px] -translate-x-full"
                                    : "left-[18px]"
                            }`}
                        >
                            <div
                                className="px-2 pb-2 pt-1 text-xs font-semibold text-slate-500"
                            >
                                Add on the {relationshipActionSide}
                            </div>
                            <button
                                onClick={() => {
                                    data.onAddNode(
                                        id,
                                        relationshipActionSide,
                                        undefined,
                                        "partner",
                                    );
                                    setRelationshipActionSide(null);
                                }}
                                className={relationshipChoiceClass}
                            >
                                Partner (solid line)
                            </button>
                            <button
                                onClick={() => {
                                    data.onAddNode(
                                        id,
                                        relationshipActionSide,
                                        undefined,
                                        "coparent",
                                    );
                                    setRelationshipActionSide(null);
                                }}
                                className={relationshipChoiceClass}
                            >
                                Co-parent (dashed line)
                            </button>
                        </div>
                    )}

                    {/* Bottom (Add Child Below) */}
                    <button
                        className={`${floatingBtnClass} bottom-[-13px] left-1/2 -translate-x-1/2`}
                        onClick={() => {
                            if (data.relationships.length > 1) {
                                setShowRelationshipChoices((show) => !show);
                            } else {
                                data.onAddNode(id, "below");
                            }
                        }}
                        title={
                            data.relationships.length > 1
                                ? "Choose which relationship to add a child to"
                                : "Add Child Below"
                        }
                    >
                        ▼
                    </button>

                    {showRelationshipChoices && data.relationships.length > 1 && (
                        <div
                            className="nodrag nopan absolute left-1/2 top-[calc(100%_+_18px)] z-20 min-w-[220px] -translate-x-1/2 rounded-[10px] border border-slate-300 bg-white p-2 shadow-[0_4px_14px_rgba(0,0,0,0.15)]"
                        >
                            <div
                                className="px-2 pb-2 pt-1 text-xs font-semibold text-slate-500"
                            >
                                Add child with
                            </div>
                            {data.relationships.map((relationship) => (
                                <button
                                    key={relationship.unionId}
                                    onClick={() => {
                                        data.onAddNode(id, "below", relationship.unionId);
                                        setShowRelationshipChoices(false);
                                    }}
                                    className={relationshipChoiceClass}
                                >
                                    {relationship.partnerLabel}
                                </button>
                            ))}
                            <button
                                onClick={() => {
                                    data.onAddNode(id, "below", null);
                                    setShowRelationshipChoices(false);
                                }}
                                className={relationshipChoiceClass}
                            >
                                No partner
                            </button>
                        </div>
                    )}

                    {/* Top-Right (Delete Member) */}
                    <button
                        className={`${floatingBtnClass} right-[-10px] top-[-10px] border-red-200 bg-red-50 text-red-600 hover:bg-red-100`}
                        onClick={() => data.onRemove(id)}
                        title="Remove Member"
                    >
                        ✕
                    </button>
                </>
            )}

            {/* --- NODE INPUT FIELD --- */}
            {data.profilePicture && (
                <img
                    src={data.profilePicture}
                    alt=""
                    className="h-[30px] w-[30px] shrink-0 rounded-full object-cover"
                />
            )}
            <button
                className="nodrag absolute bottom-1 right-1 z-[2] h-[18px] w-[18px] cursor-pointer rounded-full border border-slate-300 bg-white p-0 text-[11px] leading-4 text-slate-600"
                type="button"
                aria-label={`Open ${data.label}'s profile`}
                title="Open profile"
                onClick={(event) => {
                    event.stopPropagation();
                    data.onOpenProfile(id);
                }}
            >
                i
            </button>
            <input
                className={`nodrag min-w-0 flex-1 border-0 bg-transparent text-center text-sm font-semibold text-slate-800 outline-none ${
                    data.profilePicture ? "" : "w-full"
                }`}
                type="text"
                value={data.label}
                onChange={(e) => data.onRename(id, e.target.value)}
            />

            {/* Connection Handles */}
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
        </div>
    );
};

// 2. Union Node Component (Branching dot between partners)
const UnionNode = () => (
    <div
        className="relative box-border h-[10px] w-[10px] rounded-full border-2 border-white bg-sky-600 shadow-[0_0_0_2px_#3182ce]"
    >
        <Handle type="target" position={Position.Left} id="left" className="opacity-0" />
        <Handle type="target" position={Position.Right} id="right" className="opacity-0" />
        <Handle type="source" position={Position.Bottom} id="bottom" className="opacity-0" />
        <Handle type="target" position={Position.Top} id="top" className="opacity-0" />
    </div>
);

export function App() {
    const nodeTypes = useMemo(() => ({ custom: CustomNode, union: UnionNode }), []);
    const edgeTypes = useMemo(() => ({ family: FamilyEdge }), []);

    const [nodes, setNodes] = useState([
        {
            id: "1",
            type: "custom",
            position: { x: 500, y: 300 },
            data: { label: "Member 1" },
        },
    ]);
    const [edges, setEdges] = useState([]);
    const [profiles, setProfiles] = useState<
        Record<
            string,
            { profilePicture?: string; description?: string; albums: MemberAlbum[] }
        >
    >({});
    const [profileMemberId, setProfileMemberId] = useState<string | null>(null);

    const getUnionNodesForParent = useCallback((parentId, currentNodes, currentEdges) => {
        const parentEdges = currentEdges.filter(
            (e) =>
                (e.source === parentId || e.target === parentId) &&
                (e.sourceHandle === "left-source" ||
                    e.sourceHandle === "right-source" ||
                    e.targetHandle === "left" ||
                    e.targetHandle === "right"),
        );

        const unions = [];
        for (const edge of parentEdges) {
            const otherId = edge.source === parentId ? edge.target : edge.source;
            const targetNode = currentNodes.find((n) => n.id === otherId);
            if (targetNode?.type === "union" && !unions.some((union) => union.id === targetNode.id)) {
                unions.push(targetNode);
            }
        }
        return unions;
    }, []);

    const addNode = useCallback(
        (parentId, direction, selectedUnionId, relationshipType = "partner") => {
            if (
                (direction === "left" || direction === "right") &&
                isRelationshipSideOccupied(parentId, direction, edges)
            ) {
                return;
            }

            const newNodeId = `n_${Date.now()}`;
            const unionNodeId = `union_${Date.now()}`;

            setNodes((prevNodes) => {
                const parentNode = prevNodes.find((n) => n.id === parentId);
                if (!parentNode) return prevNodes;

                let newX = parentNode.position.x;
                let newY = parentNode.position.y;
                const unions = getUnionNodesForParent(parentId, prevNodes, edges);

                switch (direction) {
                    case "above":
                        newY -= GENERATION_GAP;
                        break;
                    case "below":
                        newY += GENERATION_GAP;
                        break;
                    case "left":
                        newX -=
                            (unions.filter((union) => union.position.x < parentNode.position.x).length +
                                1) *
                            (MEMBER_NODE_WIDTH + HORIZONTAL_GAP);
                        break;
                    case "right":
                        newX +=
                            (unions.filter((union) => union.position.x > parentNode.position.x).length +
                                1) *
                            (MEMBER_NODE_WIDTH + HORIZONTAL_GAP);
                        break;
                    default:
                        break;
                }

                if (direction === "left" || direction === "right") {
                    const directionSign = direction === "left" ? -1 : 1;
                    const step = MEMBER_NODE_WIDTH + HORIZONTAL_GAP;
                    while (
                        prevNodes.some(
                            (node) =>
                                node.type === "custom" &&
                                Math.abs(node.position.y - newY) < 1 &&
                                newX < node.position.x + MEMBER_NODE_WIDTH + HORIZONTAL_GAP &&
                                newX + MEMBER_NODE_WIDTH + HORIZONTAL_GAP > node.position.x,
                        )
                    ) {
                        newX += directionSign * step;
                    }
                }

                const newNode = {
                    id: newNodeId,
                    type: "custom",
                    position: { x: newX, y: newY },
                    data: { label: "New Member" },
                };

                let updatedNodes = [...prevNodes, newNode];

                // Give each added partner their own relationship point.
                if (
                    (direction === "left" || direction === "right") &&
                    relationshipType === "partner"
                ) {
                    const unionNode = {
                        id: unionNodeId,
                        type: "union",
                        position: {
                            x:
                                (parentNode.position.x + newX + MEMBER_NODE_WIDTH) / 2 -
                                UNION_NODE_SIZE / 2,
                            y:
                                parentNode.position.y +
                                (MEMBER_NODE_HEIGHT - UNION_NODE_SIZE) / 2,
                        },
                        data: {},
                    };
                    updatedNodes.push(unionNode);

                    if (unions.length === 0) {
                        const reroutedEdges = edges.map((edge) =>
                            edge.source === parentId &&
                            edge.sourceHandle === "bottom-source"
                                ? {
                                      ...edge,
                                      source: unionNodeId,
                                      sourceHandle: "bottom",
                                  }
                                : edge,
                        );
                        updatedNodes = layoutFamilyTree(
                            updatedNodes,
                            reroutedEdges,
                            parentNode.position.y,
                        );
                    }
                }

                if (direction === "below") {
                    const familySourceId =
                        selectedUnionId === undefined
                            ? unions.length === 1
                                ? unions[0].id
                                : parentId
                                : selectedUnionId ?? parentId;
                    const newChildEdge = {
                        id: `e-${familySourceId}-${newNodeId}`,
                        source: familySourceId,
                        target: newNodeId,
                        sourceHandle:
                                familySourceId === parentId ? "bottom-source" : "bottom",
                        targetHandle: "top-target",
                        type: "family",
                    };
                    updatedNodes = layoutFamilyTree(
                        updatedNodes,
                        [...edges, newChildEdge],
                        parentNode.position.y,
                    );
                }

                return updatedNodes;
            });

            setEdges((prevEdges) => {
                let newEdges = [...prevEdges];

                if (direction === "above") {
                    newEdges.push({
                        id: `e-${newNodeId}-${parentId}`,
                        source: newNodeId,
                        target: parentId,
                        sourceHandle: "bottom-source",
                        targetHandle: "top-target",
                        type: "family",
                    });
                } else if (direction === "left" || direction === "right") {
                    if (relationshipType === "coparent") {
                        newEdges.push({
                            id: `e-${parentId}-${newNodeId}-coparent`,
                            source: parentId,
                            target: newNodeId,
                            sourceHandle:
                                direction === "left" ? "left-source" : "right-source",
                            targetHandle:
                                direction === "left" ? "right-target" : "left-target",
                            type: "straight",
                            style: {
                                stroke: "#805ad5",
                                strokeDasharray: "7 5",
                                strokeWidth: 2,
                            },
                        });
                    } else {
                        if (getUnionNodesForParent(parentId, nodes, prevEdges).length === 0) {
                            newEdges = newEdges.map((edge) =>
                                edge.source === parentId &&
                                edge.sourceHandle === "bottom-source"
                                    ? {
                                          ...edge,
                                          source: unionNodeId,
                                          sourceHandle: "bottom",
                                      }
                                    : edge,
                            );
                        }

                        newEdges.push(
                            {
                                id: `e-${parentId}-${unionNodeId}`,
                                source: parentId,
                                target: unionNodeId,
                                sourceHandle:
                                    direction === "left" ? "left-source" : "right-source",
                                targetHandle: direction === "left" ? "right" : "left",
                                type: "straight",
                                style: { stroke: "#3182ce", strokeWidth: 2 },
                            },
                            {
                                id: `e-${newNodeId}-${unionNodeId}`,
                                source: newNodeId,
                                target: unionNodeId,
                                sourceHandle:
                                    direction === "left" ? "right-source" : "left-source",
                                targetHandle: direction === "left" ? "left" : "right",
                                type: "straight",
                                style: { stroke: "#3182ce", strokeWidth: 2 },
                            },
                        );
                    }
                } else if (direction === "below") {
                    const unionNodes = getUnionNodesForParent(parentId, nodes, prevEdges);
                    const unionNode =
                        selectedUnionId === undefined
                            ? unionNodes.length === 1
                                ? unionNodes[0]
                                : undefined
                            : unionNodes.find((node) => node.id === selectedUnionId);

                    if (unionNode) {
                        // Both partners share the child through the union node
                        newEdges.push({
                            id: `e-${unionNode.id}-${newNodeId}`,
                            source: unionNode.id,
                            target: newNodeId,
                            sourceHandle: "bottom",
                            targetHandle: "top-target",
                            type: "family",
                        });
                    } else {
                        // Single parent connection
                        newEdges.push({
                            id: `e-${parentId}-${newNodeId}`,
                            source: parentId,
                            target: newNodeId,
                            sourceHandle: "bottom-source",
                            targetHandle: "top-target",
                            type: "family",
                        });
                    }
                }

                return newEdges;
            });
        },
        [nodes, edges, getUnionNodesForParent],
    );

    const removeNode = useCallback(
        (nodeId) => {
            setProfiles((prev) => {
                const next = { ...prev };
                delete next[nodeId];
                return next;
            });
            setProfileMemberId((currentId) =>
                currentId === nodeId ? null : currentId,
            );
            const relatedUnions = edges
                .filter(
                    (edge) =>
                        (edge.source === nodeId &&
                            (edge.sourceHandle === "left-source" ||
                                edge.sourceHandle === "right-source")) ||
                        (edge.target === nodeId &&
                            (edge.targetHandle === "left" || edge.targetHandle === "right")),
                )
                .map((edge) => (edge.source === nodeId ? edge.target : edge.source))
                .filter((id) => nodes.some((node) => node.id === id && node.type === "union"));

            const removedUnionIds = new Set();
            let updatedEdges = edges.filter(
                (edge) => edge.source !== nodeId && edge.target !== nodeId,
            );

            relatedUnions.forEach((unionId) => {
                const remainingPartners = updatedEdges.filter(
                    (edge) =>
                        edge.target === unionId &&
                        (edge.targetHandle === "left" || edge.targetHandle === "right"),
                );
                if (remainingPartners.length !== 1) {
                    if (remainingPartners.length === 0) removedUnionIds.add(unionId);
                    return;
                }

                const [remainingPartnerEdge] = remainingPartners;
                updatedEdges = updatedEdges
                    .filter((edge) => edge.source !== unionId && edge.target !== unionId)
                    .concat(
                        updatedEdges
                            .filter((edge) => edge.source === unionId)
                            .map((edge) => ({
                                ...edge,
                                id: `e-${remainingPartnerEdge.source}-${edge.target}`,
                                source: remainingPartnerEdge.source,
                                sourceHandle: "bottom-source",
                            })),
                    );
                removedUnionIds.add(unionId);
            });

            setNodes((prev) =>
                prev.filter(
                    (node) => node.id !== nodeId && !removedUnionIds.has(node.id),
                ),
            );
            setEdges(updatedEdges);
        },
        [edges, nodes],
    );

    const addRootNode = useCallback(() => {
        setNodes([
            {
                id: `n_${Date.now()}`,
                type: "custom",
                position: { x: 500, y: 300 },
                data: { label: "New Member" },
            },
        ]);
        setEdges([]);
    }, []);

    const renameNode = useCallback((nodeId, newLabel) => {
        setNodes((prev) =>
            prev.map((node) =>
                node.id === nodeId ? { ...node, data: { ...node.data, label: newLabel } } : node
            )
        );
    }, []);

    const updateProfile = useCallback(
        (
            memberId: string,
            updates: Partial<{
                profilePicture: string;
                description: string;
                albums: MemberAlbum[];
            }>,
        ) => {
            setProfiles((previousProfiles) => ({
                ...previousProfiles,
                [memberId]: {
                    profilePicture: previousProfiles[memberId]?.profilePicture,
                    description: previousProfiles[memberId]?.description,
                    albums: previousProfiles[memberId]?.albums ?? [],
                    ...updates,
                },
            }));
        },
        [],
    );

    // Keep members in their generation rows while allowing horizontal movement.
    const onNodesChange = useCallback(
        (changes) => {
            setNodes((prevNodes) => {
                let updatedNodes = applyNodeChanges(changes, prevNodes);
                const originalYById = new Map(
                    prevNodes.map((node) => [node.id, node.position.y]),
                );

                updatedNodes = updatedNodes.map((node) => {
                    const originalY = originalYById.get(node.id);
                    if (
                        originalY !== undefined &&
                        changes.some((change) => change.type === "position" && change.id === node.id)
                    ) {
                        return { ...node, position: { ...node.position, y: originalY } };
                    }
                    return node;
                });

                const dragChange = changes.find(
                    (change) =>
                        change.type === "position" &&
                        change.dragging &&
                        change.position,
                );
                if (dragChange?.type === "position" && dragChange.position) {
                    const draggedNode = updatedNodes.find(
                        (node) => node.id === dragChange.id && node.type === "custom",
                    );
                    if (draggedNode) {
                        const rowNodes = updatedNodes
                            .filter(
                                (node) =>
                                    node.type === "custom" &&
                                    originalYById.get(node.id) ===
                                        originalYById.get(draggedNode.id),
                            )
                            .sort(
                                (a, b) =>
                                    a.position.x - b.position.x ||
                                    a.id.localeCompare(b.id),
                            );
                        const draggedIndex = rowNodes.findIndex(
                            (node) => node.id === draggedNode.id,
                        );
                        const positions = new Map();
                        let leftBoundary = draggedNode.position.x;

                        for (let index = draggedIndex - 1; index >= 0; index -= 1) {
                            const node = rowNodes[index];
                            const x = Math.min(
                                node.position.x,
                                leftBoundary - MEMBER_NODE_WIDTH - HORIZONTAL_GAP,
                            );
                            positions.set(node.id, x);
                            leftBoundary = x;
                        }

                        let rightBoundary =
                            draggedNode.position.x + MEMBER_NODE_WIDTH;
                        for (
                            let index = draggedIndex + 1;
                            index < rowNodes.length;
                            index += 1
                        ) {
                            const node = rowNodes[index];
                            const x = Math.max(
                                node.position.x,
                                rightBoundary + HORIZONTAL_GAP,
                            );
                            positions.set(node.id, x);
                            rightBoundary = x + MEMBER_NODE_WIDTH;
                        }

                        updatedNodes = updatedNodes.map((node) => {
                            const x = positions.get(node.id);
                            return x === undefined
                                ? node
                                : { ...node, position: { ...node.position, x } };
                        });
                    }
                }

                // Recalculate Union Node positions to stay exactly centered between partners
                updatedNodes = updatedNodes.map((node) => {
                    if (node.type === "union") {
                        const parentIds = edges
                            .filter(
                                (edge) =>
                                    edge.target === node.id &&
                                    (edge.targetHandle === "left" ||
                                        edge.targetHandle === "right"),
                            )
                            .map((edge) => edge.source)
                            .filter((id) =>
                                updatedNodes.some(
                                    (connectedNode) =>
                                        connectedNode.id === id &&
                                        connectedNode.type === "custom",
                                ),
                            );

                        if (parentIds.length >= 2) {
                            const p1 = updatedNodes.find((n) => n.id === parentIds[0]);
                            const p2 = updatedNodes.find((n) => n.id === parentIds[1]);
                            if (p1 && p2) {
                                return {
                                    ...node,
                                    position: {
                                        x:
                                            (p1.position.x +
                                                p2.position.x +
                                                MEMBER_NODE_WIDTH) /
                                                2 -
                                            UNION_NODE_SIZE / 2,
                                        y:
                                            Math.max(p1.position.y, p2.position.y) +
                                            (MEMBER_NODE_HEIGHT - UNION_NODE_SIZE) / 2,
                                    },
                                };
                            }
                        }
                    }
                    return node;
                });

                return updatedNodes;
            });
        },
        [edges],
    );

    const onEdgesChange = useCallback(
        (changes) => setEdges((edgesSnapshot) => applyEdgeChanges(changes, edgesSnapshot)),
        [],
    );

    const flowNodes = useMemo(() => {
        return nodes.map((node) => ({
            ...node,
            data: {
                ...node.data,
                profilePicture:
                    node.type === "custom"
                        ? profiles[node.id]?.profilePicture
                        : undefined,
                relationships:
                    node.type === "custom"
                        ? edges
                              .filter(
                                  (edge) =>
                                      edge.source === node.id &&
                                      (edge.targetHandle === "left" ||
                                          edge.targetHandle === "right"),
                              )
                              .flatMap((edge) => {
                                  const partnerEdge = edges.find(
                                      (candidate) =>
                                          candidate.target === edge.target &&
                                          candidate.source !== node.id &&
                                          (candidate.targetHandle === "left" ||
                                              candidate.targetHandle === "right"),
                                  );
                                  const partner = nodes.find(
                                      (candidate) =>
                                          candidate.id === partnerEdge?.source,
                                  );

                                  return partner
                                      ? [
                                            {
                                                unionId: edge.target,
                                                partnerLabel: partner.data.label,
                                            },
                                        ]
                                      : [];
                              })
                        : [],
                occupiedSides:
                    node.type === "custom"
                        ? {
                              left: isRelationshipSideOccupied(node.id, "left", edges),
                              right: isRelationshipSideOccupied(node.id, "right", edges),
                          }
                        : { left: true, right: true },
                onAddNode: addNode,
                onRemove: removeNode,
                onRename: renameNode,
                onOpenProfile: setProfileMemberId,
            },
        }));
    }, [nodes, edges, profiles, addNode, removeNode, renameNode]);

    const flowEdges = useMemo(() => {
        const verticalEdges = edges.filter(
            (edge) =>
                edge.type === "family" &&
                (edge.sourceHandle === "bottom" ||
                    edge.sourceHandle === "bottom-source"),
        );
        const familyLayoutByEdgeId = new Map();
        const nodesById = new Map(nodes.map((node) => [node.id, node]));
        const edgesByGeneration = new Map();

        verticalEdges.forEach((edge) => {
            const sourceNode = nodesById.get(edge.source);
            if (!sourceNode) return;
            const generationTop =
                sourceNode.position.y -
                (sourceNode.type === "union"
                    ? (MEMBER_NODE_HEIGHT - UNION_NODE_SIZE) / 2
                    : 0);
            const rowEdges = edgesByGeneration.get(generationTop) ?? [];
            rowEdges.push(edge);
            edgesByGeneration.set(generationTop, rowEdges);
        });

        edgesByGeneration.forEach((rowEdges) => {
            const familyGroups = new Map();
            rowEdges.forEach((edge) => {
                const familyEdges = familyGroups.get(edge.source) ?? [];
                familyEdges.push(edge);
                familyGroups.set(edge.source, familyEdges);
            });

            const orderedFamilies = Array.from(familyGroups.entries()).sort(
                ([firstSourceId], [secondSourceId]) => {
                    const firstSource = nodesById.get(firstSourceId);
                    const secondSource = nodesById.get(secondSourceId);
                    return (
                        (firstSource?.position.x ?? 0) -
                        (secondSource?.position.x ?? 0)
                    );
                },
            );
            const targetTop = Math.min(
                ...rowEdges.map(
                    (edge) => nodesById.get(edge.target)?.position.y ?? Infinity,
                ),
            );
            const sourceBottom = Math.max(
                ...orderedFamilies.map(([sourceId]) => {
                    const source = nodesById.get(sourceId);
                    return (
                        source.position.y +
                        (source.type === "union" ? UNION_NODE_SIZE : MEMBER_NODE_HEIGHT)
                    );
                }),
            );

            orderedFamilies.forEach(([, familyEdges], routeLane) => {
                const routeY =
                    sourceBottom +
                    ((targetTop - sourceBottom) * (routeLane + 1)) /
                        (orderedFamilies.length + 1);
                const orderedChildren = [...familyEdges].sort((first, second) => {
                    const firstNode = nodesById.get(first.target);
                    const secondNode = nodesById.get(second.target);
                    return firstNode.position.x - secondNode.position.x;
                });
                const childBarLeft =
                    nodesById.get(orderedChildren[0].target).position.x +
                    MEMBER_NODE_WIDTH / 2;
                const childBarRight =
                    nodesById.get(orderedChildren[orderedChildren.length - 1].target)
                        .position.x +
                    MEMBER_NODE_WIDTH / 2;

                orderedChildren.forEach((edge, childIndex) => {
                    familyLayoutByEdgeId.set(edge.id, {
                        routeY,
                        childBarLeft,
                        childBarRight,
                        drawFamilyBranch: childIndex === 0,
                    });
                });
            });
        });

        return edges.map((edge) => ({
            ...edge,
            ...(familyLayoutByEdgeId.has(edge.id)
                ? {
                      data: {
                          ...edge.data,
                          ...familyLayoutByEdgeId.get(edge.id),
                      },
                  }
                : {}),
        }));
    }, [edges, nodes]);

    const hasMembers = nodes.some((node) => node.type === "custom");
    const profileNode = nodes.find(
        (node) => node.id === profileMemberId && node.type === "custom",
    );
    const profileMember: ProfilePerson | null = profileNode
        ? {
              id: profileNode.id,
              label: profileNode.data.label,
              ...profiles[profileNode.id],
              albums: profiles[profileNode.id]?.albums ?? [],
          }
        : null;
    const profilePeople = nodes
        .filter((node) => node.type === "custom")
        .map((node) => ({
            id: node.id,
            label: node.data.label || "Unnamed member",
        }));

    return (
        <div className="relative h-screen w-screen">
            {hasMembers ? (
                <ReactFlow
                    nodes={flowNodes}
                    edges={flowEdges}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    onNodeClick={(event, node) => {
                        if (
                            event.target instanceof HTMLElement &&
                            event.target.closest("button, input, label")
                        ) {
                            return;
                        }
                        if (node.type === "custom") {
                            setProfileMemberId(node.id);
                        }
                    }}
                    fitView
                    nodeTypes={nodeTypes}
                    edgeTypes={edgeTypes}
                >
                    <MiniMap />
                    <Controls />
                    <Background />
                </ReactFlow>
            ) : (
                <button
                    onClick={addRootNode}
                    className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-lg border-0 bg-sky-600 px-5 py-3 text-base font-semibold text-white hover:bg-sky-700"
                >
                    Add Member
                </button>
            )}
            {profileMember && (
                <MemberProfilePanel
                    member={profileMember}
                    people={profilePeople.filter(
                        (person) => person.id !== profileMember.id,
                    )}
                    relations={getProfileRelations(
                        profileMember.id,
                        nodes,
                        edges,
                    )}
                    onClose={() => setProfileMemberId(null)}
                    onOpenPerson={setProfileMemberId}
                    onUpdate={updateProfile}
                />
            )}
        </div>
    );
}

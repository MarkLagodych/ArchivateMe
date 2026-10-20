import React, { useCallback, useMemo, useState } from "react";
import {
    applyEdgeChanges,
    applyNodeChanges,
    Background,
    Controls,
    Handle,
    MiniMap,
    Position,
    ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

// Reusable styling for floating action buttons outside the node
const floatingBtnStyle = {
    position: "absolute",
    cursor: "pointer",
    borderRadius: "50%",
    border: "1px solid #4a5568",
    background: "#ffffff",
    color: "#2d3748",
    width: "24px",
    height: "24px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "11px",
    boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
    zIndex: 10,
    transition: "transform 0.15s ease, background-color 0.15s ease",
};

// 1. Custom Person Node Component
const CustomNode = ({ id, data, selected }) => {
    return (
        <div
            style={{
                background: "#ffffff",
                border: selected ? "2px solid #3182ce" : "1px solid #cbd5e0",
                borderRadius: "12px",
                padding: "14px 18px",
                boxShadow: selected
                    ? "0 0 0 3px rgba(66, 153, 225, 0.3), 0 4px 12px rgba(0,0,0,0.1)"
                    : "0 2px 8px rgba(0,0,0,0.06)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                minWidth: "150px",
                position: "relative",
                overflow: "visible", // Allows floating buttons to render outside the node container
            }}
        >
            {/* --- FLOATING ACTION BUTTONS (Visible when selected) --- */}
            {selected && (
                <>
                    {/* Top (Add Parent Above) */}
                    <button
                        className="nodrag"
                        onClick={() => data.onAddNode(id, "above")}
                        style={{
                            ...floatingBtnStyle,
                            top: "-13px",
                            left: "50%",
                            transform: "translateX(-50%)",
                        }}
                        title="Add Parent / Ancestor Above"
                    >
                        ▲
                    </button>

                    {/* Left (Add Partner Left) */}
                    <button
                        className="nodrag"
                        onClick={() => data.onAddNode(id, "left")}
                        style={{
                            ...floatingBtnStyle,
                            top: "50%",
                            left: "-13px",
                            transform: "translateY(-50%)",
                        }}
                        title="Add Partner / Co-Parent Left"
                    >
                        ◄
                    </button>

                    {/* Right (Add Partner Right) */}
                    <button
                        className="nodrag"
                        onClick={() => data.onAddNode(id, "right")}
                        style={{
                            ...floatingBtnStyle,
                            top: "50%",
                            right: "-13px",
                            transform: "translateY(-50%)",
                        }}
                        title="Add Partner / Co-Parent Right"
                    >
                        ►
                    </button>

                    {/* Bottom (Add Child Below) */}
                    <button
                        className="nodrag"
                        onClick={() => data.onAddNode(id, "below")}
                        style={{
                            ...floatingBtnStyle,
                            bottom: "-13px",
                            left: "50%",
                            transform: "translateX(-50%)",
                        }}
                        title="Add Child Below"
                    >
                        ▼
                    </button>

                    {/* Top-Right (Delete Member) */}
                    <button
                        className="nodrag"
                        onClick={() => data.onRemove(id)}
                        style={{
                            ...floatingBtnStyle,
                            top: "-10px",
                            right: "-10px",
                            background: "#fff5f5",
                            color: "#e53e3e",
                            borderColor: "#feb2b2",
                        }}
                        title="Remove Member"
                    >
                        ✕
                    </button>
                </>
            )}

            {/* --- NODE INPUT FIELD --- */}
            <input
                className="nodrag"
                type="text"
                value={data.label}
                onChange={(e) => data.onRename(id, e.target.value)}
                style={{
                    border: "none",
                    textAlign: "center",
                    width: "100%",
                    outline: "none",
                    background: "transparent",
                    fontWeight: "600",
                    color: "#2d3748",
                    fontSize: "14px",
                }}
            />

            {/* Connection Handles */}
            <Handle type="target" position={Position.Top} id="top-target" style={{ opacity: 0 }} />
            <Handle type="source" position={Position.Top} id="top-source" style={{ opacity: 0 }} />
            <Handle
                type="target"
                position={Position.Bottom}
                id="bottom-target"
                style={{ opacity: 0 }}
            />
            <Handle
                type="source"
                position={Position.Bottom}
                id="bottom-source"
                style={{ opacity: 0 }}
            />
            <Handle
                type="target"
                position={Position.Left}
                id="left-target"
                style={{ opacity: 0 }}
            />
            <Handle
                type="source"
                position={Position.Left}
                id="left-source"
                style={{ opacity: 0 }}
            />
            <Handle
                type="target"
                position={Position.Right}
                id="right-target"
                style={{ opacity: 0 }}
            />
            <Handle
                type="source"
                position={Position.Right}
                id="right-source"
                style={{ opacity: 0 }}
            />
        </div>
    );
};

// 2. Union Node Component (Branching dot between partners)
const UnionNode = () => (
    <div
        style={{
            width: 10,
            height: 10,
            background: "#3182ce",
            border: "2px solid #ffffff",
            borderRadius: "50%",
            boxShadow: "0 0 0 2px #3182ce",
            position: "relative",
        }}
    >
        <Handle type="target" position={Position.Left} id="left" style={{ opacity: 0 }} />
        <Handle type="target" position={Position.Right} id="right" style={{ opacity: 0 }} />
        <Handle type="source" position={Position.Bottom} id="bottom" style={{ opacity: 0 }} />
        <Handle type="target" position={Position.Top} id="top" style={{ opacity: 0 }} />
    </div>
);

// Helper: Traverses edges recursively down to collect all descendant custom node IDs
const getDescendantIds = (nodeId, allEdges) => {
    const descendants = new Set();
    const queue = [nodeId];

    while (queue.length > 0) {
        const curr = queue.shift();
        const outgoingEdges = allEdges.filter((e) => e.source === curr);

        outgoingEdges.forEach((edge) => {
            if (!descendants.has(edge.target)) {
                descendants.add(edge.target);
                queue.push(edge.target);
            }
        });
    }
    return Array.from(descendants);
};

// Helper: Traverses edges recursively up to collect all ancestor custom node IDs
const getAncestorIds = (nodeId, allEdges) => {
    const ancestors = new Set();
    const queue = [nodeId];

    while (queue.length > 0) {
        const curr = queue.shift();
        const incomingEdges = allEdges.filter((e) => e.target === curr);

        incomingEdges.forEach((edge) => {
            if (!ancestors.has(edge.source)) {
                ancestors.add(edge.source);
                queue.push(edge.source);
            }
        });
    }
    return Array.from(ancestors);
};

export function App() {
    const nodeTypes = useMemo(() => ({ custom: CustomNode, union: UnionNode }), []);

    const [nodes, setNodes] = useState([
        {
            id: "1",
            type: "custom",
            position: { x: 500, y: 300 },
            data: { label: "Member 1" },
        },
    ]);
    const [edges, setEdges] = useState([]);

    // Helper: Find union node belonging strictly to a parent's partnership
    const getUnionNodeForParent = useCallback((parentId, currentNodes, currentEdges) => {
        const parentEdges = currentEdges.filter(
            (e) =>
                (e.source === parentId || e.target === parentId) &&
                (e.sourceHandle === "left-source" ||
                    e.sourceHandle === "right-source" ||
                    e.targetHandle === "left" ||
                    e.targetHandle === "right"),
        );

        for (const edge of parentEdges) {
            const otherId = edge.source === parentId ? edge.target : edge.source;
            const targetNode = currentNodes.find((n) => n.id === otherId);
            if (targetNode?.type === "union") {
                return targetNode;
            }
        }
        return null;
    }, []);

    const addNode = useCallback(
        (parentId, direction) => {
            const newNodeId = `n_${Date.now()}`;
            const unionNodeId = `union_${Date.now()}`;

            setNodes((prevNodes) => {
                const parentNode = prevNodes.find((n) => n.id === parentId);
                if (!parentNode) return prevNodes;

                let newX = parentNode.position.x;
                let newY = parentNode.position.y;
                const hOffset = 240; // Spacing for horizontal partner placement
                const vOffset = 180; // Spacing for vertical generations

                switch (direction) {
                    case "above":
                        newY -= vOffset;
                        break;
                    case "below":
                        newY += vOffset;
                        break;
                    case "left":
                        newX -= hOffset;
                        break;
                    case "right":
                        newX += hOffset;
                        break;
                    default:
                        break;
                }

                const newNode = {
                    id: newNodeId,
                    type: "custom",
                    position: { x: newX, y: newY },
                    data: { label: "New Member" },
                };

                let updatedNodes = [...prevNodes, newNode];

                // If adding a partner (left/right) and no union exists yet, create the union node
                if (direction === "left" || direction === "right") {
                    const existingUnion = getUnionNodeForParent(parentId, prevNodes, edges);
                    if (!existingUnion) {
                        const unionNode = {
                            id: unionNodeId,
                            type: "union",
                            position: {
                                x: (parentNode.position.x + newX) / 2 + 70,
                                y: parentNode.position.y + 20,
                            },
                            data: {},
                        };
                        updatedNodes.push(unionNode);
                    }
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
                        type: "smoothstep",
                    });
                } else if (direction === "left" || direction === "right") {
                    const existingUnion = getUnionNodeForParent(parentId, nodes, prevEdges);

                    if (existingUnion) {
                        // Partner already has a union node, attach new partner to it
                        newEdges.push({
                            id: `e-${newNodeId}-${existingUnion.id}`,
                            source: newNodeId,
                            target: existingUnion.id,
                            sourceHandle: direction === "left" ? "right-source" : "left-source",
                            targetHandle: direction === "left" ? "left" : "right",
                            type: "smoothstep",
                        });
                    } else {
                        // Connect Parent 1 -> Union
                        newEdges.push({
                            id: `e-${parentId}-${unionNodeId}`,
                            source: parentId,
                            target: unionNodeId,
                            sourceHandle: direction === "left" ? "left-source" : "right-source",
                            targetHandle: direction === "left" ? "right" : "left",
                            type: "smoothstep",
                        });
                        // Connect Parent 2 -> Union
                        newEdges.push({
                            id: `e-${newNodeId}-${unionNodeId}`,
                            source: newNodeId,
                            target: unionNodeId,
                            sourceHandle: direction === "left" ? "right-source" : "left-source",
                            targetHandle: direction === "left" ? "left" : "right",
                            type: "smoothstep",
                        });

                        // Re-route any existing children from Parent 1 to the newly created Union Node
                        newEdges = newEdges.map((edge) => {
                            if (edge.source === parentId && edge.sourceHandle === "bottom-source") {
                                return {
                                    ...edge,
                                    source: unionNodeId,
                                    sourceHandle: "bottom",
                                };
                            }
                            return edge;
                        });
                    }
                } else if (direction === "below") {
                    const unionNode = getUnionNodeForParent(parentId, nodes, prevEdges);

                    if (unionNode) {
                        // Both partners share the child through the union node
                        newEdges.push({
                            id: `e-${unionNode.id}-${newNodeId}`,
                            source: unionNode.id,
                            target: newNodeId,
                            sourceHandle: "bottom",
                            targetHandle: "top-target",
                            type: "smoothstep",
                        });
                    } else {
                        // Single parent connection
                        newEdges.push({
                            id: `e-${parentId}-${newNodeId}`,
                            source: parentId,
                            target: newNodeId,
                            sourceHandle: "bottom-source",
                            targetHandle: "top-target",
                            type: "smoothstep",
                        });
                    }
                }

                return newEdges;
            });
        },
        [nodes, edges, getUnionNodeForParent],
    );

    const removeNode = useCallback((nodeId) => {
        setNodes((prev) => prev.filter((n) => n.id !== nodeId));
        setEdges((prev) => prev.filter((e) => e.source !== nodeId && e.target !== nodeId));
    }, []);

    const renameNode = useCallback((nodeId, newLabel) => {
        setNodes((prev) =>
            prev.map((node) =>
                node.id === nodeId ? { ...node, data: { ...node.data, label: newLabel } } : node
            )
        );
    }, []);

    // Update loop for handling movement and node positioning
    const onNodesChange = useCallback(
        (changes) => {
            setNodes((prevNodes) => {
                let updatedNodes = applyNodeChanges(changes, prevNodes);
                const MIN_VERTICAL_GAP = 110; // Minimum vertical space between generations

                changes.forEach((change) => {
                    if (change.type === "position" && change.position) {
                        const nodeId = change.id;
                        const movedNode = updatedNodes.find((n) => n.id === nodeId);
                        if (!movedNode || movedNode.type !== "custom") return;

                        // 1. Check all descendants (children, grandchildren, etc.):
                        //    The moved node (parent) CANNOT drop below any descendant.
                        const descendantIds = getDescendantIds(nodeId, edges);
                        let maxAllowedY = Infinity;

                        descendantIds.forEach((descId) => {
                            const descNode = prevNodes.find((n) => n.id === descId);
                            if (descNode && descNode.type === "custom") {
                                maxAllowedY = Math.min(
                                    maxAllowedY,
                                    descNode.position.y - MIN_VERTICAL_GAP,
                                );
                            }
                        });

                        if (movedNode.position.y > maxAllowedY) {
                            movedNode.position.y = maxAllowedY;
                        }

                        // 2. Check all ancestors (parents, grandparents, etc.):
                        //    The moved node (child) CANNOT rise above any ancestor.
                        const ancestorIds = getAncestorIds(nodeId, edges);
                        let minAllowedY = -Infinity;

                        ancestorIds.forEach((ancId) => {
                            const ancNode = prevNodes.find((n) => n.id === ancId);
                            if (ancNode && ancNode.type === "custom") {
                                minAllowedY = Math.max(
                                    minAllowedY,
                                    ancNode.position.y + MIN_VERTICAL_GAP,
                                );
                            }
                        });

                        if (movedNode.position.y < minAllowedY) {
                            movedNode.position.y = minAllowedY;
                        }
                    }
                });

                // Recalculate Union Node positions to stay exactly centered between partners
                updatedNodes = updatedNodes.map((node) => {
                    if (node.type === "union") {
                        const connectedEdges = edges.filter(
                            (e) => e.target === node.id || e.source === node.id,
                        );
                        const parentIds = connectedEdges
                            .map((e) => (e.source === node.id ? e.target : e.source))
                            .filter((id) =>
                                updatedNodes.find((n) => n.id === id)?.type === "custom"
                            );

                        if (parentIds.length >= 2) {
                            const p1 = updatedNodes.find((n) => n.id === parentIds[0]);
                            const p2 = updatedNodes.find((n) => n.id === parentIds[1]);
                            if (p1 && p2) {
                                return {
                                    ...node,
                                    position: {
                                        x: (p1.position.x + p2.position.x) / 2 + 70,
                                        y: Math.max(p1.position.y, p2.position.y) + 20,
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
                onAddNode: addNode,
                onRemove: removeNode,
                onRename: renameNode,
            },
        }));
    }, [nodes, addNode, removeNode, renameNode]);

    return (
        <div style={{ width: "100vw", height: "100vh" }}>
            <ReactFlow
                nodes={flowNodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                fitView
                nodeTypes={nodeTypes}
            >
                <MiniMap />
                <Controls />
                <Background />
            </ReactFlow>
        </div>
    );
}

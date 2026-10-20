import { useCallback, useMemo, useState } from "react";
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

// Custom Person Node Component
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
                overflow: "visible", // Crucial: allows floating buttons to extend outside the box
            }}
        >
            {/* --- FLOATING ACTION BUTTONS (Only visible when node is clicked/selected) --- */}
            {selected && (
                <>
                    {/* Floating Top (Add Above) */}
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

                    {/* Floating Left (Add Co-Parent Left) */}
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

                    {/* Floating Right (Add Co-Parent Right) */}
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

                    {/* Floating Bottom (Add Below) */}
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

                    {/* Floating Top-Right (Delete Member) */}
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

            {/* --- NODE INNER CONTENT --- */}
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

            {/* Handles for connections */}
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

// Invisible Union Node (Branching point for co-parents to children)
const UnionNode = () => (
    <div
        style={{
            width: 6,
            height: 6,
            background: "#718096",
            borderRadius: "50%",
            position: "relative",
        }}
    >
        <Handle type="target" position={Position.Left} id="left" style={{ opacity: 0 }} />
        <Handle type="target" position={Position.Right} id="right" style={{ opacity: 0 }} />
        <Handle type="source" position={Position.Bottom} id="bottom" style={{ opacity: 0 }} />
    </div>
);

export function App() {
    const nodeTypes = useMemo(() => ({ custom: CustomNode, union: UnionNode }), []);

    const [nodes, setNodes] = useState([
        {
            id: "1",
            type: "custom",
            position: { x: 500, y: 300 },
            data: { label: "Node 1" },
        },
    ]);
    const [edges, setEdges] = useState([]);

    // Find union node belonging to a parent
    const getUnionNodeForParent = (parentId, currentNodes, currentEdges) => {
        const parentEdge = currentEdges.find(
            (e) =>
                (e.source === parentId || e.target === parentId) &&
                currentNodes.find((n) => n.id === (e.source === parentId ? e.target : e.source))
                        ?.type === "union",
        );
        if (!parentEdge) return null;
        return currentNodes.find((n) =>
            n.id === (parentEdge.source === parentId ? parentEdge.target : parentEdge.source)
        );
    };

    const addNode = useCallback((parentId, direction) => {
        const newNodeId = `n_${Date.now()}`;
        const unionNodeId = `union_${Date.now()}`;

        setNodes((prevNodes) => {
            const parentNode = prevNodes.find((n) => n.id === parentId);
            if (!parentNode) return prevNodes;

            let newX = parentNode.position.x;
            let newY = parentNode.position.y;
            const offset = 180;

            switch (direction) {
                case "above":
                    newY -= offset;
                    break;
                case "below":
                    newY += offset;
                    break;
                case "left":
                    newX -= offset;
                    break;
                case "right":
                    newX += offset;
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

            if (direction === "left" || direction === "right") {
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
                    newEdges.push({
                        id: `e-${newNodeId}-${existingUnion.id}`,
                        source: newNodeId,
                        target: existingUnion.id,
                        sourceHandle: direction === "left" ? "right-source" : "left-source",
                        targetHandle: direction === "left" ? "left" : "right",
                        type: "smoothstep",
                    });
                } else {
                    newEdges.push({
                        id: `e-${parentId}-${unionNodeId}`,
                        source: parentId,
                        target: unionNodeId,
                        sourceHandle: direction === "left" ? "left-source" : "right-source",
                        targetHandle: direction === "left" ? "right" : "left",
                        type: "smoothstep",
                    });
                    newEdges.push({
                        id: `e-${newNodeId}-${unionNodeId}`,
                        source: newNodeId,
                        target: unionNodeId,
                        sourceHandle: direction === "left" ? "right-source" : "left-source",
                        targetHandle: direction === "left" ? "left" : "right",
                        type: "smoothstep",
                    });

                    // Reroute existing children to the union node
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
                    newEdges.push({
                        id: `e-${unionNode.id}-${newNodeId}`,
                        source: unionNode.id,
                        target: newNodeId,
                        sourceHandle: "bottom",
                        targetHandle: "top-target",
                        type: "smoothstep",
                    });
                } else {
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
    }, [nodes]);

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

    const onNodesChange = useCallback(
        (changes) => {
            setNodes((prevNodes) => {
                let updatedNodes = applyNodeChanges(changes, prevNodes);

                // Position union nodes dynamically centered between co-parents
                updatedNodes = updatedNodes.map((node) => {
                    if (node.type === "union") {
                        const connectedEdges = edges.filter((e) =>
                            e.target === node.id || e.source === node.id
                        );
                        const parentIds = connectedEdges
                            .map((e) => (e.source === node.id ? e.target : e.source))
                            .filter((id) =>
                                updatedNodes.find((n) => n.id === id)?.type === "custom"
                            );

                        if (parentIds.length === 2) {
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

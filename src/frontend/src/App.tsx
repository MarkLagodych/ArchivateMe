import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import "./App.css";

export function ZoomableDraggableCanvas() {
    const svgRef = useRef(null);

    // State tracking nodes with their own movable coordinates
    const [nodes, setNodes] = useState([
        { id: 1, name: "Arthur Vance", x: 100, y: 100 },
        { id: 2, name: "Eleanor Vance", x: 350, y: 100 },
        { id: 3, name: "Leo Vance", x: 225, y: 280 },
    ]);

    useEffect(() => {
        const svg = d3.select(svgRef.current);
        const viewport = svg.select("#viewport");

        // 1. Setup D3 Zoom for Pan & Zoom on the background container
        const zoomHandler = d3.zoom()
            .on("zoom", (event) => {
                // Apply pan/zoom transformation to the main container group
                viewport.attr("transform", event.transform);
            })
            .scaleExtent([0.2, 4]) // Min and max zoom scale
        ;

        // Apply zoom to the outer SVG canvas
        svg.call(zoomHandler);

        // 2. Setup D3 Drag for Individual Nodes
        const dragHandler = d3.drag()
            .on("start", (event) => {
                // CRITICAL: Stop the zoom handler from intercepting the drag event!
                event.sourceEvent.stopPropagation();
            })
            .on("drag", (event, d) => {
                // Update local node position based on drag delta or direct coordinates
                setNodes((prevNodes) =>
                    prevNodes.map((node) =>
                        node.id === d.id
                            ? { ...node, x: node.x + event.dx, y: node.y + event.dy }
                            : node
                    )
                );
            });

        // Bind drag behavior to all rendered nodes
        viewport.selectAll(".node-group")
            .each(function (_d, i) {
                // Attach the corresponding React state object directly to D3's __data__
                d3.select(this).datum(nodes[i]);
            })
            .call(dragHandler);
    }, [nodes]);

    return (
        <div style={{ width: "100vw", height: "100vh", background: "#f8fafc", overflow: "hidden" }}>
            <button
                type="button"
                onClick={() =>
                    setNodes([
                        { id: 1000 * Math.random(), name: "New Node", x: 100, y: 100 },
                        ...nodes,
                    ])}
            >
                Add a new node
            </button>
            <svg ref={svgRef} width="100%" height="100%" style={{ cursor: "grab" }}>
                {/* Main Panned/Zoomed Container Layer */}
                <g id="viewport">
                    {/* Example Connecting Lines (rendered behind nodes) */}
                    <line x1="190" y1="140" x2="265" y2="280" stroke="#cbd5e1" strokeWidth="2" />
                    <line x1="440" y1="140" x2="265" y2="280" stroke="#cbd5e1" strokeWidth="2" />

                    {/* Render Movable Nodes */}
                    {nodes.map((node) => (
                        <g
                            key={node.id}
                            className="node-group"
                            transform={`translate(${node.x}, ${node.y})`}
                            style={{ cursor: "pointer" }}
                        >
                            <rect
                                width="180"
                                height="80"
                                rx="8"
                                fill="#ffffff"
                                stroke="#94a3b8"
                                strokeWidth="1.5"
                                filter="drop-shadow(0 4px 6px rgba(0,0,0,0.05))"
                            />
                            <text x="20" y="35" fontSize="14px" fontWeight="600" fill="#1e293b">
                                {node.name}
                            </text>
                            <foreignObject x="20" y="45" width="140" height="30">
                                <div>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation(); // Prevent drag from firing on button click
                                            alert(`Clicked options for ${node.name}`);
                                        }}
                                        style={{
                                            fontSize: "10px",
                                            background: "#4f46e5",
                                            color: "#fff",
                                            border: "none",
                                            padding: "3px 6px",
                                            borderRadius: "4px",
                                            cursor: "pointer",
                                        }}
                                    >
                                        Action
                                    </button>
                                </div>
                            </foreignObject>
                        </g>
                    ))}
                </g>
            </svg>
        </div>
    );
}

import { useState, useCallback } from 'react';
import { ReactFlow, applyNodeChanges, applyEdgeChanges, addEdge, MiniMap, Controls, Background, Handle } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

const nodeTypes = {
  default: ({ data }) => (
    <div
      style={{
        border: '1px solid #777',
        borderRadius: '5px',
        padding: '10px',
        background: '#fff',
        textAlign: 'center',
        position: 'relative',
      }}
    >
      {data.label}
      {/* Top Handle */}
      <Handle
        type="target"
        position="top"
        id="top"
        style={{
          background: '#000',
          width: '10px',
          height: '10px',
          borderRadius: '50%',
        }}
      />
      {/* Bottom Handle */}
      <Handle
        type="source"
        position="bottom"
        id="bottom"
        style={{
          background: '#000',
          width: '10px',
          height: '10px',
          borderRadius: '50%',
        }}
      />
      {/* Left Handle */}
      <Handle
        type="source"
        position="left"
        id="left"
        style={{
          background: '#000',
          width: '10px',
          height: '10px',
          borderRadius: '50%',
        }}
      />
      {/* Right Handle */}
      <Handle
        type="target"
        position="right"
        id="right"
        style={{
          background: '#000',
          width: '10px',
          height: '10px',
          borderRadius: '50%',
        }}
      />
    </div>
  ),
};

export function App() {
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [newNodeName, setNewNodeName] = useState('');

  const onNodesChange = useCallback((changes) => setNodes((nodesSnapshot) => applyNodeChanges(changes, nodesSnapshot)), []);
  const onEdgesChange = useCallback((changes) => setEdges((edgesSnapshot) => applyEdgeChanges(changes, edgesSnapshot)), []);

  const onConnect = useCallback((params) => {
    // Prevent duplicate connections
    const edgeExists = edges.some(
      (edge) =>
        (edge.source === params.source && edge.target === params.target) ||
        (edge.source === params.target && edge.target === params.source) // Prevent reverse duplicates
    );
    if (!edgeExists) {
      setEdges((edgesSnapshot) => addEdge(params, edgesSnapshot));
    }
  }, [edges]);

  const addNode = () => {
    if (!newNodeName.trim()) return;

    const newNode = {
      id: `n${nodes.length + 1}`,
      position: { x: Math.random() * 400, y: Math.random() * 400 },
      data: { label: newNodeName },
      type: 'default',
    };

    setNodes((prevNodes) => [...prevNodes, newNode]);
    setNewNodeName('');
  };

  const onNodeDrag = (event, node) => {
    const childEdges = edges.filter((edge) => edge.source === node.id && edge.sourceHandle === 'bottom');
    if (childEdges.length > 0) {
      const childNodes = nodes.filter((n) => childEdges.some((edge) => edge.target === n.id));
      const dx = node.position.x - node.__rf.position.x;
      const dy = node.position.y - node.__rf.position.y;

      setNodes((prevNodes) =>
        prevNodes.map((n) =>
          childNodes.some((child) => child.id === n.id)
            ? { ...n, position: { x: n.position.x + dx, y: n.position.y + dy } }
            : n
        )
      );
    }
  };

  const onNodeDragStop = (event, node) => {
    // No snapping logic here to ensure smooth dragging
  };

  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <div style={{ position: 'absolute', top: 10, left: 10, zIndex: 10 }}>
        <input
          type="text"
          value={newNodeName}
          onChange={(e) => setNewNodeName(e.target.value)}
          placeholder="Enter member name"
        />
        <button onClick={addNode}>Add Member</button>
      </div>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeDragStop={onNodeDragStop}
        onNodeDrag={onNodeDrag}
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
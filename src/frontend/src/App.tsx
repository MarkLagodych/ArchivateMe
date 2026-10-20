import { useState, useCallback, useMemo } from 'react';
import {
  ReactFlow,
  applyNodeChanges,
  applyEdgeChanges,
  MiniMap,
  Controls,
  Background,
  Handle,
  Position,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

// Reusable button styling
const btnStyle = {
  cursor: 'pointer',
  borderRadius: '4px',
  border: '1px solid #ccc',
  background: '#f0f0f0',
  fontSize: '11px',
  padding: '2px 6px',
  fontWeight: '600',
};

// Custom Node Component with clean Flexbox layout
const CustomNode = ({ id, data }) => {
  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid #777',
        borderRadius: '10px',
        padding: '12px',
        boxShadow: '0 4px 8px rgba(0,0,0,0.1)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '8px',
        minWidth: '160px',
      }}
    >
      {/* Add Above Button */}
      <button
        className="nodrag"
        onClick={() => data.onAddNode(id, 'above')}
        style={btnStyle}
        title="Add Above"
      >
        ▲ Add Above
      </button>

      {/* Middle Row: Left Button, Input, Right Button */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', width: '100%' }}>
        <button
          className="nodrag"
          onClick={() => data.onAddNode(id, 'left')}
          style={btnStyle}
          title="Add Left"
        >
          ◄
        </button>

        <input
          className="nodrag"
          type="text"
          value={data.label}
          onChange={(e) => data.onRename(id, e.target.value)}
          style={{
            border: '1px solid #ddd',
            borderRadius: '4px',
            padding: '6px',
            textAlign: 'center',
            width: '100%',
            outline: 'none',
            background: '#fafafa',
            fontWeight: '500',
          }}
        />

        <button
          className="nodrag"
          onClick={() => data.onAddNode(id, 'right')}
          style={btnStyle}
          title="Add Right"
        >
          ►
        </button>
      </div>

      {/* Bottom Row: Add Below Button & Delete Button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
        <button
          className="nodrag"
          onClick={() => data.onAddNode(id, 'below')}
          style={btnStyle}
          title="Add Below"
        >
          ▼ Add Below
        </button>

        <button
          className="nodrag"
          onClick={() => data.onRemove(id)}
          style={{
            ...btnStyle,
            background: '#ffe6e6',
            color: 'red',
            borderColor: '#ff9999',
          }}
          title="Remove Node"
        >
          ✕
        </button>
      </div>

      {/* Handles for connections */}
      <Handle type="target" position={Position.Top} id="top-target" />
      <Handle type="source" position={Position.Top} id="top-source" />
      <Handle type="target" position={Position.Bottom} id="bottom-target" />
      <Handle type="source" position={Position.Bottom} id="bottom-source" />
      <Handle type="target" position={Position.Left} id="left-target" />
      <Handle type="source" position={Position.Left} id="left-source" />
      <Handle type="target" position={Position.Right} id="right-target" />
      <Handle type="source" position={Position.Right} id="right-source" />
    </div>
  );
};

export function App() {
  const nodeTypes = useMemo(() => ({ custom: CustomNode }), []);

  const [nodes, setNodes] = useState([
    {
      id: '1',
      type: 'custom',
      position: { x: 500, y: 300 },
      data: { label: 'Node 1' },
    },
  ]);
  const [edges, setEdges] = useState([]);

  // Add node handler (works for any node, no root restriction)
  const addNode = useCallback((parentId, direction) => {
    const newNodeId = `n_${Date.now()}`;

    setNodes((prevNodes) => {
      const parentNode = prevNodes.find((n) => n.id === parentId);
      if (!parentNode) return prevNodes;

      let newX = parentNode.position.x;
      let newY = parentNode.position.y;
      const offset = 180;

      switch (direction) {
        case 'above':
          newY -= offset;
          break;
        case 'below':
          newY += offset;
          break;
        case 'left':
          newX -= offset;
          break;
        case 'right':
          newX += offset;
          break;
        default:
          break;
      }

      const newNode = {
        id: newNodeId,
        type: 'custom',
        position: { x: newX, y: newY },
        data: { label: 'New Node' },
      };

      return [...prevNodes, newNode];
    });

    setEdges((prevEdges) => {
      let sourceHandle = 'bottom-source';
      let targetHandle = 'top-target';

      if (direction === 'above') {
        sourceHandle = 'top-source';
        targetHandle = 'bottom-target';
      } else if (direction === 'left') {
        sourceHandle = 'left-source';
        targetHandle = 'right-target';
      } else if (direction === 'right') {
        sourceHandle = 'right-source';
        targetHandle = 'left-target';
      }

      const newEdge = {
        id: `e-${parentId}-${newNodeId}`,
        source: parentId,
        target: newNodeId,
        sourceHandle,
        targetHandle,
        type: 'smoothstep',
      };

      return [...prevEdges, newEdge];
    });
  }, []);

  // Remove node handler (allows deleting any node, including the initial one)
  const removeNode = useCallback((nodeId) => {
    setNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setEdges((prev) => prev.filter((e) => e.source !== nodeId && e.target !== nodeId));
  }, []);

  // Rename node handler
  const renameNode = useCallback((nodeId, newLabel) => {
    setNodes((prev) =>
      prev.map((node) =>
        node.id === nodeId
          ? { ...node, data: { ...node.data, label: newLabel } }
          : node
      )
    );
  }, []);

  // Restrict node movements so parents/children cannot cross over each other
  const onNodesChange = useCallback(
    (changes) => {
      setNodes((prevNodes) => {
        let updatedNodes = applyNodeChanges(changes, prevNodes);

        changes.forEach((change) => {
          if (change.type === 'position' && change.position) {
            const nodeId = change.id;
            const movedNode = updatedNodes.find((n) => n.id === nodeId);
            if (!movedNode) return;

            edges.forEach((edge) => {
              if (edge.target === nodeId) {
                const parentNode = prevNodes.find((n) => n.id === edge.source);
                if (parentNode) {
                  if (edge.sourceHandle === 'bottom-source' && movedNode.position.y < parentNode.position.y + 50) {
                    movedNode.position.y = parentNode.position.y + 50;
                  }
                  if (edge.sourceHandle === 'top-source' && movedNode.position.y > parentNode.position.y - 50) {
                    movedNode.position.y = parentNode.position.y - 50;
                  }
                }
              }

              if (edge.source === nodeId) {
                const childNode = prevNodes.find((n) => n.id === edge.target);
                if (childNode) {
                  if (edge.sourceHandle === 'bottom-source' && movedNode.position.y > childNode.position.y - 50) {
                    movedNode.position.y = childNode.position.y - 50;
                  }
                  if (edge.sourceHandle === 'top-source' && movedNode.position.y < childNode.position.y + 50) {
                    movedNode.position.y = childNode.position.y + 50;
                  }
                }
              }
            });
          }
        });

        return updatedNodes;
      });
    },
    [edges]
  );

  const onEdgesChange = useCallback(
    (changes) => setEdges((edgesSnapshot) => applyEdgeChanges(changes, edgesSnapshot)),
    []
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
    <div style={{ width: '100vw', height: '100vh' }}>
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
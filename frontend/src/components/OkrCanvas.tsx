import React, { useCallback, useEffect } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Node,
  Edge,
  OnNodeDrag,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { fetchPeriodGraph } from '../services/okrService';
import { pb } from '../lib/pocketbase';

interface OkrCanvasProps {
  period: string;
}

const fallbackNodes: Node[] = [
  {
    id: 'demo-obj-1',
    position: { x: 280, y: 50 },
    data: { label: '🎯 Hedef: Müşteri Memnuniyetini Zirveye Taşımak (%42)' },
    style: {
      background: '#1e293b',
      color: '#f8fafc',
      border: '1px solid #38bdf8',
      borderRadius: 8,
      padding: 12,
    },
  },
  {
    id: 'demo-kr-1',
    position: { x: 100, y: 210 },
    data: { label: '📊 KR1: NPS Skorunu 45 -> 65 seviyesine çıkarmak' },
    style: {
      background: '#0f172a',
      color: '#e2e8f0',
      border: '1px solid #22c55e',
      borderRadius: 8,
      padding: 10,
    },
  },
  {
    id: 'demo-kr-2',
    position: { x: 430, y: 210 },
    data: { label: '⚠️ KR2: Destek Yanıt Süresini 2 saatten 15 dk altına indirmek' },
    style: {
      background: '#0f172a',
      color: '#e2e8f0',
      border: '1px solid #ef4444',
      borderRadius: 8,
      padding: 10,
    },
  },
];

const fallbackEdges: Edge[] = [
  { id: 'e-obj-kr1', source: 'demo-obj-1', target: 'demo-kr-1', animated: true },
  { id: 'e-obj-kr2', source: 'demo-obj-1', target: 'demo-kr-2', animated: true },
  {
    id: 'e-conflict-1',
    source: 'demo-kr-1',
    target: 'demo-kr-2',
    label: 'AI Çakışma Radarı: Ekip Kapasitesi & Bütçe',
    style: { stroke: '#ef4444', strokeDasharray: '5,5' },
  },
];

export const OkrCanvas: React.FC<OkrCanvasProps> = ({ period }) => {
  const [nodes, setNodes, onNodesChange] = useNodesState(fallbackNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(fallbackEdges);

  useEffect(() => {
    let active = true;
    fetchPeriodGraph(period)
      .then(({ nodes: dbNodes, edges: dbEdges }) => {
        if (!active || dbNodes.length === 0) return;

        const mappedNodes: Node[] = dbNodes.map((n) => {
          const isObj = n.node_type === 'OBJECTIVE';
          return {
            id: n.id,
            position: { x: n.pos_x || 200, y: n.pos_y || 100 },
            data: {
              label: `${isObj ? '🎯' : '📊'} ${n.title} (%${n.progress || 0})`,
            },
            style: {
              background: isObj ? '#1e293b' : '#0f172a',
              color: '#f8fafc',
              border: isObj ? '1px solid #38bdf8' : '1px solid #22c55e',
              borderRadius: 8,
              padding: 12,
              maxWidth: 260,
              fontSize: 12,
            },
          };
        });

        const mappedEdges: Edge[] = dbEdges.map((e) => {
          const isConflict = e.edge_type === 'CONFLICTS';
          return {
            id: e.id,
            source: e.source_node,
            target: e.target_node,
            animated: !isConflict,
            label: isConflict ? `⚠️ Çakışma (%${e.severity_score})` : undefined,
            style: isConflict
              ? { stroke: '#ef4444', strokeDasharray: '5,5' }
              : { stroke: '#38bdf8' },
          };
        });

        setNodes(mappedNodes);
        setEdges(mappedEdges);
      })
      .catch(() => {
        // Oturum yoksa demo verisi gösterilmeye devam eder
      });

    return () => {
      active = false;
    };
  }, [period, setNodes, setEdges]);

  const onNodeDragStop: OnNodeDrag = useCallback((_, node) => {
    if (node.id.startsWith('demo-')) return;
    pb.collection('okr_nodes')
      .update(node.id, {
        pos_x: Math.round(node.position.x),
        pos_y: Math.round(node.position.y),
      })
      .catch(() => {});
  }, []);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  return (
    <div className="w-full h-[calc(100vh-4rem)]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={onNodeDragStop}
        onConnect={onConnect}
        fitView
      >
        <Background color="#334155" gap={16} />
        <Controls />
        <MiniMap nodeColor="#38bdf8" maskColor="rgba(15, 23, 42, 0.7)" />
      </ReactFlow>
    </div>
  );
};

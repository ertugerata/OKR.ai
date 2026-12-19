import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { fetchPeriodGraph, fetchVerificationRules } from '../services/okrService';
import { pb } from '../lib/pocketbase';
import { CheckinModal } from './CheckinModal';
import { RotateCcw, Zap, Brain, X } from 'lucide-react';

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

interface SimulationState {
  nodeId: string;
  weight: number;
  progress: number;
  startValue: number;
  targetValue: number;
  parentId?: string;
  nodeType: string;
}

export const OkrCanvas: React.FC<OkrCanvasProps> = ({ period }) => {
  const [nodes, setNodes, onNodesChange] = useNodesState(fallbackNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(fallbackEdges);

  const [verificationRules, setVerificationRules] = React.useState<Record<string, import('../types/okr').VerificationRule>>({});

  // What-If Simulation State
  const [simulationMode, setSimulationMode] = useState(false);
  const [simulationState, setSimulationState] = useState<Record<string, SimulationState>>({});
  const [simulationResults, setSimulationResults] = useState<Record<string, { progress: number; status: string }>>({});

  // Check-in Modal State
  const [checkinNode, setCheckinNode] = useState<import('../types/okr').OkrNodeRecord | null>(null);

  useEffect(() => {
    let active = true;
    fetchVerificationRules(period).then((rules) => {
      if (active) setVerificationRules(rules);
    });
  }, [period]);

  useEffect(() => {
    let active = true;
    fetchPeriodGraph(period)
      .then(({ nodes: dbNodes, edges: dbEdges }) => {
        if (!active || dbNodes.length === 0) return;

        const mappedNodes: Node[] = dbNodes.map((n) => {
          const isObj = n.node_type === 'OBJECTIVE';
          const rule = verificationRules[n.id];
          let border = isObj ? '1px solid #38bdf8' : '1px solid #22c55e';
          let badge = '';

          if (rule) {
            const icons: Record<string, string> = {
              file_exists: '📄',
              file_count: '📄',
              csv_or_excel: '📊',
              excel_sum: '📊',
              http_json: '🌐',
              webhook: '⚡',
              ai_verify: '🤖',
            };
            badge = `${icons[rule.type] || '🤖'} Otomatik`;
            border = '1px solid #22c55e';
          }

          // Apply simulation overrides if in simulation mode
          const sim = simulationMode ? simulationState[n.id] : null;
          const displayProgress = sim ? sim.progress : (n.progress || 0);
          const displayLabel = `${isObj ? '🎯' : '📊'} ${n.title} (%${displayProgress})`;

          return {
            id: n.id,
            position: { x: n.pos_x || 200, y: n.pos_y || 100 },
            data: {
              label: displayLabel,
              verificationRule: rule,
              badge,
              simulationProgress: sim ? sim.progress : null,
              originalProgress: n.progress || 0,
              weight: sim ? sim.weight : (n.weight || 1.0),
              nodeType: n.node_type,
              startValue: n.start_value || 0,
              targetValue: n.target_value || 100,
              nodeId: n.id,
            },
            style: {
              background: isObj ? '#1e293b' : '#0f172a',
              color: '#f8fafc',
              border,
              borderRadius: 8,
              padding: 12,
              maxWidth: 280,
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

        // Initialize simulation state from real data
        if (simulationMode) {
          const initialSim: Record<string, SimulationState> = {};
          const initialResults: Record<string, { progress: number; status: string }> = {};
          dbNodes.forEach((n) => {
            initialSim[n.id] = {
              nodeId: n.id,
              weight: n.weight || 1.0,
              progress: n.progress || 0,
              startValue: n.start_value || 0,
              targetValue: n.target_value || 100,
              parentId: undefined, // Will be determined from edges
              nodeType: n.node_type,
            };
            initialResults[n.id] = {
              progress: n.progress || 0,
              status: n.status || 'ON_TRACK',
            };
          });
          setSimulationState(initialSim);
          setSimulationResults(initialResults);
        }
      })
      .catch(() => {
        // Oturum yoksa demo verisi gösterilmeye devam eder
      });

    return () => {
      active = false;
    };
  }, [period, setNodes, setEdges, verificationRules, simulationMode]);

  // Custom node type with simulation controls
  const nodeTypes = useMemo(() => ({
    default: ({ data }: { data: {
      label: string;
      badge?: string;
      simulationProgress: number | null;
      originalProgress: number;
      weight: number;
      nodeType: string;
      startValue: number;
      targetValue: number;
      nodeId: string;
    } }) => (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 200 }}>
        <div>{data.label}</div>
        {data.badge && (
          <span
            style={{
              fontSize: 10,
              padding: '2px 6px',
              borderRadius: 4,
              background: 'rgba(34, 197, 94, 0.2)',
              color: '#22c55e',
              border: '1px solid #22c55e',
              alignSelf: 'flex-start',
              fontWeight: 600,
            }}
          >
            {data.badge}
          </span>
        )}
        {simulationMode && data.nodeType === 'KEY_RESULT' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4, paddingTop: 4, borderTop: '1px solid #334155' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: 10 }}>
              <span style={{ color: '#94a3b8', width: 45 }}>İlerleme</span>
              <input
                type="range"
                min={data.startValue}
                max={data.targetValue}
                step={0.1}
                defaultValue={data.simulationProgress ?? data.originalProgress}
                onChange={(e) => handleSimulationChange(data.nodeId, 'progress', Number(e.target.value))}
                style={{ flex: 1, height: 16, accentColor: '#38bdf8' }}
              />
              <span style={{ width: 40, textAlign: 'right', color: '#38bdf8', fontWeight: 600 }}>
                %{data.simulationProgress ?? data.originalProgress}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: 10 }}>
              <span style={{ color: '#94a3b8', width: 45 }}>Ağırlık</span>
              <input
                type="range"
                min={0.1}
                max={5}
                step={0.1}
                defaultValue={data.weight}
                onChange={(e) => handleSimulationChange(data.nodeId, 'weight', Number(e.target.value))}
                style={{ flex: 1, height: 16, accentColor: '#f59e0b' }}
              />
              <span style={{ width: 40, textAlign: 'right', color: '#f59e0b', fontWeight: 600 }}>
                {data.weight.toFixed(1)}x
              </span>
            </div>
            {simulationResults[data.nodeId] && (
              <div style={{ fontSize: 10, color: '#22c55e', fontWeight: 600 }}>
                Simülasyon: %{simulationResults[data.nodeId].progress} ({simulationResults[data.nodeId].status})
              </div>
            )}
          </div>
        )}
      </div>
    ),
  }), [simulationMode, simulationState, simulationResults]);

  const handleSimulationChange = (nodeId: string, field: 'weight' | 'progress', value: number) => {
    setSimulationState((prev) => ({
      ...prev,
      [nodeId]: { ...prev[nodeId], [field]: value },
    }));

    // Recalculate roll-up for parent objectives
    recalculateSimulationRollup();
  };

  const recalculateSimulationRollup = () => {
    const newResults: Record<string, { progress: number; status: string }> = {};

    // First calculate for all KR nodes
    Object.entries(simulationState).forEach(([nodeId, sim]) => {
      const span = sim.targetValue - sim.startValue;
      const pct = span !== 0 ? ((sim.progress - sim.startValue) / span) * 100 : 0;
      const clampedPct = Math.max(0, Math.min(100, Math.round(pct * 100) / 100));

      let status = 'ON_TRACK';
      if (clampedPct >= 100) status = 'COMPLETED';
      else if (clampedPct >= 80) status = 'ON_TRACK';
      else if (clampedPct >= 50) status = 'AT_RISK';
      else status = 'BEHIND';

      newResults[nodeId] = { progress: clampedPct, status };
    });

    // Then roll-up to parent objectives
    // This is a simplified roll-up - in reality we'd traverse the tree
    Object.entries(simulationState).forEach(([nodeId, _sim]) => {
      // Find parent objective
      const children = Object.entries(simulationState).filter(([, s]) => s.parentId === nodeId);
      if (children.length > 0) {
        let totalWeight = 0;
        let weightedProgress = 0;
        children.forEach(([, childSim]) => {
          const childResult = newResults[childSim.nodeId];
          if (childResult) {
            totalWeight += childSim.weight;
            weightedProgress += childResult.progress * childSim.weight;
          }
        });
        const parentProgress = totalWeight > 0 ? weightedProgress / totalWeight : 0;
        const clampedParentProgress = Math.max(0, Math.min(100, Math.round(parentProgress * 100) / 100));

        let parentStatus = 'ON_TRACK';
        if (clampedParentProgress >= 100) parentStatus = 'COMPLETED';
        else if (clampedParentProgress >= 80) parentStatus = 'ON_TRACK';
        else if (clampedParentProgress >= 50) parentStatus = 'AT_RISK';
        else parentStatus = 'BEHIND';

        newResults[nodeId] = { progress: clampedParentProgress, status: parentStatus };
      }
    });

    setSimulationResults(newResults);
  };

  // Need to get parent relationships from edges
  const getParentId = useCallback((nodeId: string) => {
    const edge = edges.find(e => e.target === nodeId && e.data?.edgeType === 'HIERARCHY');
    return edge?.source;
  }, [edges]);

  // Update recalculateSimulationRollup to use edges
  useEffect(() => {
    if (simulationMode) {
      recalculateSimulationRollup();
    }
  }, [simulationState, edges]);

  const handleNodeClick = useCallback((_event: unknown, node: Node) => {
    if (simulationMode) return;

    // Get full node data from PocketBase for check-in
    if (node.id.startsWith('demo-')) return;

    pb.collection('okr_nodes')
      .getOne(node.id)
      .then((fullNode) => {
        setCheckinNode(fullNode as unknown as import('../types/okr').OkrNodeRecord);
      })
      .catch(() => {});
  }, []);

  const onNodeDragStop: OnNodeDrag = useCallback((_event: unknown, node) => {
    if (node.id.startsWith('demo-')) return;
    if (simulationMode) return;

    pb.collection('okr_nodes')
      .update(node.id, {
        pos_x: Math.round(node.position.x),
        pos_y: Math.round(node.position.y),
      })
      .catch(() => {});
  }, [simulationMode]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  const toggleSimulationMode = () => {
    setSimulationMode((prev) => {
      const next = !prev;
      if (next) {
        // Initialize simulation state from current nodes
        const initialSim: Record<string, SimulationState> = {};
        const initialResults: Record<string, { progress: number; status: string }> = {};
        nodes.forEach((n) => {
          const data = n.data as any;
          initialSim[n.id] = {
            nodeId: n.id,
            weight: data.weight || 1.0,
            progress: data.simulationProgress ?? data.originalProgress,
            startValue: data.startValue || 0,
            targetValue: data.targetValue || 100,
            parentId: getParentId(n.id),
            nodeType: data.nodeType || 'KEY_RESULT',
          };
          initialResults[n.id] = {
            progress: data.simulationProgress ?? data.originalProgress,
            status: 'ON_TRACK',
          };
        });
        setSimulationState(initialSim);
        setSimulationResults(initialResults);
      } else {
        setSimulationState({});
        setSimulationResults({});
      }
      return next;
    });
  };

  const resetSimulation = () => {
    setSimulationState({});
    setSimulationResults({});
    // Re-initialize from current nodes
    const initialSim: Record<string, SimulationState> = {};
    const initialResults: Record<string, { progress: number; status: string }> = {};
    nodes.forEach((n) => {
      const data = n.data as any;
      initialSim[n.id] = {
        nodeId: n.id,
        weight: data.weight || 1.0,
        progress: data.originalProgress,
        startValue: data.startValue || 0,
        targetValue: data.targetValue || 100,
        parentId: getParentId(n.id),
        nodeType: data.nodeType || 'KEY_RESULT',
      };
      initialResults[n.id] = {
        progress: data.originalProgress,
        status: 'ON_TRACK',
      };
    });
    setSimulationState(initialSim);
    setSimulationResults(initialResults);
  };

  return (
    <div className="w-full h-[calc(100vh-4rem)]">
      {/* Simulation Toolbar */}
      {simulationMode && (
        <div className="fixed top-16 left-0 right-0 z-40 bg-slate-900 border-b border-slate-800 px-4 py-3 shadow-lg flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Brain className="w-5 h-5 text-amber-400" />
            <span className="text-sm font-semibold text-slate-100">What-If Simülasyon Modu</span>
            <span className="text-xs px-2 py-0.5 rounded bg-amber-950/50 border border-amber-500/30 text-amber-300">
              Sadece görsel - DB'ye yazılmaz
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={resetSimulation}
              className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 rounded-lg text-amber-300 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Sıfırla
            </button>
            <button
              onClick={toggleSimulationMode}
              className="px-3 py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white rounded-lg flex items-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" />
              Kapat
            </button>
          </div>
        </div>
      )}

      <div className="w-full h-[calc(100vh-4rem)]" style={{ marginTop: simulationMode ? '60px' : 0 }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeDragStop={onNodeDragStop}
          onConnect={onConnect}
          onNodeClick={handleNodeClick}
          fitView
          nodeTypes={nodeTypes}
        >
          <Background color="#334155" gap={16} />
          <Controls />
          <MiniMap nodeColor="#38bdf8" maskColor="rgba(15, 23, 42, 0.7)" />
        </ReactFlow>
      </div>

      {/* Simulation Mode Toggle Button (when not in simulation mode) */}
      {!simulationMode && (
        <div className="fixed bottom-6 right-6 z-30">
          <button
            onClick={toggleSimulationMode}
            className="px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl shadow-xl text-sm font-medium text-slate-200 hover:bg-slate-800 hover:border-slate-600 transition flex items-center gap-2"
          >
            <Zap className="w-5 h-5 text-amber-400" />
            <span>What-If Simülasyonu</span>
          </button>
        </div>
      )}

      {/* Check-in Modal */}
      <CheckinModal
        isOpen={!!checkinNode}
        node={checkinNode}
        period={period}
        onClose={() => setCheckinNode(null)}
        onSaved={() => {
          setCheckinNode(null);
          // Refresh will happen via the next fetchPeriodGraph effect
        }}
      />
    </div>
  );
};
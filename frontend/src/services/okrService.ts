import { pb } from '../lib/pocketbase';
import {
  OkrNodeRecord,
  OkrEdgeRecord,
  SuggestedKeyResult,
  ConflictWarning,
  VerificationRule,
} from '../types/okr';

export async function fetchPeriodGraph(period: string): Promise<{
  nodes: OkrNodeRecord[];
  edges: OkrEdgeRecord[];
}> {
  const nodes = await pb.collection('okr_nodes').getFullList<OkrNodeRecord>({
    filter: pb.filter("period = {:p}", { p: period }),
    sort: 'created',
  });

  if (nodes.length === 0) {
    return { nodes: [], edges: [] };
  }

  const nodeIds = new Set(nodes.map((n) => n.id));
  const allEdges = await pb.collection('okr_edges').getFullList<OkrEdgeRecord>({
    sort: 'created',
  });

  const periodEdges = allEdges.filter(
    (e) => nodeIds.has(e.source_node) || nodeIds.has(e.target_node)
  );

  return { nodes, edges: periodEdges };
}

export async function suggestKeyResults(
  title: string,
  period: string
): Promise<SuggestedKeyResult[]> {
  const response = await pb.send('/api/ai/analyze-okr', {
    method: 'POST',
    body: {
      mode: 'suggest_krs',
      title,
      period,
    },
  });
  return response.suggested_krs || [];
}

export async function detectKrConflicts(
  title: string,
  period: string
): Promise<ConflictWarning[]> {
  const response = await pb.send('/api/ai/analyze-okr', {
    method: 'POST',
    body: {
      mode: 'detect_conflicts',
      title,
      period,
    },
  });
  return response.conflicts || [];
}

export async function smartCloneFromObjective(
  sourceObjectiveId: string,
  targetPeriod: string
): Promise<{
  title: string;
  description: string;
  calibrated_krs: SuggestedKeyResult[];
}> {
  const sourceObj = await pb
    .collection('okr_nodes')
    .getOne<OkrNodeRecord>(sourceObjectiveId);

  const childKrs = await pb.collection('okr_nodes').getFullList<OkrNodeRecord>({
    filter: `parent_id = "${sourceObjectiveId}"`,
  });

  const response = await pb.send('/api/ai/analyze-okr', {
    method: 'POST',
    body: {
      mode: 'smart_clone',
      period: targetPeriod,
      nodes: childKrs.map((k) => ({
        title: k.title,
        start_value: k.start_value,
        target_value: k.target_value,
        current_value: k.current_value,
        progress: k.progress,
        unit: k.unit,
        weight: k.weight,
      })),
    },
  });

  return {
    title: sourceObj.title,
    description: sourceObj.description,
    calibrated_krs: response.calibrated_krs || [],
  };
}

export interface CreateObjectivePayload {
  title: string;
  description: string;
  period: string;
  keyResults: SuggestedKeyResult[];
  conflicts: ConflictWarning[];
}

export async function createObjectiveWithKrs(
  payload: CreateObjectivePayload
): Promise<void> {
  const userId = pb.authStore.record?.id || '';

  const objRecord = await pb.collection('okr_nodes').create<OkrNodeRecord>({
    title: payload.title,
    description: payload.description,
    node_type: 'OBJECTIVE',
    period: payload.period,
    weight: 1.0,
    progress: 0,
    confidence_score: 8,
    status: 'ON_TRACK',
    pos_x: 320,
    pos_y: 60,
    owner: userId,
  });

  await pb.collection('okr_nodes').update(objRecord.id, {
    path: `/${objRecord.id}/`,
  });

  for (let i = 0; i < payload.keyResults.length; i++) {
    const kr = payload.keyResults[i];
    const krRecord = await pb.collection('okr_nodes').create<OkrNodeRecord>({
      title: kr.title,
      node_type: 'KEY_RESULT',
      parent_id: objRecord.id,
      path: `/${objRecord.id}/`,
      period: payload.period,
      start_value: kr.start_value,
      target_value: kr.target_value,
      current_value: kr.start_value,
      unit: kr.unit,
      weight: kr.weight || 1.0,
      progress: 0,
      confidence_score: 7,
      status: 'ON_TRACK',
      pos_x: 100 + i * 280,
      pos_y: 250,
      owner: userId,
    });

    await pb.collection('okr_edges').create({
      source_node: objRecord.id,
      target_node: krRecord.id,
      edge_type: 'HIERARCHY',
    });

    for (const conflict of payload.conflicts) {
      if (conflict.target_id) {
        await pb.collection('okr_edges').create({
          source_node: krRecord.id,
          target_node: conflict.target_id,
          edge_type: 'CONFLICTS',
          ai_reason: conflict.reason,
          mitigation_suggestion: conflict.mitigation_suggestion || '',
          severity_score: conflict.severity_score,
        });
      }
    }
  }
}

export async function fetchObjectivesByPeriod(
  period: string
): Promise<OkrNodeRecord[]> {
  return pb.collection('okr_nodes').getFullList<OkrNodeRecord>({
    filter: `node_type = "OBJECTIVE" && period = "${period}"`,
    sort: '-created',
  });
}

export async function addKeyResultsToObjective(
  objectiveId: string,
  period: string,
  keyResults: SuggestedKeyResult[]
): Promise<void> {
  const userId = pb.authStore.record?.id || '';
  const parentObj = await pb
    .collection('okr_nodes')
    .getOne<OkrNodeRecord>(objectiveId);
  const existingSiblings = await pb
    .collection('okr_nodes')
    .getFullList<OkrNodeRecord>({
      filter: `parent_id = "${objectiveId}"`,
    });

  const baseY = (parentObj.pos_y || 60) + 180;
  const startIndex = existingSiblings.length;

  for (let i = 0; i < keyResults.length; i++) {
    const kr = keyResults[i];
    const krRecord = await pb.collection('okr_nodes').create<OkrNodeRecord>({
      title: kr.title,
      node_type: 'KEY_RESULT',
      parent_id: objectiveId,
      path: `/${objectiveId}/`,
      period,
      start_value: kr.start_value,
      target_value: kr.target_value,
      current_value: kr.start_value,
      unit: kr.unit,
      weight: kr.weight || 1.0,
      progress: 0,
      confidence_score: 7,
      status: 'ON_TRACK',
      pos_x: 100 + (startIndex + i) * 280,
      pos_y: baseY,
      owner: userId,
    });

    await pb.collection('okr_edges').create({
      source_node: objectiveId,
      target_node: krRecord.id,
      edge_type: 'HIERARCHY',
    });
  }
}

// --- Verification Rule Functions ---

export async function updateVerificationRule(
  nodeId: string,
  rule: VerificationRule | null
): Promise<void> {
  await pb.collection('okr_nodes').update(nodeId, {
    verification_rule: rule,
    last_verified_at: rule ? new Date().toISOString() : null,
  });
}

export async function fetchVerificationRules(
  period: string
): Promise<Record<string, VerificationRule>> {
  const nodes = await pb.collection('okr_nodes').getFullList<OkrNodeRecord>({
    filter: `node_type = "KEY_RESULT" && period = "${period}"`,
  });

  const rules: Record<string, VerificationRule> = {};
  for (const node of nodes) {
    if (node.verification_rule) {
      rules[node.id] = node.verification_rule;
    }
  }
  return rules;
}

export interface CreateObjectiveWithRulesPayload {
  title: string;
  description: string;
  period: string;
  keyResultsWithRules: Array<{
    kr: SuggestedKeyResult;
    verificationRule?: VerificationRule | null;
  }>;
  conflicts: ConflictWarning[];
}

export async function createObjectiveWithKrsAndRules(
  payload: CreateObjectiveWithRulesPayload
): Promise<void> {
  const userId = pb.authStore.record?.id || '';

  const objRecord = await pb.collection('okr_nodes').create<OkrNodeRecord>({
    title: payload.title,
    description: payload.description,
    node_type: 'OBJECTIVE',
    period: payload.period,
    weight: 1.0,
    progress: 0,
    confidence_score: 8,
    status: 'ON_TRACK',
    pos_x: 320,
    pos_y: 60,
    owner: userId,
  });

  await pb.collection('okr_nodes').update(objRecord.id, {
    path: `/${objRecord.id}/`,
  });

  for (let i = 0; i < payload.keyResultsWithRules.length; i++) {
    const { kr, verificationRule } = payload.keyResultsWithRules[i];
    const krRecord = await pb.collection('okr_nodes').create<OkrNodeRecord>({
      title: kr.title,
      node_type: 'KEY_RESULT',
      parent_id: objRecord.id,
      path: `/${objRecord.id}/`,
      period: payload.period,
      start_value: kr.start_value,
      target_value: kr.target_value,
      current_value: kr.start_value,
      unit: kr.unit,
      weight: kr.weight || 1.0,
      progress: 0,
      confidence_score: 7,
      status: 'ON_TRACK',
      pos_x: 100 + i * 280,
      pos_y: 250,
      owner: userId,
      verification_rule: verificationRule || null,
    });

    await pb.collection('okr_edges').create({
      source_node: objRecord.id,
      target_node: krRecord.id,
      edge_type: 'HIERARCHY',
    });

    for (const conflict of payload.conflicts) {
      if (conflict.target_id) {
        await pb.collection('okr_edges').create({
          source_node: krRecord.id,
          target_node: conflict.target_id,
          edge_type: 'CONFLICTS',
          ai_reason: conflict.reason,
          mitigation_suggestion: conflict.mitigation_suggestion || '',
          severity_score: conflict.severity_score,
        });
      }
    }
  }
}

export interface SendAiKeyChatParams {
  messages: Array<{ role: 'user' | 'assistant'; text: string }>;
  period: string;
  useWebSearch: boolean;
  attachments: Array<{
    name: string;
    mimeType: string;
    dataBase64?: string;
    textContent?: string;
  }>;
}

export async function sendAiKeyChat(
  params: SendAiKeyChatParams
): Promise<import('../types/okr').AiKeyChatResponse> {
  const res = await pb.send('/api/ai/chat-krs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const message =
      typeof data.error === 'string' && data.error
        ? data.error
        : 'AI sohbet servisinden yanıt alınamadı.';
    throw new Error(message);
  }

  return data as unknown as import('../types/okr').AiKeyChatResponse;
}

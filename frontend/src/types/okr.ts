export type NodeType = 'OBJECTIVE' | 'KEY_RESULT' | 'INITIATIVE';
export type EdgeType = 'HIERARCHY' | 'BLOCKS' | 'SUPPORTS' | 'CONFLICTS';
export type NodeStatus = 'ON_TRACK' | 'AT_RISK' | 'BEHIND' | 'COMPLETED';

export interface OkrNodeRecord {
  id: string;
  title: string;
  description: string;
  node_type: NodeType;
  parent_id: string;
  path: string;
  period: string;
  start_value: number;
  target_value: number;
  current_value: number;
  unit: string;
  weight: number;
  progress: number;
  confidence_score: number;
  status: NodeStatus;
  pos_x: number;
  pos_y: number;
  owner: string;
}

export interface OkrEdgeRecord {
  id: string;
  source_node: string;
  target_node: string;
  edge_type: EdgeType;
  ai_reason: string;
  mitigation_suggestion: string;
  severity_score: number;
}

export interface SuggestedKeyResult {
  title: string;
  start_value: number;
  target_value: number;
  unit: string;
  weight: number;
  rationale?: string;
}

export interface ConflictWarning {
  target_id: string;
  target_title?: string;
  severity_score: number;
  reason: string;
  mitigation_suggestion?: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataBase64?: string;
  textContent?: string;
}

export interface WebGroundingSource {
  title: string;
  uri: string;
}

export interface AiKeyChatResponse {
  reply: string;
  sources: WebGroundingSource[];
  proposedObjectiveId?: string;
  proposedObjectiveTitle?: string;
  proposedKeyResults: SuggestedKeyResult[];
}

export interface AiKeyChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  attachmentNames?: string[];
  sources?: WebGroundingSource[];
  proposedObjectiveId?: string;
  proposedObjectiveTitle?: string;
  proposedKeyResults?: SuggestedKeyResult[];
  addedToCanvas?: boolean;
}

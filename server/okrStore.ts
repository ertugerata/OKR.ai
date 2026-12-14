export type CollectionName =
  | 'okr_nodes'
  | 'okr_edges'
  | 'okr_checkins'
  | 'okr_audit_logs';

export interface BaseRecord {
  id: string;
  collectionId: string;
  collectionName: CollectionName;
  created: string;
  updated: string;
  [key: string]: unknown;
}

interface SuggestedKr {
  title: string;
  start_value: number;
  target_value: number;
  unit: string;
  weight: number;
  rationale?: string;
}

interface ConflictItem {
  target_id: string;
  target_title: string;
  severity_score: number;
  reason: string;
  mitigation_suggestion: string;
}

export const collections: Record<CollectionName, BaseRecord[]> = {
  okr_nodes: [
    {
      id: 'obj_demo_2026q1_1',
      collectionId: 'okr_nodes',
      collectionName: 'okr_nodes',
      created: '2026-01-01T09:00:00.000Z',
      updated: '2026-01-01T09:00:00.000Z',
      title: 'Müşteri Memnuniyetini Zirveye Taşımak',
      description:
        'Kurumsal müşteri deneyimini ve destek kalitesini uçtan uca iyileştirmek.',
      node_type: 'OBJECTIVE',
      parent_id: '',
      path: '/obj_demo_2026q1_1/',
      period: '2026-Q1',
      start_value: 0,
      target_value: 100,
      current_value: 42,
      unit: '%',
      weight: 1.0,
      progress: 42,
      confidence_score: 8,
      status: 'ON_TRACK',
      pos_x: 280,
      pos_y: 50,
      owner: '',
    },
    {
      id: 'kr_demo_2026q1_1',
      collectionId: 'okr_nodes',
      collectionName: 'okr_nodes',
      created: '2026-01-01T09:05:00.000Z',
      updated: '2026-01-01T09:05:00.000Z',
      title: 'NPS Skorunu 45 -> 65 seviyesine çıkarmak',
      description: '',
      node_type: 'KEY_RESULT',
      parent_id: 'obj_demo_2026q1_1',
      path: '/obj_demo_2026q1_1/',
      period: '2026-Q1',
      start_value: 45,
      target_value: 65,
      current_value: 55,
      unit: 'Puan',
      weight: 1.0,
      progress: 50,
      confidence_score: 8,
      status: 'ON_TRACK',
      pos_x: 100,
      pos_y: 220,
      owner: '',
    },
    {
      id: 'kr_demo_2026q1_2',
      collectionId: 'okr_nodes',
      collectionName: 'okr_nodes',
      created: '2026-01-01T09:10:00.000Z',
      updated: '2026-01-01T09:10:00.000Z',
      title: 'Destek Yanıt Süresini 2 saatten 15 dk altına indirmek',
      description: '',
      node_type: 'KEY_RESULT',
      parent_id: 'obj_demo_2026q1_1',
      path: '/obj_demo_2026q1_1/',
      period: '2026-Q1',
      start_value: 120,
      target_value: 15,
      current_value: 84,
      unit: 'dk',
      weight: 1.0,
      progress: 34,
      confidence_score: 6,
      status: 'AT_RISK',
      pos_x: 440,
      pos_y: 220,
      owner: '',
    },
  ],
  okr_edges: [
    {
      id: 'edge_demo_1',
      collectionId: 'okr_edges',
      collectionName: 'okr_edges',
      created: '2026-01-01T09:06:00.000Z',
      updated: '2026-01-01T09:06:00.000Z',
      source_node: 'obj_demo_2026q1_1',
      target_node: 'kr_demo_2026q1_1',
      edge_type: 'HIERARCHY',
      ai_reason: '',
      mitigation_suggestion: '',
      severity_score: 0,
    },
    {
      id: 'edge_demo_2',
      collectionId: 'okr_edges',
      collectionName: 'okr_edges',
      created: '2026-01-01T09:11:00.000Z',
      updated: '2026-01-01T09:11:00.000Z',
      source_node: 'obj_demo_2026q1_1',
      target_node: 'kr_demo_2026q1_2',
      edge_type: 'HIERARCHY',
      ai_reason: '',
      mitigation_suggestion: '',
      severity_score: 0,
    },
    {
      id: 'edge_demo_conflict_1',
      collectionId: 'okr_edges',
      collectionName: 'okr_edges',
      created: '2026-01-01T09:15:00.000Z',
      updated: '2026-01-01T09:15:00.000Z',
      source_node: 'kr_demo_2026q1_1',
      target_node: 'kr_demo_2026q1_2',
      edge_type: 'CONFLICTS',
      ai_reason: 'Ekip Kapasitesi & Bütçe',
      mitigation_suggestion:
        'İlk seviye destek talepleri için self-servis bilgi bankası otomasyonu devreye alınabilir.',
      severity_score: 68,
    },
  ],
  okr_checkins: [],
  okr_audit_logs: [],
};

let idCounter = 100;
export function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter}`;
}

export function isCollectionName(name: string): name is CollectionName {
  return (
    name === 'okr_nodes' ||
    name === 'okr_edges' ||
    name === 'okr_checkins' ||
    name === 'okr_audit_logs'
  );
}

export function applyPocketBaseFilter(
  records: BaseRecord[],
  filterStr: string
): BaseRecord[] {
  if (!filterStr.trim()) return records;
  const clauses = filterStr
    .split('&&')
    .map((c) => c.trim())
    .filter(Boolean);
  return records.filter((rec) => {
    return clauses.every((clause) => {
      const match = clause.match(/^([a-zA-Z0-9_]+)\s*=\s*["'](.*)["']$/);
      if (!match) return true;
      const [, field, expected] = match;
      return String(rec[field] ?? '') === expected;
    });
  });
}

export function applyPocketBaseSort(
  records: BaseRecord[],
  sortStr: string
): BaseRecord[] {
  if (!sortStr.trim()) return records;
  const desc = sortStr.startsWith('-');
  const field = desc ? sortStr.slice(1) : sortStr;
  return [...records].sort((a, b) => {
    const av = String(a[field] ?? '');
    const bv = String(b[field] ?? '');
    return desc ? bv.localeCompare(av) : av.localeCompare(bv);
  });
}

export function recalculateParentProgress(parentId: string): void {
  if (!parentId) return;
  const parent = collections.okr_nodes.find((n) => n.id === parentId);
  if (!parent) return;

  const siblings = collections.okr_nodes.filter((n) => n.parent_id === parentId);
  let totalWeight = 0;
  let weightedProgress = 0;
  for (const item of siblings) {
    const w = Number(item.weight) || 1.0;
    const p = Number(item.progress) || 0;
    totalWeight += w;
    weightedProgress += p * w;
  }

  const calculatedProgress =
    totalWeight > 0 ? Math.round((weightedProgress / totalWeight) * 100) / 100 : 0;

  if (Number(parent.progress) !== calculatedProgress) {
    parent.progress = calculatedProgress;
    parent.updated = new Date().toISOString();
    if (typeof parent.parent_id === 'string' && parent.parent_id) {
      recalculateParentProgress(parent.parent_id);
    }
  }
}

export function buildMockAiResponse(
  mode: string,
  title: string,
  period: string,
  nodesInput: Array<Record<string, unknown>>,
  checkinContext: Record<string, unknown>
): Record<string, unknown> {
  if (mode === 'suggest_krs') {
    const topic = title.trim() || 'Stratejik Hedef';
    const suggested: SuggestedKr[] = [
      {
        title: `${topic} kapsamında müşteri aktivasyon oranını %65'ten %85'e çıkarmak`,
        start_value: 65,
        target_value: 85,
        unit: '%',
        weight: 1.2,
      },
      {
        title: `${period} sonuna kadar kritik süreç döngü süresini 48 saatten 12 saate indirmek`,
        start_value: 48,
        target_value: 12,
        unit: 'saat',
        weight: 1.0,
      },
      {
        title: `Tekrarlayan operasyonel hata oranını %8'den %2'nin altına düşürmek`,
        start_value: 8,
        target_value: 2,
        unit: '%',
        weight: 0.8,
      },
    ];
    return { suggested_krs: suggested };
  }

  if (mode === 'detect_conflicts') {
    const activeKrs = collections.okr_nodes.filter(
      (n) => n.node_type === 'KEY_RESULT' && String(n.period) === period
    );
    const conflicts: ConflictItem[] = [];
    if (activeKrs.length > 0) {
      const target = activeKrs[0];
      const lowerTitle = title.toLowerCase();
      const mentionsSpeedOrCapacity =
        lowerTitle.includes('süre') ||
        lowerTitle.includes('hız') ||
        lowerTitle.includes('müşteri') ||
        lowerTitle.includes('destek') ||
        activeKrs.length >= 2;
      if (mentionsSpeedOrCapacity) {
        conflicts.push({
          target_id: target.id,
          target_title: String(target.title),
          severity_score: 72,
          reason:
            'Aynı ürün ve destek mühendisliği ekibinin sprint kapasitesi eşzamanlı hedefler arasında bölünme riski taşıyor.',
          mitigation_suggestion:
            'İlk 4 hafta otomasyon ve self-servis iyileştirmelerine öncelik vererek ekip yükünü %30 dengeleyin.',
        });
      }
    }
    return { conflicts };
  }

  if (mode === 'smart_clone') {
    const calibrated: SuggestedKr[] = nodesInput.map((node) => {
      const prevTarget = Number(node.target_value) || 100;
      const prevCurrent = Number(node.current_value) || Number(node.start_value) || 0;
      const prevProgress = Number(node.progress) || 0;
      const nextTarget =
        prevProgress >= 85
          ? Math.round(prevTarget * 1.15)
          : Math.round(prevTarget * 1.05);
      return {
        title: String(node.title || 'Kalibre Edilmiş KR'),
        start_value: prevCurrent,
        target_value: nextTarget,
        unit: String(node.unit || '%'),
        weight: Number(node.weight) || 1.0,
        rationale:
          prevProgress >= 85
            ? `Önceki dönem %${prevProgress} gerçekleşme nedeniyle hedef %15 yukarı ölçeklendi.`
            : `Önceki dönem %${prevProgress} gerçekleşme baz alınarak başlangıç değeri güncellendi.`,
      };
    });
    return { calibrated_krs: calibrated };
  }

  if (mode === 'audit_checkin') {
    const confidence = Number(checkinContext.confidence_score ?? 7);
    const progress = Number(checkinContext.progress ?? 50);
    const discrepancy = confidence >= 8 && progress < 35;
    return {
      discrepancy_detected: discrepancy,
      recommended_status: discrepancy ? 'AT_RISK' : progress >= 70 ? 'ON_TRACK' : 'BEHIND',
      reason: discrepancy
        ? 'İlerleme oranı düşük kalmasına rağmen yüksek güven skoru girilmiş; iyimserlik yanlılığı riski.'
        : 'Sayısal ilerleme ile güven skoru tutarlı görünüyor.',
    };
  }

  return {};
}

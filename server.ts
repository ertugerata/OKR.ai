import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type CollectionName = 'okr_nodes' | 'okr_edges' | 'okr_checkins' | 'okr_audit_logs';

interface BaseRecord {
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

const collections: Record<CollectionName, BaseRecord[]> = {
  okr_nodes: [
    {
      id: 'obj_demo_2026q1_1',
      collectionId: 'okr_nodes',
      collectionName: 'okr_nodes',
      created: '2026-01-01T09:00:00.000Z',
      updated: '2026-01-01T09:00:00.000Z',
      title: 'Müşteri Memnuniyetini Zirveye Taşımak',
      description: 'Kurumsal müşteri deneyimini ve destek kalitesini uçtan uca iyileştirmek.',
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
      mitigation_suggestion: 'İlk seviye destek talepleri için self-servis bilgi bankası otomasyonu devreye alınabilir.',
      severity_score: 68,
    },
  ],
  okr_checkins: [],
  okr_audit_logs: [],
};

let idCounter = 100;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter}`;
}

function isCollectionName(name: string): name is CollectionName {
  return (
    name === 'okr_nodes' ||
    name === 'okr_edges' ||
    name === 'okr_checkins' ||
    name === 'okr_audit_logs'
  );
}

function applyPocketBaseFilter(records: BaseRecord[], filterStr: string): BaseRecord[] {
  if (!filterStr.trim()) return records;
  const clauses = filterStr.split('&&').map((c) => c.trim()).filter(Boolean);
  return records.filter((rec) => {
    return clauses.every((clause) => {
      const match = clause.match(/^([a-zA-Z0-9_]+)\s*=\s*["'](.*)["']$/);
      if (!match) return true;
      const [, field, expected] = match;
      return String(rec[field] ?? '') === expected;
    });
  });
}

function applyPocketBaseSort(records: BaseRecord[], sortStr: string): BaseRecord[] {
  if (!sortStr.trim()) return records;
  const desc = sortStr.startsWith('-');
  const field = desc ? sortStr.slice(1) : sortStr;
  return [...records].sort((a, b) => {
    const av = String(a[field] ?? '');
    const bv = String(b[field] ?? '');
    return desc ? bv.localeCompare(av) : av.localeCompare(bv);
  });
}

function recalculateParentProgress(parentId: string): void {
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

function buildMockAiResponse(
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

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ code: 200, message: 'API is healthy.' });
  });

  app.get('/api/collections/:collection/records', (req: Request, res: Response) => {
    const collectionParam = String(req.params.collection);
    if (!isCollectionName(collectionParam)) {
      res.status(404).json({ code: 404, message: 'Collection not found.' });
      return;
    }

    const filter = typeof req.query.filter === 'string' ? req.query.filter : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : '';
    const page = Math.max(1, Number(req.query.page) || 1);
    const perPage = Math.max(1, Math.min(500, Number(req.query.perPage) || 50));

    let items = applyPocketBaseFilter(collections[collectionParam], filter);
    items = applyPocketBaseSort(items, sort);

    const totalItems = items.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
    const start = (page - 1) * perPage;
    const pagedItems = items.slice(start, start + perPage);

    res.json({
      page,
      perPage,
      totalItems,
      totalPages,
      items: pagedItems,
    });
  });

  app.get('/api/collections/:collection/records/:id', (req: Request, res: Response) => {
    const collectionParam = String(req.params.collection);
    if (!isCollectionName(collectionParam)) {
      res.status(404).json({ code: 404, message: 'Collection not found.' });
      return;
    }
    const record = collections[collectionParam].find((r) => r.id === req.params.id);
    if (!record) {
      res.status(404).json({ code: 404, message: 'Record not found.' });
      return;
    }
    res.json(record);
  });

  app.post('/api/collections/:collection/records', (req: Request, res: Response) => {
    const collectionParam = String(req.params.collection);
    if (!isCollectionName(collectionParam)) {
      res.status(404).json({ code: 404, message: 'Collection not found.' });
      return;
    }

    const now = new Date().toISOString();
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const newRecord: BaseRecord = {
      ...body,
      id: nextId(collectionParam.slice(0, 6)),
      collectionId: collectionParam,
      collectionName: collectionParam,
      created: now,
      updated: now,
    };

    collections[collectionParam].push(newRecord);
    if (collectionParam === 'okr_nodes' && typeof newRecord.parent_id === 'string' && newRecord.parent_id) {
      recalculateParentProgress(newRecord.parent_id);
    }

    res.status(200).json(newRecord);
  });

  app.patch('/api/collections/:collection/records/:id', (req: Request, res: Response) => {
    const collectionParam = String(req.params.collection);
    if (!isCollectionName(collectionParam)) {
      res.status(404).json({ code: 404, message: 'Collection not found.' });
      return;
    }

    const record = collections[collectionParam].find((r) => r.id === req.params.id);
    if (!record) {
      res.status(404).json({ code: 404, message: 'Record not found.' });
      return;
    }

    const updates = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    if (collectionParam === 'okr_nodes') {
      const trackedFields = ['target_value', 'start_value', 'title', 'period'];
      for (const field of trackedFields) {
        if (field in updates && String(record[field] ?? '') !== String(updates[field] ?? '')) {
          const now = new Date().toISOString();
          collections.okr_audit_logs.push({
            id: nextId('audit'),
            collectionId: 'okr_audit_logs',
            collectionName: 'okr_audit_logs',
            created: now,
            updated: now,
            node: record.id,
            field_changed: field,
            old_value: String(record[field] ?? ''),
            new_value: String(updates[field] ?? ''),
          });
        }
      }
    }

    Object.assign(record, updates, { updated: new Date().toISOString() });

    if (collectionParam === 'okr_nodes' && typeof record.parent_id === 'string' && record.parent_id) {
      recalculateParentProgress(record.parent_id);
    }

    res.json(record);
  });

  app.delete('/api/collections/:collection/records/:id', (req: Request, res: Response) => {
    const collectionParam = String(req.params.collection);
    if (!isCollectionName(collectionParam)) {
      res.status(404).json({ code: 404, message: 'Collection not found.' });
      return;
    }
    const idx = collections[collectionParam].findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ code: 404, message: 'Record not found.' });
      return;
    }
    collections[collectionParam].splice(idx, 1);
    res.status(204).send();
  });

  app.post('/api/ai/analyze-okr', async (req: Request, res: Response) => {
    const data = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const mode = typeof data.mode === 'string' ? data.mode : 'suggest_krs';
    const title = typeof data.title === 'string' ? data.title : '';
    const period = typeof data.period === 'string' ? data.period : '';
    const nodesInput = Array.isArray(data.nodes)
      ? (data.nodes as Array<Record<string, unknown>>)
      : [];
    const checkinContext =
      data.checkin_context && typeof data.checkin_context === 'object'
        ? (data.checkin_context as Record<string, unknown>)
        : {};

    const apiKey = process.env.OPENROUTER_API_KEY;
    const model = process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash';
    const baseUrl = process.env.OPENAI_COMPAT_BASE_URL || 'https://openrouter.ai/api/v1';

    if (!apiKey) {
      res.json(buildMockAiResponse(mode, title, period, nodesInput, checkinContext));
      return;
    }

    let systemPrompt = '';
    let userPrompt = '';

    if (mode === 'suggest_krs') {
      systemPrompt =
        'Sen kıdemli bir OKR koçusun. Verilen hedef için SMART kriterlerine uygun 3-5 adet Anahtar Sonuç (KR) öner. Yanıtını SADECE geçerli JSON formatında dön: { "suggested_krs": [{ "title": string, "start_value": number, "target_value": number, "unit": string, "weight": number }] }';
      userPrompt = `Hedef: ${title} (Dönem: ${period})`;
    } else if (mode === 'detect_conflicts') {
      const activeKrs = collections.okr_nodes
        .filter((n) => n.node_type === 'KEY_RESULT' && String(n.period) === period)
        .slice(0, 60)
        .map((r) => ({
          id: r.id,
          title: r.title,
          unit: r.unit,
          target: r.target_value,
        }));
      systemPrompt =
        'Sen bir strateji ve kaynak analistisin. Yeni eklenen KR ile mevcut aktif KR\'ler arasındaki kaynak çakışmalarını, zamanlama darboğazlarını veya ters korelasyonları (kanibalizasyon) tespit et ve her çakışma için somut bir uzlaşma/denkleştirme önerisi üret. Yanıtını SADECE JSON dön: { "conflicts": [{ "target_id": string, "target_title": string, "severity_score": number, "reason": string, "mitigation_suggestion": string }] }';
      userPrompt = `Yeni KR Adayları: ${title}\nMevcut Dönem KR Listesi: ${JSON.stringify(activeKrs)}`;
    } else if (mode === 'smart_clone') {
      systemPrompt =
        'Sen bir OKR kalibrasyon uzmanısın. Geçmiş dönem gerçekleşme oranlarına bakarak yeni dönem için hedef ve başlangıç değerlerini gerçekçi şekilde yeniden ölçeklendir. Yanıtını SADECE JSON dön: { "calibrated_krs": [{ "title": string, "start_value": number, "target_value": number, "unit": string, "weight": number, "rationale": string }] }';
      userPrompt = `Hedef Dönem: ${period}\nKaynak Düğümler: ${JSON.stringify(nodesInput)}`;
    } else if (mode === 'audit_checkin') {
      systemPrompt =
        'Sen bir OKR denetçisisin. Kullanıcının bildirdiği güven skoru (1-10), sayısal ilerleme ve yazdığı durum notu arasındaki tutarsızlıkları analiz et. Yanıtını SADECE JSON dön: { "discrepancy_detected": boolean, "recommended_status": "ON_TRACK" | "AT_RISK" | "BEHIND", "reason": string }';
      userPrompt = JSON.stringify(checkinContext);
    }

    try {
      const upstream = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });

      if (!upstream.ok) {
        const raw = await upstream.text();
        res.status(502).json({ error: 'AI servisi yanıt vermedi.', details: raw });
        return;
      }

      const payload = (await upstream.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = payload.choices?.[0]?.message?.content || '{}';
      res.json(JSON.parse(content));
    } catch (err) {
      res.status(500).json({ error: 'AI çıktısı ayrıştırılamadı.', details: String(err) });
    }
  });

  app.post('/api/webhooks/progress', (req: Request, res: Response) => {
    const secret = process.env.OKR_WEBHOOK_SECRET;
    const authHeader = req.header('X-OKR-Secret');

    if (!secret || authHeader !== secret) {
      res.status(401).json({ error: 'Geçersiz webhook anahtarı.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const nodeId = typeof body.node_id === 'string' ? body.node_id : '';
    const newValue = Number(body.current_value);
    const note = typeof body.note === 'string' ? body.note : 'Otomatik entegrasyon güncellemesi';

    if (!nodeId || Number.isNaN(newValue)) {
      res.status(400).json({ error: 'node_id ve sayısal current_value zorunludur.' });
      return;
    }

    const node = collections.okr_nodes.find((n) => n.id === nodeId);
    if (!node) {
      res.status(404).json({ error: 'Düğüm bulunamadı.' });
      return;
    }

    const startVal = Number(node.start_value) || 0;
    const targetVal = Number(node.target_value) || 100;
    const prevVal = Number(node.current_value) || startVal;

    const span = targetVal - startVal;
    const rawPct = span !== 0 ? ((newValue - startVal) / span) * 100 : 0;
    const clampedPct = Math.max(0, Math.min(100, Math.round(rawPct * 100) / 100));

    node.current_value = newValue;
    node.progress = clampedPct;
    node.updated = new Date().toISOString();

    if (typeof node.parent_id === 'string' && node.parent_id) {
      recalculateParentProgress(node.parent_id);
    }

    const now = new Date().toISOString();
    collections.okr_checkins.push({
      id: nextId('chk'),
      collectionId: 'okr_checkins',
      collectionName: 'okr_checkins',
      created: now,
      updated: now,
      node: node.id,
      previous_value: prevVal,
      new_value: newValue,
      confidence_score: Number(node.confidence_score) || 7,
      note,
    });

    res.json({ ok: true, progress: clampedPct });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      root: path.resolve(__dirname, 'frontend'),
      configFile: path.resolve(__dirname, 'frontend', 'vite.config.ts'),
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OKR.ai server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

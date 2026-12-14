import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  ChatAttachmentInput,
  ChatMessageInput,
  ExistingObjectiveContext,
  GeminiChatError,
  runGeminiKeyChat,
} from './server/geminiChat';

import {
  applyPocketBaseFilter,
  applyPocketBaseSort,
  BaseRecord,
  buildMockAiResponse,
  collections,
  isCollectionName,
  nextId,
  recalculateParentProgress,
} from './server/okrStore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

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

  app.post('/api/ai/chat-krs', async (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const period = typeof body.period === 'string' && body.period ? body.period : '2026-Q1';
    const useWebSearch = body.useWebSearch !== false;
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const messages: ChatMessageInput[] = rawMessages
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
      .map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        text: typeof m.text === 'string' ? m.text : '',
      }));

    const rawAttachments = Array.isArray(body.attachments) ? body.attachments : [];
    const attachments: ChatAttachmentInput[] = rawAttachments
      .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
      .map((a) => ({
        name: typeof a.name === 'string' ? a.name : 'document',
        mimeType: typeof a.mimeType === 'string' ? a.mimeType : 'application/octet-stream',
        dataBase64: typeof a.dataBase64 === 'string' ? a.dataBase64 : undefined,
        textContent: typeof a.textContent === 'string' ? a.textContent : undefined,
      }));

    const periodNodes = collections.okr_nodes.filter((n) => String(n.period) === period);
    const existingObjectives: ExistingObjectiveContext[] = periodNodes
      .filter((n) => n.node_type === 'OBJECTIVE')
      .map((obj) => ({
        id: obj.id,
        title: String(obj.title || ''),
        keyResults: periodNodes
          .filter((kr) => kr.node_type === 'KEY_RESULT' && kr.parent_id === obj.id)
          .map((kr) => ({
            id: kr.id,
            title: String(kr.title || ''),
            start_value: Number(kr.start_value) || 0,
            target_value: Number(kr.target_value) || 100,
            unit: String(kr.unit || '%'),
          })),
      }));

    try {
      const result = await runGeminiKeyChat({
        messages,
        period,
        useWebSearch,
        attachments,
        existingObjectives,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof GeminiChatError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Bilinmeyen sunucu hatası.',
      });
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

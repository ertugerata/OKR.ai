/// <reference path="../pb_data/types.d.ts" />

$app.logger().info("=== HOOKS LOADED ===");

// Test router
routerAdd("GET", "/api/test-hook", (e) => {
  return e.json(200, { message: "Hook router works!" });
});

// 1. Roll-up Progress & Otomatik İlerleme Hesaplama Hook'u
onRecordAfterUpdateSuccess((e) => {
  const record = e.record;
  const parentId = record.getString("parent_id");

  $app.logger().info("Roll-up hook triggered", "record_id", record.id, "parent_id", parentId);

  if (!parentId) return;

  try {
    const parent = $app.findRecordById("okr_nodes", parentId);
    const siblings = $app.findRecordsByFilter(
      "okr_nodes",
      "parent_id = {:pid}",
      "-created",
      100,
      0,
      { pid: parentId }
    );

    let totalWeight = 0;
    let weightedProgress = 0;

    for (let item of siblings) {
      const w = item.getFloat("weight") || 1.0;
      const p = item.getFloat("progress") || 0;
      totalWeight += w;
      weightedProgress += p * w;
    }

    const calculatedProgress =
      totalWeight > 0 ? Math.round((weightedProgress / totalWeight) * 100) / 100 : 0;

    $app.logger().info("Roll-up calculated", "parent", parentId, "progress", calculatedProgress, "siblings", siblings.length);

    if (parent.getFloat("progress") !== calculatedProgress) {
      parent.set("progress", calculatedProgress);
      $app.save(parent);
      $app.logger().info("Roll-up updated parent", "parent", parentId, "new_progress", calculatedProgress);
    }
  } catch (err) {
    $app.logger().error("Roll-up hesaplama hatası:", "error", err);
  }
}, "okr_nodes");

// 1b. Otomatik İlerleme Hesaplama (current_value değiştiğinde progress hesapla)
// NOTE: PATCH endpoint has a known issue in PocketBase v0.40.6 (returns 500).
// This hook works when updates happen via webhook or direct $app.save().
onRecordAfterUpdateSuccess((e) => {
  const record = e.record;
  const nodeType = record.getString("node_type");
  const currentValue = record.getFloat("current_value");
  const startValue = record.getFloat("start_value") || 0;
  const targetValue = record.getFloat("target_value") || 100;

  $app.logger().info("Auto progress hook triggered", "record_id", record.id, "node_type", nodeType, "current_value", currentValue);

  if (nodeType !== "KEY_RESULT" && nodeType !== "INITIATIVE") return;
  if (currentValue === null || currentValue === undefined) return;

  const span = targetValue - startValue;
  const rawPct = span !== 0 ? ((currentValue - startValue) / span) * 100 : 0;
  const clampedPct = Math.max(0, Math.min(100, Math.round(rawPct * 100) / 100));

  const currentProgress = record.getFloat("progress") || 0;

  $app.logger().info("Auto progress calculated", "record_id", record.id, "rawPct", rawPct, "clampedPct", clampedPct, "currentProgress", currentProgress);

  if (currentProgress !== clampedPct) {
    $app.logger().info("Auto progress calculated - SAVING", "record_id", record.id, "progress", clampedPct);
    record.set("progress", clampedPct);
    if (clampedPct >= 100) {
      record.set("status", "COMPLETED");
    }
    $app.save(record);
  }
}, "okr_nodes");

// 2. Scope Creep (Hedef Kayması) Kayıt Hook'u
onRecordUpdate((e) => {
  const record = e.record;
  const original = record.original();
  const trackedFields = ["target_value", "start_value", "title", "period"];

  for (let field of trackedFields) {
    const oldVal = String(original.get(field));
    const newVal = String(record.get(field));
    if (oldVal !== newVal) {
      const logCol = $app.findCollectionByNameOrId("okr_audit_logs");
      const logRec = new Record(logCol);
      logRec.set("node", record.id);
      logRec.set("field_changed", field);
      logRec.set("old_value", oldVal);
      logRec.set("new_value", newVal);
      $app.save(logRec);
    }
  }
  e.next();
}, "okr_nodes");

// 3. AI Endpoint: SMART KR Önerisi, Çakışma & Uzlaşma Radarı ve Akıllı Klonlama
routerAdd("POST", "/api/ai/analyze-okr", (e) => {
  const authRecord = e.auth;
  if (!authRecord) {
    return e.json(401, { error: "Yetkisiz erişim." });
  }

  const data = e.requestInfo().body;
  const mode = data.mode || "suggest_krs";
  const title = data.title || "";
  const period = data.period || "";

  const apiKey = $os.getenv("OPENROUTER_API_KEY");
  const model = $os.getenv("OPENROUTER_MODEL") || "google/gemini-2.5-flash";
  const baseUrl = $os.getenv("OPENAI_COMPAT_BASE_URL") || "https://openrouter.ai/api/v1";

  if (!apiKey) {
    return e.json(500, { error: "OPENROUTER_API_KEY tanımlı değil." });
  }

  let systemPrompt = "";
  let userPrompt = "";

  if (mode === "suggest_krs") {
    const existingKrs = $app.findRecordsByFilter(
      "okr_nodes",
      "node_type = 'KEY_RESULT' && period = {:period}",
      "-created",
      50,
      0,
      { period: period }
    );
    const existingList = existingKrs.map((r) => ({
      id: r.id,
      title: r.getString("title"),
      unit: r.getString("unit"),
      target: r.getFloat("target_value"),
    }));

    systemPrompt =
      "Sen bir strateji ve OKR uzmanısın. Verilen hedef başlığına göre SMART kriterlere uygun 3-5 adet Anahtar Sonuç (Key Result) öner. Yanıtını SADECE JSON formatında dön: { \"key_results\": [{ \"title\": string, \"start_value\": number, \"target_value\": number, \"unit\": string, \"weight\": number, \"rationale\": string }] }";
    userPrompt = `Hedef: ${title}\nDönem: ${period}\nMevcut KR Sayısı: ${existingList.length}`;
  } else if (mode === "detect_conflicts") {
    const activeKrs = $app.findRecordsByFilter(
      "okr_nodes",
      "node_type = 'KEY_RESULT' && period = {:period}",
      "-created",
      100,
      0,
      { period: period }
    );
    const existingList = activeKrs.map((r) => ({
      id: r.id,
      title: r.getString("title"),
      unit: r.getString("unit"),
      target: r.getFloat("target_value"),
    }));

    systemPrompt =
      "Sen bir strateji ve kaynak analistisin. Yeni eklenen KR ile mevcut aktif KR'ler arasındaki kaynak çakışmalarını, zamanlama darboğazlarını veya ters korelasyonları (kanibalizasyon) tespit et ve her çakışma için somut bir uzlaşma/denkleştirme önerisi üret. Yanıtını SADECE JSON dön: { \"conflicts\": [{ \"target_id\": string, \"target_title\": string, \"severity_score\": number, \"reason\": string, \"mitigation_suggestion\": string }] }";
    userPrompt = `Yeni KR Adayları: ${title}\nMevcut Dönem KR Listesi: ${JSON.stringify(existingList)}`;
  } else if (mode === "smart_clone") {
    const sourceNodes = data.nodes || [];
    systemPrompt =
      "Sen bir OKR kalibrasyon uzmanısın. Geçmiş dönem gerçekleşme oranlarına bakarak yeni dönem için hedef ve başlangıç değerlerini gerçekçi şekilde yeniden ölçeklendir. Yanıtını SADECE JSON dön: { \"calibrated_krs\": [{ \"title\": string, \"start_value\": number, \"target_value\": number, \"unit\": string, \"weight\": number, \"rationale\": string }] }";
    userPrompt = `Hedef Dönem: ${period}\nKaynak Düğümler: ${JSON.stringify(sourceNodes)}`;
  } else if (mode === "audit_checkin") {
    systemPrompt =
      "Sen bir OKR denetçisisin. Kullanıcının bildirdiği güven skoru (1-10), sayısal ilerleme ve yazdığı durum notu arasındaki tutarsızlıkları analiz et. Yanıtını SADECE JSON dön: { \"discrepancy_detected\": boolean, \"recommended_status\": \"ON_TRACK\" | \"AT_RISK\" | \"BEHIND\", \"reason\": string }";
    userPrompt = JSON.stringify(data.checkin_context || {});
  }

  const res = $http.send({
    url: `${baseUrl}/chat/completions`,
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: model,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
    timeout: 30,
  });

  if (res.statusCode !== 200) {
    return e.json(502, { error: "AI servisi yanıt vermedi.", details: res.raw });
  }

  try {
    const content = res.json.choices[0].message.content;
    return e.json(200, JSON.parse(content));
  } catch (err) {
    return e.json(500, { error: "AI çıktısı ayrıştırılamadı.", raw: res.raw });
  }
});

// 4. MCP & Dış Otomasyon Webhook Ucu
routerAdd("POST", "/api/webhooks/progress", (e) => {
  const secret = $os.getenv("OKR_WEBHOOK_SECRET");
  const authHeader = e.request.header.get("X-OKR-Secret");

  if (!secret || authHeader !== secret) {
    return e.json(401, { error: "Geçersiz webhook anahtarı." });
  }

  const body = e.requestInfo().body;
  const nodeId = body.node_id;
  const newValue = Number(body.current_value);
  const note = body.note || "Otomatik entegrasyon güncellemesi";
  const evidenceSource = body.evidence_source || "";

  if (!nodeId || isNaN(newValue)) {
    return e.json(400, { error: "node_id ve sayısal current_value zorunludur." });
  }

  try {
    const node = $app.findRecordById("okr_nodes", nodeId);
    const startVal = node.getFloat("start_value") || 0;
    const targetVal = node.getFloat("target_value") || 100;
    const prevVal = node.getFloat("current_value") || startVal;

    const span = targetVal - startVal;
    const rawPct = span !== 0 ? ((newValue - startVal) / span) * 100 : 0;
    const clampedPct = Math.max(0, Math.min(100, Math.round(rawPct * 100) / 100));

    node.set("current_value", newValue);
    node.set("progress", clampedPct);
    if (clampedPct >= 100) {
      node.set("status", "COMPLETED");
    }
    node.set("last_verified_at", new Date().toISOString());
    $app.save(node);

    const checkinCol = $app.findCollectionByNameOrId("okr_checkins");
    const checkinRec = new Record(checkinCol);
    checkinRec.set("node", node.id);
    checkinRec.set("previous_value", prevVal);
    checkinRec.set("new_value", newValue);
    checkinRec.set("confidence_score", node.getFloat("confidence_score") || 7);
    checkinRec.set("note", note);
    if (evidenceSource) {
      checkinRec.set("evidence_source", evidenceSource);
    }
    $app.save(checkinRec);

    return e.json(200, { ok: true, progress: clampedPct, status: node.get("status") });
  } catch (err) {
    return e.json(404, { error: "Düğüm bulunamadı." });
  }
});

$app.logger().info("All hooks and routers registered");
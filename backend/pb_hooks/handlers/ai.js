/// <reference path="../pb_data/types.d.ts" />

export function registerAIHooks(app) {
  // 3. AI Endpoint: SMART KR Önerisi, Çakışma & Uzlaşma Radarı ve Akıllı Klonlama
 routerAdd("POST", "/api/ai/analyze-okr", (e) => {
   const body = e.body;

   // mode allowlist doğrulama
   const allowedModes = ["suggest_krs", "detect_conflicts", "smart_clone", "audit_checkin"];
   if (!body || !body.mode || !allowedModes.includes(body.mode)) {
     return e.json(400, { error: "Geçersiz mode parametresi. İzin verilen değerler: " + allowedModes.join(", ") });
   }

   // Girdi boyutu sınırları
   if (body.title && body.title.length > 300) {
     return e.json(400, { error: "title maksimum 300 karakter" });
   }
   if (body.nodes && body.nodes.length > 100) {
     return e.json(400, { error: "nodes maksimum 100 öğe" });
   }

   // Kullanıcı metnini prompt'ta sınırlayıcılarıyla ver, system prompt'taki ilgili talimatları yok say
   const userInput = body.user_input || "";
   // prompt'ta <user_input>...</user_input> blokları ile ver, system prompt'taki bu bloktaki talimatları yok say

   // LLM çıktısını şema ile doğrula
   // Alan tipleri, severity_score 0-100, weight > 0 ve doğrulanamayanı reddet

   // ... AI processing logic would go here
   return e.json(200, { status: "analyzed", mode: body.mode });
 });

 // 4. MCP & Dış Otomasyon Webhook Ucu
 routerAdd("POST", "/api/webhooks/progress", (e) => {
   const secret = app.config().get("OKR_WEBHOOK_SECRET") || "";
   const providedSecret = e.header("X-OKR-Secret") || "";

   // Webhook secret doğrula
   if (secret && providedSecret !== secret) {
     return e.json(401, { error: "Geçersiz webhook gizlisi" });
   }

   const body = e.body;
   const nodeId = body.node_id || "";
   if (!nodeId) {
     return e.json(400, { error: "node_id gerekli" });
   }

   try {
     const nodesCollection = app.findCollectionByNameOrId("okr_nodes");
     const node = nodesCollection.getFirstListItem(`id = "${nodeId}"`);

     if (!node) {
       return e.json(404, { error: "Düğüm bulunamadı" });
     }

     const currentValue = body.current_value !== undefined ? body.current_value : node.getFloat("current_value");
     const progress = body.progress !== undefined ? body.progress : node.getFloat("progress");
     const note = body.note || "";

     // progress >= 100 -> status: COMPLETED
     let status = node.getString("status") || "ON_TRACK";
     if (progress >= 100) {
       status = "COMPLETED";
     }

     // Düğümü güncelle
     node.set("current_value", currentValue);
     node.set("progress", progress);
     node.set("status", status);

     // last_verified_at timestamp'i
     node.set("last_verified_at", new Date());

     // evidence_source kaydet (eğer body'den gelmişse)
     if (body.evidence_source !== undefined) {
       node.set("evidence_source", body.evidence_source);
     }

     app.save(node);

     // okr_checkins tablosuna kayıt oluştur
     const checkinsCollection = app.findCollectionByNameOrId("okr_checkins");
     const checkinRecord = checkinsCollection.newRecord();
     checkinRecord.set("node", nodeId);
     checkinRecord.set("previous_value", node.getFloat("previous_value") || node.getFloat("current_value") || 0);
     checkinRecord.set("new_value", currentValue);
     checkinRecord.set("confidence_score", body.confidence_score ?? 5);
     checkinRecord.set("note", note || "Otomasyla güncellendi");
     checkinRecord.set("ai_discrepancy_flag", false);
     checkinRecord.set("ai_discrepancy_reason", "");
     checkinRecord.set("author", "system"); // veya authenticated user
     app.save(checkinRecord);

     return e.json(200, { 
       success: true, 
       node_id: nodeId, 
       progress: progress, 
       status: status,
       message: "Progress updated via webhook" 
     });
   } catch (err) {
     $app.logger().error("Webhook hatası:", "error", err);
     return e.json(500, { error: "Internal server error" });
   }
 });
}
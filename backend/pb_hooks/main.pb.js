/// <reference path="../pb_data/types.d.ts" />

$app.logger().info("=== HOOKS LOADED ===");

// --- Modüler handler'lar require ile yükleno ---
const rollupHandler = require("${__hooks}/handlers/rollup.js");
const aiHandler = require("${__hooks}/handlers/ai.js");
const auditHandler = require("${__hooks}/handlers/audit.js");

// Rollup hook'larını kaydet
rollupHandler.registerRollupHooks($app);

// AI endpoint ve webhook handler'larını kaydet
aiHandler.registerAIHooks($app);

// Audit hook'larını kaydet
auditHandler.registerAuditHooks($app);

// 4. MCP & Dış Otomasyon Webhook Ucu (aiHandler içinde tanımlı)
// /api/webhooks/progress - aiHandler.registerAIHooks içinde yer alıyor

// Test router - GÜNCELİLENDİ: gürültülü info logları kaldırıldı
routerAdd("GET", "/api/test-hook", (e) => {
  return e.json(200, { message: "Hook router works" });
});

// Health check endpoint'i
routerAdd("GET", "/api/health", (e) => {
  return e.json(200, { status: "ok", timestamp: new Date().toISOString() });
});

$app.logger().info("All hooks and routers registered");
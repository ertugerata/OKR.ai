/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  // 1. OKR Düğümleri (Objective, Key Result, Initiative) - parent_id hariç
  const nodes = new Collection({
    name: "okr_nodes",
    type: "base",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != ''",
    updateRule: "@request.auth.id != ''",
    deleteRule: "@request.auth.id != ''",
    fields: [
      { name: "title", type: "text", required: true },
      { name: "description", type: "text" },
      {
        name: "node_type",
        type: "select",
        required: true,
        values: ["OBJECTIVE", "KEY_RESULT", "INITIATIVE"]
      },
      { name: "path", type: "text" },
      { name: "period", type: "text", required: true },
      { name: "start_value", type: "number" },
      { name: "target_value", type: "number" },
      { name: "current_value", type: "number" },
      { name: "unit", type: "text" },
      { name: "weight", type: "number" },
      { name: "progress", type: "number" },
      { name: "confidence_score", type: "number" },
      {
        name: "status",
        type: "select",
        values: ["ON_TRACK", "AT_RISK", "BEHIND", "COMPLETED"]
      },
      { name: "pos_x", type: "number" },
      { name: "pos_y", type: "number" },
      {
        name: "owner",
        type: "relation",
        collectionId: "_pb_users_auth_",
        maxSelect: 1
      }
    ]
  });
  app.save(nodes);

  // parent_id self-relation alanını sonradan ekle
  const savedNodes = app.findCollectionByNameOrId("okr_nodes");
  savedNodes.fields.add(
    new Field({
      name: "parent_id",
      type: "relation",
      collectionId: savedNodes.id,
      maxSelect: 1
    })
  );
  app.save(savedNodes);

  // 2. Düğümler Arası Bağımlılık, Çakışma ve Uzlaşma İlişkileri
  const edges = new Collection({
    name: "okr_edges",
    type: "base",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != ''",
    updateRule: "@request.auth.id != ''",
    deleteRule: "@request.auth.id != ''",
    fields: [
      {
        name: "source_node",
        type: "relation",
        collectionId: savedNodes.id,
        required: true,
        maxSelect: 1
      },
      {
        name: "target_node",
        type: "relation",
        collectionId: savedNodes.id,
        required: true,
        maxSelect: 1
      },
      {
        name: "edge_type",
        type: "select",
        required: true,
        values: ["HIERARCHY", "BLOCKS", "SUPPORTS", "CONFLICTS"]
      },
      { name: "ai_reason", type: "text" },
      { name: "mitigation_suggestion", type: "text" },
      { name: "severity_score", type: "number" }
    ]
  });
  app.save(edges);

  // 3. Haftalık Check-in ve AI Tutarsızlık Analizi Geçmişi
  const checkins = new Collection({
    name: "okr_checkins",
    type: "base",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    createRule: "@request.auth.id != ''",
    fields: [
      {
        name: "node",
        type: "relation",
        collectionId: savedNodes.id,
        required: true,
        maxSelect: 1
      },
      { name: "previous_value", type: "number" },
      { name: "new_value", type: "number", required: true },
      { name: "confidence_score", type: "number", required: true },
      { name: "note", type: "text" },
      { name: "ai_discrepancy_flag", type: "bool" },
      { name: "ai_discrepancy_reason", type: "text" },
      {
        name: "author",
        type: "relation",
        collectionId: "_pb_users_auth_",
        maxSelect: 1
      }
    ]
  });
  app.save(checkins);

  // 4. Scope Creep (Hedef Kayması) ve Versiyon Logları
  const auditLogs = new Collection({
    name: "okr_audit_logs",
    type: "base",
    listRule: "@request.auth.id != ''",
    viewRule: "@request.auth.id != ''",
    fields: [
      {
        name: "node",
        type: "relation",
        collectionId: savedNodes.id,
        required: true,
        maxSelect: 1
      },
      { name: "field_changed", type: "text", required: true },
      { name: "old_value", type: "text" },
      { name: "new_value", type: "text" }
    ]
  });
  app.save(auditLogs);
}, (app) => {
  app.delete(app.findCollectionByNameOrId("okr_audit_logs"));
  app.delete(app.findCollectionByNameOrId("okr_checkins"));
  app.delete(app.findCollectionByNameOrId("okr_edges"));
  app.delete(app.findCollectionByNameOrId("okr_nodes"));
});
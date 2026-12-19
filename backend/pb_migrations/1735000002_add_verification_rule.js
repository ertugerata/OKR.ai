/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  // 1. okr_nodes: verification_rule (JSON) ve last_verified_at (Date) alanları
  const nodes = app.findCollectionByNameOrId("okr_nodes");
  nodes.fields.add(
    new Field({
      name: "verification_rule",
      type: "json",
      required: false
    })
  );
  nodes.fields.add(
    new Field({
      name: "last_verified_at",
      type: "date",
      required: false
    })
  );
  nodes.fields.add(
    new Field({
      name: "ai_audit_flag",
      type: "bool",
      required: false,
      default: false
    })
  );
  app.save(nodes);

  // 2. okr_checkins: evidence_source (Text) alanı
  const checkins = app.findCollectionByNameOrId("okr_checkins");
  checkins.fields.add(
    new Field({
      name: "evidence_source",
      type: "text",
      required: false
    })
  );
  app.save(checkins);
}, (app) => {
  const nodes = app.findCollectionByNameOrId("okr_nodes");
  nodes.fields.removeByName("verification_rule");
  nodes.fields.removeByName("last_verified_at");
  nodes.fields.removeByName("ai_audit_flag");
  app.save(nodes);

  const checkins = app.findCollectionByNameOrId("okr_checkins");
  checkins.fields.removeByName("evidence_source");
  app.save(checkins);
});
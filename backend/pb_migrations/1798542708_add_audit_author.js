/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const auditLogs = app.findCollectionByNameOrId("okr_audit_logs");

  // Add author field as relation to users
  auditLogs.fields.add(
    new Field({
      name: "author",
      type: "relation",
      collectionId: "_pb_users_auth_",
      maxSelect: 1
    })
  );

  app.save(auditLogs);
}, (app) => {
  const auditLogs = app.findCollectionByNameOrId("okr_audit_logs");

  // Remove author field
  auditLogs.fields.removeByName("author");

  app.save(auditLogs);
})
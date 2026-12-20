/// <reference path="../pb_data/types.d.ts" />

export function registerAuditHooks(app) {
  // 2.5 Scope creep hook'u: weight alanını izle + audit kaydı
  onRecordUpdate((e) => {
    const record = e.record;
    const changedFields = e.changedFields || {};

    // target_value, start_value, weight veya title değişikliklerini izle
    const trackedFields = ["target_value", "start_value", "weight", "title"];
    const hasTrackedChange = trackedFields.some(field => changedFields[field] !== undefined);

    if (!hasTrackedChange) {
      // next() çağrısı - değişiklik tracked field değilse diğer hook'lar çalışsın
      if (e.next) e.next();
      return;
    }

    try {
      // okr_audit_logs'a kayit oluştur
      const auditCollection = app.findCollectionByNameOrId("okr_audit_logs");
      const auditRecord = auditCollection.newRecord();

      // hangi alan değiştiğini kaydet
      auditRecord.set("field_changed", "");

      if (changedFields.target_value !== undefined) {
        auditRecord.set("field_changed", "target_value");
        auditRecord.set("old_value", record.getPrevious("target_value") || "");
        auditRecord.set("new_value", changedFields.target_value);
      } else if (changedFields.start_value !== undefined) {
        auditRecord.set("field_changed", "start_value");
        auditRecord.set("old_value", record.getPrevious("start_value") || "");
        auditRecord.set("new_value", changedFields.start_value);
      } else if (changedFields.weight !== undefined) {
        auditRecord.set("field_changed", "weight");
        auditRecord.set("old_value", record.getPrevious("weight") || "");
        auditRecord.set("new_value", changedFields.weight);
      } else if (changedFields.title !== undefined) {
        auditRecord.set("field_changed", "title");
        auditRecord.set("old_value", record.getPrevious("title") || "");
        auditRecord.set("new_value", changedFields.title);
      }

      // kullanıcıyı kaydet (authenticated user varsa)
      const user = e.auth ?? null;
      auditRecord.set("author", user?.id || user?.username || "system");

      auditRecord.set("node", record.id);
      app.save(auditRecord);
    } catch (err) {
      $app.logger().error("Audit kaydı hatası:", "error", err);
    } finally {
      // next() çağrısı - audit kaydı yapıldıysa devam et
      if (e.next) e.next();
    }
  }, "okr_nodes");
}
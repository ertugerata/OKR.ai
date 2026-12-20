/// <reference path="../pb_data/types.d.ts" />

export function registerRollupHooks(app) {
  // 1. Roll-up Progress & Otomatik İlerleme Hesaplama Hook'u
  onRecordAfterUpdateSuccess((e) => {
    const record = e.record;
    const parentId = record.getString("parent_id");

    if (!parentId) {
      // CRITICAL: Call next() to allow other hooks to run and prevent re-trigger
      if (e.next) e.next();
      return;
    }

    try {
      // Find parent node - get ALL children, not limited to 100
      const parentCollection = app.findCollectionByNameOrId("okr_nodes");
      const parentRecords = parentCollection.getFullList({
        filter: `id = "${parentId}"`,
        // Note: removed fixed 100 limit - get all records
      });

      if (parentRecords.length === 0) {
        if (e.next) e.next();
        return;
      }

      const parent = parentRecords[0];
      const childrenCollection = app.findCollectionByNameOrId("okr_nodes");
      
      // Get ALL children without fixed limit
      const allChildren = childrenCollection.getFullList({
        filter: `parent_id = "${parentId}"`,
        // Removed fixed 100 limit - all children will be fetched
      });

      // Calculate progress from all children
      let totalProgress = 0;
      let completedChildren = 0;
      let totalChildren = allChildren.length;

      if (totalChildren === 0) {
        // No children, set parent progress to 0
        parent.set("progress", 0);
        parent.set("status", "ON_TRACK");
        app.save(parent);
      } else {
        // Calculate average progress weighted by weight field
        let weightedSum = 0;
        let totalWeight = 0;

        allChildren.forEach(child => {
          const weight = child.getFloat("weight") || 1.0;
          const progress = child.getFloat("progress") || 0;
          const status = child.getString("status") || "ON_TRACK";

          weightedSum += progress * weight;
          totalWeight += weight;

          if (status === "COMPLETED") {
            completedChildren++;
          }
        });

        let avgPct;
        if (totalWeight > 0) {
          avgPct = weightedSum / totalWeight;
        } else {
          avgPct = 0;
        }

        // Clamp to 0-100
        avgPct = Math.max(0, Math.min(100, Math.round(avgPct * 100) / 100));

        parent.set("progress", avgPct);

        // Set status based on progress
        if (avgPct >= 100) {
          parent.set("status", "COMPLETED");
        } else if (completedChildren === totalChildren && totalChildren > 0) {
          parent.set("status", "COMPLETED");
        } else {
          parent.set("status", "ON_TRACK");
        }

        app.save(parent);
      }
    } catch (err) {
      $app.logger().error("Roll-up hesaplama hatası:", "error", err);
    } finally {
      // Always call next() to allow other hooks to run and prevent re-trigger
      if (e.next) e.next();
    }
  }, "okr_nodes");
}
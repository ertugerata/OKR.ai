/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const nodes = app.findCollectionByNameOrId("okr_nodes");
  nodes.fields.add(
    new Field({
      name: "verification_rule",
      type: "json",
      required: false
    })
  );
  app.save(nodes);
}, (app) => {
  const nodes = app.findCollectionByNameOrId("okr_nodes");
  nodes.fields.removeByName("verification_rule");
  app.save(nodes);
});

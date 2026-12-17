import { describe, expect, it } from "vitest";
import { supportExampleResources } from "./index";

describe("supportExampleResources", () => {
  it("exports ticket resources", () => {
    expect(supportExampleResources.map((r) => r.name).sort()).toEqual(["support-agents", "ticket-messages", "tickets"]);
  });
});


it("links ticket assignment to a minimal, readable support roster", () => {
  const ticket = supportExampleResources.find(resource => resource.name === "tickets");
  const roster = supportExampleResources.find(resource => resource.name === "support-agents");
  expect(ticket?.fields.assigneeId).toMatchObject({
    type: "relation", resource: "support-agents", displayField: "name", filterable: true
  });
  expect(roster?.permissions).toEqual({ read: "support-agents.read" });
  expect(Object.keys(roster?.fields ?? {}).sort()).toEqual(["id", "name"]);
});

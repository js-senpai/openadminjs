import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { crmExampleResources } from "./index";

describe("crmExampleResources", () => {
  it("exports four CRM resources", () => {
    expect(crmExampleResources).toHaveLength(4);
    expect(crmExampleResources.map((r) => r.name).sort()).toEqual(["activities", "companies", "contacts", "deals"]);
  });
});

it("matches the deal form to a decimal database field", () => {
  const amount = crmExampleResources.find(resource => resource.name === "deals")?.fields.amount;
  expect(amount).toMatchObject({type:"decimal", decimalScale:2});
  const schema = readFileSync(new URL("../prisma/models.fragment.prisma",import.meta.url),"utf8");
  expect(schema).toMatch(/^\s*amount\s+Decimal\s+@default\(0\)/m);
});

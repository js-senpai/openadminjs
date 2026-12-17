import { describe, expect, it } from "vitest";
import { modelNameToResourceSlug, resolveResourceModel } from "./resource-slug.js";

describe("modelNameToResourceSlug", () => {
  it("converts PascalCase to kebab-case", () => {
    expect(modelNameToResourceSlug("Post")).toBe("post");
    expect(modelNameToResourceSlug("OrderItem")).toBe("order-item");
    expect(modelNameToResourceSlug("BlogCategory")).toBe("blog-category");
  });
});

describe("resolveResourceModel", () => {
  const schema = "model Book {\n id String @id\n}\nmodel Category {\n id String @id\n}\nmodel Status {\n id String @id\n}\n// model Ghost {\n/*\nmodel Hidden {\n}\n*/";
  it("resolves singular and plural aliases against real declarations", () => {
    expect(resolveResourceModel(schema,"Book")).toBe("Book");
    expect(resolveResourceModel(schema,"books")).toBe("Book");
    expect(resolveResourceModel(schema,"categories")).toBe("Category");
    expect(resolveResourceModel(schema,"statuses")).toBe("Status");
    expect(resolveResourceModel(schema,"Ghost")).toBeUndefined();
    expect(resolveResourceModel(schema,"Hidden")).toBeUndefined();
  });
  it("requires exact names for ambiguous aliases", () => {
    const both = schema + "\nmodel Books {\n id String @id\n}";
    expect(resolveResourceModel(both,"Books")).toBe("Books");
    expect(()=>resolveResourceModel(both,"books")).toThrow(/ambiguous/i);
  });
});

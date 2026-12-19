import { UnprocessableEntityException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { defineResource } from "@openadminjs/core";
import { parseWritePayload } from "./validate-resource-payload";

describe("parseWritePayload", () => {
  const widget = defineResource({
    name: "widgets",
    label: "Widgets",
    model: "Widget",
    permissions: { read: "w.read", create: "w.create", update: "w.update" },
    fields: {
      id: { type: "id", list: true },
      title: { type: "text", required: true, list: true },
      count: { type: "number", list: true },
      mode: { type: "select", options: ["a", "b"], list: true },
      published: { type: "boolean", required: true, list: true }
    }
  });

  it("accepts valid create payload", () => {
    const out = parseWritePayload(widget, "create", { title: "Hi", count: "3", mode: "a", published: true });
    expect(out.title).toBe("Hi");
    expect(out.count).toBe(3);
    expect(out.mode).toBe("a");
    expect(out.published).toBe(true);
  });

  it("rejects missing required field on create", () => {
    expect(() => parseWritePayload(widget, "create", { count: 1 })).toThrow(UnprocessableEntityException);
  });

  it("rejects missing required boolean on create (does not default to false)", () => {
    expect(() => parseWritePayload(widget, "create", { title: "x", count: 0, mode: "a" })).toThrow(
      UnprocessableEntityException
    );
  });

  it("rejects unknown keys (strict)", () => {
    expect(() =>
      parseWritePayload(widget, "create", { title: "x", mode: "a", published: false, extra: 1 })
    ).toThrow(UnprocessableEntityException);
  });
});

it("keeps configured decimal amounts exact and rejects excess scale before writing", () => {
  const deals = defineResource({
    name: "deals", label: "Deals", model: "deal", permissions: {read:"d.read"},
    fields: { amount: {type:"decimal", decimalScale:2, maxLength:17} }
  });
  expect(parseWritePayload(deals, "create", {amount:"120.50"}).amount).toBe("120.50");
  expect(parseWritePayload(deals, "edit", {amount:120.5}).amount).toBe("120.5");
  expect(() => parseWritePayload(deals, "create", {amount:"120.509"})).toThrow(UnprocessableEntityException);
  expect(() => parseWritePayload(deals, "edit", {amount:"123456789012345678"})).toThrow(UnprocessableEntityException);
});

it("rejects fractional cents on create and edit without preventing fractional number fields", () => {
  const prices = defineResource({
    name: "prices", label: "Prices", model: "price", permissions: {read: "prices.read"},
    fields: {
      cents: {type: "number", integer: true, min: 0, required: true},
      rate: {type: "number"},
    },
  });
  for (const mode of ["create", "edit"] as const) {
    for (const cents of [12.99, "12.99", "12.00000000000000001", true, "", " ", null, 9_007_199_254_740_992]) {
      expect(() => parseWritePayload(prices, mode, {cents})).toThrow(UnprocessableEntityException);
    }
    expect(parseWritePayload(prices, mode, {cents: "1299", rate: 12.99})).toEqual({cents: 1299, rate: 12.99});
    expect(parseWritePayload(prices, mode, {cents: 0})).toEqual({cents: 0});
  }
});

it("rejects fractional cents for the built-in commerce product", async () => {
  const { productsResource } = await import("../resources/commerce.resource");
  expect(() => parseWritePayload(productsResource, "create", { name: "Fixture", slug: "fixture", currency: "USD", price: 12.99 })).toThrow(UnprocessableEntityException);
  expect(() => parseWritePayload(productsResource, "edit", { price: 12.99 })).toThrow(UnprocessableEntityException);
  expect(parseWritePayload(productsResource, "edit", { price: 1299 })).toEqual({ price: 1299 });
});

it("rejects the known SQLite large-amount precision cases before create or edit", () => {
  const deals = defineResource({
    name: "deals", label: "Deals", model: "deal", permissions: { read: "deals.read" },
    fields: { amount: { type: "decimal", decimalScale: 2, maxLength: 15 } }
  });
  for (const mode of ["create", "edit"] as const) {
    for (const amount of ["90071992547409.91", "99999999999999.99", 90071992547409.91]) {
      expect(() => parseWritePayload(deals, mode, { amount })).toThrow(UnprocessableEntityException);
    }
    for (const amount of ["999999999999.99", "-99999999999.99"]) {
      expect(parseWritePayload(deals, mode, { amount }).amount).toBe(amount);
    }
  }
});

it("enforces generated Prisma Int bounds before writing without restricting unrelated floats", () => {
  const resource = defineResource({
    name: "counts", label: "Counts", model: "count", permissions: { read: "counts.read" },
    fields: { count: { type: "number", integer: true, min: -2147483648, max: 2147483647 }, rate: { type: "number" } }
  });
  for (const mode of ["create", "edit"] as const) {
    for (const count of [2147483648, -2147483649, "2147483648", "-2147483649"]) {
      expect(() => parseWritePayload(resource, mode, { count })).toThrow(UnprocessableEntityException);
    }
    for (const count of [2147483647, -2147483648]) {
      expect(parseWritePayload(resource, mode, { count, rate: 2147483648.5 })).toEqual({ count, rate: 2147483648.5 });
    }
  }
});

it("normalizes an empty optional URL to null so updates clear stored values", async () => {
  const { productsResource } = await import("../resources/commerce.resource");
  expect(parseWritePayload(productsResource, "edit", { imageUrl: "" })).toEqual({ imageUrl: null });
  expect(parseWritePayload(productsResource, "create", {
    name: "Fixture", slug: "fixture", price: 100, currency: "USD", imageUrl: ""
  }).imageUrl).toBeNull();
  expect(() => parseWritePayload(productsResource, "edit", { imageUrl: "not-a-url" })).toThrow(UnprocessableEntityException);
});

import { expect, it } from "vitest";
import { isPublicAuthPath } from "./public-auth-path";

it("allows verification links without a session while keeping private routes protected", () => {
  expect(isPublicAuthPath("/verify-email")).toBe(true);
  expect(isPublicAuthPath("/verify-email/private")).toBe(false);
  expect(isPublicAuthPath("/dashboard")).toBe(false);
});

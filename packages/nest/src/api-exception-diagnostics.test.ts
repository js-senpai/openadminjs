import { Logger, type ArgumentsHost } from "@nestjs/common";
import { afterEach, expect, it, vi } from "vitest";
import { ApiExceptionFilter } from "./api-exception.filter.js";
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });
it("logs only stack frames for internal development failures", () => {
  vi.stubEnv("NODE_ENV", "development");
  const log = vi.spyOn(Logger.prototype, "error").mockImplementation(() => {});
  const response = { headersSent: false, status: () => response, json: vi.fn(), getHeader: () => "request-1" };
  const host = { getType: () => "http", switchToHttp: () => ({ getResponse: () => response }) } as unknown as ArgumentsHost;
  new ApiExceptionFilter().catch(new Error("private credential"), host);
  expect(log).toHaveBeenCalled();
  expect(JSON.stringify(log.mock.calls)).not.toContain("private credential");
  expect(JSON.stringify(response.json.mock.calls)).not.toContain("private credential");
});

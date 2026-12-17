import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { publicIPv4, SafeAiService } from "./safe-ai.service";

const { lookup, request, localRequest } = vi.hoisted(() => ({ lookup: vi.fn(), request: vi.fn(), localRequest: vi.fn() }));
vi.mock("node:dns/promises", () => ({ lookup }));
vi.mock("node:https", () => ({ request }));
vi.mock("node:http", () => ({ request: localRequest }));

const answer = JSON.stringify({ choices: [{ message: { content: "Documentation answer" } }] });

function transport(body = answer, status = 200, event = "end", stall = false, client = request) {
  const req = Object.assign(new EventEmitter(), {
    destroy: vi.fn(), end: vi.fn()
  });
  const res = Object.assign(new EventEmitter(), { statusCode: status, complete: event === "end", destroy: vi.fn(), resume: vi.fn() });
  client.mockImplementation((_options, callback) => {
    req.end.mockImplementation(() => { if (stall) return; queueMicrotask(() => {
      callback(res);
      res.emit("data", Buffer.from(body));
      res.emit(event);
    }); });
    return req;
  });
  return req;
}

describe("AI egress", () => {
  beforeEach(() => {
    vi.stubEnv("OPENADMIN_AI_ENABLED", "1");
    vi.stubEnv("OPENAI_API_KEY", "private-test-credential");
    vi.stubEnv("OPENADMIN_AI_MODEL", "gpt-4o-mini");
    lookup.mockReset().mockResolvedValue([{ address: "8.8.8.8", family: 4 }]);
    request.mockReset();
    localRequest.mockReset();
    for (const name of ["OPENADMIN_AI_PROVIDER","OPENADMIN_AI_BASE_URL","OPENADMIN_AI_API_KEY","OPENADMIN_AI_LOCAL_PORT","OPENADMIN_AI_TOKEN_PARAMETER"]) vi.stubEnv(name, "");
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

  it("rejects private, special-use and non-IPv4 addresses", () => {
    for (const ip of ["127.0.0.1","169.254.169.254","10.0.0.1","172.16.0.1","192.168.1.1","100.64.0.1","192.0.2.2","::1","::ffff:127.0.0.1"])
      expect(publicIPv4(ip)).toBe(false);
    expect(publicIPv4("8.8.8.8")).toBe(true);
  });
  it("is disabled without explicit opt-in and rejects invalid input without I/O", async () => {
    vi.stubEnv("OPENADMIN_AI_ENABLED", "0");
    await expect(new SafeAiService().chat("hello")).rejects.toThrow("AI is disabled");
    vi.stubEnv("OPENADMIN_AI_ENABLED", "1");
    for (const input of ["", " ", "a".repeat(8001), {}, null])
      await expect(new SafeAiService().chat(input)).rejects.toThrow("Message must contain");
    expect(lookup).not.toHaveBeenCalled();
  });
  it("pins the address and TLS identity without tools or redirects", async () => {
    const req = transport();
    expect(await new SafeAiService().chat("hello")).toEqual({ reply:"Documentation answer", actionResult:null, requiresConfirmation:false });
    const options = request.mock.calls[0]![0];
    expect(options).toMatchObject({ hostname:"8.8.8.8", servername:"api.openai.com", path:"/v1/chat/completions", method:"POST", agent:false, rejectUnauthorized:true });
    expect(typeof options.checkServerIdentity).toBe("function");
    expect(options.checkServerIdentity("8.8.8.8", {subjectaltname:"DNS:api.openai.com"})).toBeUndefined();
    expect(options.checkServerIdentity("8.8.8.8", {subjectaltname:"DNS:untrusted.example"})).toBeInstanceOf(Error);
    const body = JSON.parse(req.end.mock.calls[0]![0]);
    expect(Object.keys(body).sort()).toEqual(["max_completion_tokens","messages","model"]);
    expect(body.messages.map((m: { role:string }) => m.role)).toEqual(["system","user"]);
  });
  it("rejects mixed public/private DNS responses before connecting", async () => {
    lookup.mockResolvedValue([{address:"8.8.8.8"},{address:"127.0.0.1"}]);
    await expect(new SafeAiService().chat("hello")).rejects.toThrow("AI provider unavailable");
    expect(request).not.toHaveBeenCalled();
  });
  it("sanitizes DNS failures without opening a socket", async () => {
    lookup.mockRejectedValue(new Error("private resolver details"));
    await expect(new SafeAiService().chat("hello")).rejects.toThrow("AI provider unavailable");
    expect(request).not.toHaveBeenCalled();
  });
  it("rejects blank credentials and invalid model configuration before I/O", async () => {
    vi.stubEnv("OPENAI_API_KEY", "   ");
    const ai = new SafeAiService();
    expect(ai.config().credentialConfigured).toBe(false);
    await expect(ai.chat("hello")).rejects.toThrow("AI is disabled");
    vi.stubEnv("OPENAI_API_KEY", "private-test-credential");
    vi.stubEnv("OPENADMIN_AI_MODEL", "https://untrusted.example");
    await expect(ai.chat("hello")).rejects.toThrow("Invalid model configuration");
    expect(lookup).not.toHaveBeenCalled();
  });
  it("bounds DNS and ignores a resolution after the deadline", async () => {
    vi.useFakeTimers();
    let resolve!: (value: unknown) => void;
    lookup.mockImplementation(() => new Promise(r => { resolve = r; }));
    const result = expect(new SafeAiService().chat("hello")).rejects.toThrow("AI provider unavailable");
    await vi.advanceTimersByTimeAsync(25_001);
    await result;
    resolve([{address:"8.8.8.8"}]);
    await Promise.resolve();
    expect(request).not.toHaveBeenCalled();
  });
  it.each([
    ["invalid JSON", "{", 200, "end"],
    ["empty content", JSON.stringify({choices:[{message:{content:" "}}]}), 200, "end"],
    ["multiple choices", JSON.stringify({choices:[{message:{content:"x"}},{message:{content:"y"}}]}), 200, "end"],
    ["text budget", JSON.stringify({choices:[{message:{content:"x".repeat(65537)}}]}), 200, "end"],
    ["tool call", JSON.stringify({choices:[{message:{content:"x",tool_calls:[{}]}}]}), 200, "end"],
    ["function call", JSON.stringify({choices:[{message:{content:"x",function_call:{}}}]}), 200, "end"],
    ["credential reflection", JSON.stringify({choices:[{message:{content:"private-test-credential"}}]}), 200, "end"],
    ["oversize", "x".repeat(1024*1024+1), 200, "end"],
    ["redirect", answer, 302, "end"],
    ["truncation", answer, 200, "aborted"]
  ] as const)("rejects %s with generic error", async (_label, body, status, event) => {
    transport(body, status, event);
    await expect(new SafeAiService().chat("hello")).rejects.toThrow("AI provider unavailable");
  });
  it("destroys a request that never responds at the global deadline", async () => {
    vi.useFakeTimers();
    const req = transport(answer, 200, "end", true);
    const result = expect(new SafeAiService().chat("hello")).rejects.toThrow("AI provider unavailable");
    await vi.advanceTimersByTimeAsync(0);
    expect(req.end).toHaveBeenCalledOnce();
    expect(req.destroy).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(24_999);
    expect(req.destroy).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await result;
    expect(req.destroy).toHaveBeenCalledOnce();
  });
});

describe("deployment provider profiles", () => {
  beforeEach(() => {
    vi.stubEnv("OPENADMIN_AI_ENABLED", "1");
    vi.stubEnv("OPENAI_API_KEY", "openai-test-credential");
    vi.stubEnv("OPENADMIN_AI_MODEL", "vendor/model:free");
    vi.stubEnv("OPENADMIN_AI_PROVIDER", "compatible");
    vi.stubEnv("OPENADMIN_AI_BASE_URL", "https://provider.example/v1beta/openai/");
    vi.stubEnv("OPENADMIN_AI_API_KEY", "compatible-test-credential");
    vi.stubEnv("OPENADMIN_AI_LOCAL_PORT", "");
    vi.stubEnv("OPENADMIN_AI_TOKEN_PARAMETER", "");
    lookup.mockReset().mockResolvedValue([{address:"8.8.4.4",family:4}]);
    request.mockReset();
    localRequest.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("uses the operator's HTTPS endpoint and separate key with a namespaced model", async () => {
    const req = transport();
    const ai = new SafeAiService();
    expect(ai.config()).toEqual({enabled:true,provider:"compatible",model:"vendor/model:free",credentialConfigured:true});
    expect((await ai.chat("hello")).reply).toBe("Documentation answer");
    expect(lookup).toHaveBeenCalledWith("provider.example",{family:4,all:true});
    expect(request.mock.calls[0]![0]).toMatchObject({
      hostname:"8.8.4.4",servername:"provider.example",path:"/v1beta/openai/chat/completions",
      rejectUnauthorized:true,headers:{host:"provider.example",authorization:"Bearer compatible-test-credential"}
    });
    expect(JSON.parse(req.end.mock.calls[0]![0])).toMatchObject({model:"vendor/model:free",max_tokens:800});
  });

  it.each(["http://provider.example/v1","https://provider.example/v1?secret=1","https://account@provider.example/v1","https://127.0.0.1/v1","https://provider.example:8443/v1","https://provider.example/v1/../other"])("disables an invalid operator endpoint: %s", async url => {
    vi.stubEnv("OPENADMIN_AI_BASE_URL",url);
    expect(new SafeAiService().enabled()).toBe(false);
    await expect(new SafeAiService().chat("hello")).rejects.toThrow("Invalid provider configuration");
    expect(lookup).not.toHaveBeenCalled();
    expect(localRequest).not.toHaveBeenCalled();
  });

  it("never forwards the legacy OpenAI key to a compatible provider", async () => {
    vi.stubEnv("OPENADMIN_AI_API_KEY","");
    await expect(new SafeAiService().chat("hello")).rejects.toThrow("AI is disabled");
    expect(request).not.toHaveBeenCalled();
  });

  it("permits only the explicit localhost profile without a key", async () => {
    vi.stubEnv("OPENADMIN_AI_PROVIDER","local");
    vi.stubEnv("OPENADMIN_AI_BASE_URL","");
    vi.stubEnv("OPENADMIN_AI_API_KEY","");
    vi.stubEnv("OPENADMIN_AI_LOCAL_PORT","1234");
    const req=transport(answer,200,"end",false,localRequest);
    const ai=new SafeAiService();
    expect(ai.config()).toMatchObject({enabled:true,provider:"local",credentialConfigured:false});
    expect((await ai.chat("hello")).reply).toBe("Documentation answer");
    expect(lookup).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    expect(localRequest.mock.calls[0]![0]).toMatchObject({hostname:"127.0.0.1",port:1234,path:"/v1/chat/completions"});
    expect(localRequest.mock.calls[0]![0].headers.authorization).toBeUndefined();
    expect(JSON.parse(req.end.mock.calls[0]![0])).toMatchObject({max_tokens:800});
  });

  it("does not open a socket for an invalid local override", async () => {
    vi.stubEnv("OPENADMIN_AI_PROVIDER","local");
    vi.stubEnv("OPENADMIN_AI_LOCAL_PORT","70000");
    await expect(new SafeAiService().chat("hello")).rejects.toThrow("Invalid provider configuration");
    expect(lookup).not.toHaveBeenCalled();
    expect(localRequest).not.toHaveBeenCalled();
  });

  it("applies the same public-address rule to compatible providers", async () => {
    lookup.mockResolvedValue([{address:"8.8.4.4"},{address:"10.0.0.10"}]);
    await expect(new SafeAiService().chat("hello")).rejects.toThrow("AI provider unavailable");
    expect(request).not.toHaveBeenCalled();
  });
});

it("requires an explicit valid profile and does not silently reuse an OpenAI key", async () => {
  vi.stubEnv("OPENADMIN_AI_ENABLED","1");
  vi.stubEnv("OPENADMIN_AI_PROVIDER","unknown");
  vi.stubEnv("OPENAI_API_KEY","legacy-only");
  try {
    const ai=new SafeAiService();
    expect(ai.enabled()).toBe(false);
    await expect(ai.chat("hello")).rejects.toThrow("Invalid provider configuration");
  } finally { vi.unstubAllEnvs(); }
});

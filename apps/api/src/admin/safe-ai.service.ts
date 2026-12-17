import { Injectable, BadRequestException, ForbiddenException, BadGatewayException } from "@nestjs/common";
import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { request as localRequest, type ClientRequest, type IncomingMessage } from "node:http";
import { assistantProvider, type AssistantProvider } from "./assistant-provider";
import { isIP } from "node:net";
import { checkServerIdentity } from "node:tls";

export function publicIPv4(ip: string) {
  if (isIP(ip) !== 4) return false;
  const [a,b,c] = ip.split(".").map(Number) as [number,number,number];
  return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0||b===2||b===88&&c===99)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113);
}

const LIMIT = 1024 * 1024;
const TEXT_LIMIT = 64 * 1024;
const DEADLINE_MS = 25_000;

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function completionText(raw: string, token: string): string {
  const value: unknown = JSON.parse(raw);
  if (!record(value) || !Array.isArray(value.choices) || value.choices.length !== 1) throw new Error("Invalid completion");
  const choice: unknown = value.choices[0];
  if (!record(choice) || !record(choice.message)) throw new Error("Invalid completion");
  const { content, tool_calls, function_call } = choice.message;
  if (tool_calls != null || function_call != null || choice.finish_reason === "tool_calls" || choice.finish_reason === "function_call") throw new Error("Unexpected action");
  if (typeof content !== "string" || !content.trim() || Buffer.byteLength(content) > TEXT_LIMIT || (token && content.includes(token))) throw new Error("Invalid completion text");
  return content;
}

function complete(provider: AssistantProvider, message: string): Promise<string> {
  const { hostname, path, port, model, token, tokenParameter } = provider;
  const body = JSON.stringify({
    model,
    messages: [
      { role: "system", content: "You are a read-only OpenAdminJS documentation consultant. Explain concepts; never claim to have executed actions or accessed user data." },
      { role: "user", content: message }
    ],
    [tokenParameter]: 800
  });
  return new Promise((resolve, reject) => {
    let req: ClientRequest | undefined;
    let settled = false;
    const deadline = Date.now() + DEADLINE_MS;
    const timer = setTimeout(() => fail(), DEADLINE_MS);
    function fail() {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error("Provider unavailable"));
      req?.destroy();
    }
    function finish(text: string) {
      if (settled) return;
      if (Date.now() >= deadline) { fail(); return; }
      settled = true;
      clearTimeout(timer);
      resolve(text);
    }
    function handleResponse(res: IncomingMessage) {
      res.on("error", fail);
      res.on("aborted", fail);
      res.on("close", () => { if (!res.complete) fail(); });
      if (settled || res.statusCode !== 200) { res.destroy(); fail(); return; }
      let size = 0;
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => {
        if (settled) return;
        size += chunk.length;
        if (size > LIMIT) { fail(); return; }
        chunks.push(chunk);
      });
      res.on("end", () => {
        if (settled) return;
        if (!res.complete) { fail(); return; }
        try { finish(completionText(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)), token)); }
        catch { fail(); }
      });
    }
    function send(address: string) {
      if (settled) return;
      if (Date.now() >= deadline) { fail(); return; }
      const options = {
        hostname: address, port, path, method: "POST", agent: false as const,
        headers: {
          host: provider.profile === "local" ? `${hostname}:${port}` : hostname,
          ...(token ? { authorization: "Bearer " + token } : {}),
          "content-type": "application/json", "content-length": Buffer.byteLength(body),
        },
        timeout: 20_000,
      };
      try {
        req = provider.profile === "local"
          ? localRequest(options, handleResponse)
          : request({
              ...options, servername: hostname, rejectUnauthorized: true,
              checkServerIdentity: (_host, cert) => checkServerIdentity(hostname, cert),
            }, handleResponse);
        req.on("timeout", fail);
        req.on("error", fail);
        req.on("close", () => { if (!settled) fail(); });
        req.end(body);
      } catch { fail(); }
    }
    if (provider.profile === "local") send(hostname);
    else void lookup(hostname, { family: 4, all: true }).then(addresses => {
      if (settled) return;
      if (!addresses.length || addresses.some(x => !publicIPv4(x.address))) { fail(); return; }
      send(addresses[0]!.address);
    }).catch(fail);
  });
}

@Injectable()
export class SafeAiService {
  enabled() { return this.config().enabled; }
  config() {
    try {
      const provider = assistantProvider(process.env);
      if (provider) return { enabled: true, provider: provider.profile, model: provider.model, credentialConfigured: Boolean(provider.token) };
    } catch { /* Invalid operator settings fail closed. Do not expose credentials or endpoints. */ }
    const profile = process.env.OPENADMIN_AI_PROVIDER?.trim() || "openai";
    return {
      enabled: false,
      provider: profile === "local" || profile === "compatible" ? profile : "openai",
      model: profile === "openai" ? "gpt-4o-mini" : null,
      credentialConfigured: Boolean((profile === "openai" ? process.env.OPENAI_API_KEY : process.env.OPENADMIN_AI_API_KEY)?.trim()),
    };
  }
  async chat(raw: unknown) {
    const provider = assistantProvider(process.env);
    if (!provider) throw new ForbiddenException("AI is disabled");
    if (typeof raw !== "string" || !raw.trim() || raw.length > 8000) throw new BadRequestException("Message must contain 1–8000 characters");
    try { return { reply: await complete(provider, raw.trim()), actionResult: null, requiresConfirmation: false }; }
    catch { throw new BadGatewayException("AI provider unavailable"); }
  }
}

import { BadRequestException } from "@nestjs/common";
import { isIP } from "node:net";

type Profile = "openai" | "compatible" | "local";
type TokenParameter = "max_completion_tokens" | "max_tokens";
export type AssistantProvider = {
  profile: Profile;
  model: string;
  token: string;
  hostname: string;
  port: number;
  path: string;
  tokenParameter: TokenParameter;
};

function invalid(): never {
  throw new BadRequestException("Invalid provider configuration");
}

function compatibleEndpoint(base: string) {
  // Validate the raw path before URL normalization. No browser data reaches it.
  const match = /^https:\/\/([a-zA-Z0-9.-]+)(?::443)?(\/[a-zA-Z0-9._~/-]*)?$/.exec(base);
  if (!match || base.length > 512 || !URL.canParse(base)) return invalid();
  const { hostname } = new URL(base);
  if (isIP(hostname) || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(hostname)) return invalid();
  const prefix = (match[2] ?? "").replace(/\/$/, "");
  if (prefix.includes("//") || prefix.split("/").some(segment => segment === "." || segment === "..")) return invalid();
  return { hostname, port: 443, path: prefix + "/chat/completions" };
}

export function assistantProvider(env: NodeJS.ProcessEnv): AssistantProvider | null {
  if (env.OPENADMIN_AI_ENABLED !== "1") return null;
  const profile = env.OPENADMIN_AI_PROVIDER?.trim() || "openai";
  if (profile !== "openai" && profile !== "compatible" && profile !== "local") return invalid();
  // The legacy OpenAI key must never fall through to another destination.
  const token = (profile === "openai" ? env.OPENAI_API_KEY : env.OPENADMIN_AI_API_KEY)?.trim() ?? "";
  if (profile !== "local" && !token) return null;
  if (token.length > 8192 || !/^[\x21-\x7e]*$/.test(token)) return invalid();
  const model = env.OPENADMIN_AI_MODEL?.trim() || (profile === "openai" ? "gpt-4o-mini" : "");
  const allowedModel = profile === "openai" ? /^[a-zA-Z0-9._-]{1,100}$/ : /^[a-zA-Z0-9][a-zA-Z0-9._/:@+\-]{0,199}$/;
  if (!allowedModel.test(model)) throw new BadRequestException("Invalid model configuration");

  const tokenParameter = env.OPENADMIN_AI_TOKEN_PARAMETER?.trim() || (profile === "openai" ? "max_completion_tokens" : "max_tokens");
  if (tokenParameter !== "max_tokens" && tokenParameter !== "max_completion_tokens") return invalid();
  if (profile === "openai") return { profile, model, token, tokenParameter, hostname: "api.openai.com", port: 443, path: "/v1/chat/completions" };
  if (profile === "compatible") {
    return { profile, model, token, tokenParameter, ...compatibleEndpoint(env.OPENADMIN_AI_BASE_URL?.trim() ?? "") };
  }
  // Explicit local-only profile. Never use the generic URL here, even if set by mistake.
  if (env.OPENADMIN_AI_BASE_URL?.trim()) return invalid();
  const port = env.OPENADMIN_AI_LOCAL_PORT?.trim() || "11434";
  if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) return invalid();
  return { profile, model, token, tokenParameter, hostname: "127.0.0.1", port: Number(port), path: "/v1/chat/completions" };
}

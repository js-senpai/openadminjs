# Read-only workspace assistant

The assistant is disabled by default. Enable it with `OPENADMIN_AI_ENABLED=1` and an operator-selected provider profile in the **API environment**. Restart the API after changes. Admin realm plus `ai.chat` (or wildcard) is still required. No API key, base URL, or provider configuration can be set from the browser, stored in assistant messages, or returned by the configuration endpoint. The assistant does not read the database, remember chats, execute tools or modify records. Do not share credentials, personal information, or confidential records with the assistant.

## Provider profiles

### OpenAI (existing behavior)

```dotenv
OPENADMIN_AI_ENABLED=1
OPENADMIN_AI_PROVIDER=openai
OPENADMIN_AI_MODEL=gpt-4o-mini
OPENAI_API_KEY=<server secret>
```

The profile and model are optional in an existing OpenAI setup; the default remains `gpt-4o-mini`. Use a text model available to your OpenAI key through Chat Completions. The default token-limit field remains `max_completion_tokens`.

### OpenAI-compatible HTTPS provider

```dotenv
OPENADMIN_AI_ENABLED=1
OPENADMIN_AI_PROVIDER=compatible
OPENADMIN_AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
OPENADMIN_AI_MODEL=<supported chat model ID>
OPENADMIN_AI_API_KEY=<server secret for this provider>
```

Use the provider's **API base** (before `/chat/completions`) and its own bearer key. For example, Gemini's [compatibility API](https://ai.google.dev/gemini-api/docs/openai) uses the base above. Other compatible services include gateways such as OpenRouter and compatible inference endpoints. Native-only APIs need an OpenAI-compatible adapter. Not every model or every provider supports the same protocol, token budget, permissions or pricing. `OPENADMIN_AI_TOKEN_PARAMETER` can override the default `max_tokens` with `max_completion_tokens` if the compatible provider requires it. The legacy OpenAI credential is never forwarded to this endpoint.

Choose a trusted service and review retention and pricing before enablement. Do not include a key in the URL. The public origin must be HTTPS on port 443 with public IPv4 DNS answers. Private network destinations, URL credentials, query strings, fragments and redirects are not supported. Requests are pinned to a verified address and use explicit TLS hostname verification. Use deployment-layer outbound access controls as well.

### Local model (Ollama, LM Studio, llama.cpp, or similar)

```dotenv
OPENADMIN_AI_ENABLED=1
OPENADMIN_AI_PROVIDER=local
OPENADMIN_AI_MODEL=<installed model ID or server alias>
OPENADMIN_AI_LOCAL_PORT=11434
```

Start a server with an OpenAI-compatible `/v1/chat/completions` endpoint on `127.0.0.1` in the **same network namespace as the API**. The default port is Ollama's; change it for LM Studio or llama.cpp. No key is needed unless the local server itself requires one. Clear `OPENADMIN_AI_BASE_URL` when selecting this profile. Do not expose an unauthenticated local model to the network. With Docker, a separate container or host process is not localhost: use a shared namespace or a reviewed public HTTPS gateway rather than pointing this profile at a container IP.

## Boundaries and rollout

- The BFF permits only the approved assistant routes, caps assistant bodies at 64 KiB, and blocks legacy streaming, conversation and artifact endpoints. The chat request accepts only one message of 1–8000 characters; HTTP configuration remains forbidden, even for wildcard administrators.
- Requests send only the system instruction and new message. DNS and transport share a 25-second deadline. Responses have a 1 MiB body limit and 64 KiB text limit. Malformed, credential-reflecting or action-bearing results are rejected; the client gets a generic upstream error. Replies are displayed as untrusted plain text.
- Keep provider quotas and cost limits at the provider or deployment boundary. The existing per-route and global throttles are not a billing guarantee.
- Roll back by selecting `openai` and the prior environment, or disable with `OPENADMIN_AI_ENABLED=0`. No migration. The registered module uses SafeAiService; do not expose the historical mutation-capable service.

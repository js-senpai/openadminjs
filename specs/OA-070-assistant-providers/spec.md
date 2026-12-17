# OA-070 — Operator-selected assistant models
- AC-01: Existing opted-in OpenAI installations retain their key, default model, endpoint, and request contract.
- AC-02: An operator can select any compatible text chat model on a public HTTPS Chat Completions provider; targets and credentials never come from user messages, requests, browser state or the database.
- AC-03: A separate opt-in local profile accepts a Chat Completions server at IPv4 loopback, defaults to Ollama's port, and does not require a secret. Validate real local inference without external traffic when available.
- AC-04: Preserve body/output bounds, plain text only, realm and permission checks, rate limits, DNS/IP pinning, TLS identity, and rejection of non-text/action responses. No credential nor configured endpoint goes to the client. Unknown or invalid configurations fail closed.
- AC-05: A failed status check offers Retry instead of claiming that AI is disabled. A failed new question cannot leave the previous answer attached to it; upstream failures show a useful error without deleting the new question.

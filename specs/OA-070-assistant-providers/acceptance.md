# Acceptance evidence

- AC-01: Existing OpenAI runtime and key use, host/TLS pinning, default token parameter, and output contract remain covered by the updated transport suite.
- AC-02: Ran a public-HTTPS transport fixture with a namespaced model, Gemini-style base path, separate compatible key and the correct host/SNI. Invalid endpoints, private DNS results and a missing provider key fail closed. No live or paid hosted calls.
- AC-03: Built the source-mode PostgreSQL/Redis test scaffold. In real Chromium, a signed-in administrator opened Assistant, asked “what is 2 plus 2?”, and the app received “2 plus 2 equals 4.” from Qwen2.5-0.5B-Instruct served by llama.cpp on 127.0.0.1:11434. No credentials, provider mocks, external calls or paid requests were used for inference. The authenticated config exposes the profile and model with no connection URL or key. This proves the configured protocol, not the quality of a small model or the installation of every local server.
- AC-04: UI tests (171), API unit tests (243), lint, and API/admin production builds passed locally. Test coverage includes strict opt-in, provider validation, response limits, rejected tool responses, deadlines and unchanged authentication/authorization.

The HTTPS profile is protocol-tested, not a certification of every hosted provider or model. No merge, release, production deployment, or schema changes. The known password-reset UI gap is outside this change.

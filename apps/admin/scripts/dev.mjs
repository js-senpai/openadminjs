import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { withNodeHeapLimit } from "../../../scripts/dev-memory.mjs";

const require = createRequire(import.meta.url);
const child = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "dev", "--turbopack", "--port", "3000"], {
  stdio: "inherit",
  env: withNodeHeapLimit({ ...process.env, NEXT_TELEMETRY_DISABLED: process.env.NEXT_TELEMETRY_DISABLED ?? "1" }, 1024)
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("error", () => { process.exitCode = 1; });
child.on("exit", code => { process.exitCode = code ?? 1; });

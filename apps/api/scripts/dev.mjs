import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { withNodeHeapLimit } from "../../../scripts/dev-memory.mjs";

const require = createRequire(import.meta.url);
const child = spawn(process.execPath, [require.resolve("@nestjs/cli/bin/nest.js"), "start", "--watch"], {
  stdio: "inherit",
  env: withNodeHeapLimit({ ...process.env, NODE_ENV: process.env.NODE_ENV || "development" }, 768)
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("error", () => { process.exitCode = 1; });
child.on("exit", code => { process.exitCode = code ?? 1; });

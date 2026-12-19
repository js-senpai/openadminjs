export function withNodeHeapLimit(env, megabytes) {
  const existing = (env.NODE_OPTIONS ?? "").replace(/(?:^|\s)--max-old-space-size(?:=\d+)?(?=\s|$)/g, " ").trim();
  return { ...env, NODE_OPTIONS: `${existing} --max-old-space-size=${megabytes}`.trim() };
}

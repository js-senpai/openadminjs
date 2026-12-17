/** PascalCase model name → kebab segment used for `*.resource.ts` file base. */
export function modelNameToResourceSlug(modelName: string): string {
  return modelName.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

export function pluralResourceSlug(slug: string): string {
  if (/(?:[^aeiou])y$/i.test(slug)) return slug.slice(0, -1) + "ies";
  if (/(s|x|z|ch|sh)$/i.test(slug)) return slug + "es";
  return slug + "s";
}

/** Resolve a Prisma model name or its route alias without guessing a new model.
 * Exact model names take precedence over normalized singular/plural aliases.
 * Strip comments and quoted strings before looking for top-level model declarations.
 */
export function resolveResourceModel(schema: string, requested: string): string | undefined {
  const clean = schema.replace(/"(?:\\.|[^"\\])*"|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, match => match.replace(/[^\r\n]/g," "));
  const names = Array.from(clean.matchAll(/(?:^|\n)\s*model\s+([A-Za-z][A-Za-z0-9_]*)\s*\{/g), match => match[1]!);
  if (names.includes(requested)) return requested;
  const alias = modelNameToResourceSlug(requested).replace(/[ _]+/g,"-");
  const matches = names.filter(name => {
    const slug = modelNameToResourceSlug(name).replace(/_/g,"-");
    return slug === alias || pluralResourceSlug(slug) === alias;
  });
  if (matches.length > 1) throw new Error("Ambiguous resource name; use the exact Prisma model name.");
  return matches[0];
}

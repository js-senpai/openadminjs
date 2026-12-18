import { roleBlueprints } from "../access/catalog";

export function canGrantPermissions(operator: readonly string[], requested: readonly string[]): boolean {
  return operator.includes("*") || requested.every(permission => permission !== "*" && operator.includes(permission));
}

export function isBuiltInAdminRole(name: string): boolean {
  return roleBlueprints.some(role => role.name === name);
}

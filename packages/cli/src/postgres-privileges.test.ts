import { expect, it } from "vitest";
import { analyzePostgresPrivilegeProbe, postgresPrivilegeGuidance } from "./postgres-privileges.js";

it("distinguishes missing PostgreSQL privileges from an unreachable database", () => {
  expect(analyzePostgresPrivilegeProbe(1, "OPENADMINJS_MISSING_PRIVILEGES:schema-create,createdb")).toEqual({
    reachable: true, schemaCreate: false, createdb: false
  });
  expect(analyzePostgresPrivilegeProbe(1, "connection refused")).toEqual({
    reachable: false, schemaCreate: null, createdb: null
  });
  expect(analyzePostgresPrivilegeProbe(0, "success")).toEqual({ reachable: true, schemaCreate: true, createdb: true });
  expect(postgresPrivilegeGuidance("schema-create")).toContain("GRANT USAGE, CREATE ON SCHEMA public");
  expect(postgresPrivilegeGuidance("createdb")).toContain("CREATEDB");
});

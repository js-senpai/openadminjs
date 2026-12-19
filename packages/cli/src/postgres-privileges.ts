export const POSTGRES_PRIVILEGE_PROBE_SQL = `DO $openadminjs$
DECLARE missing text[] := ARRAY[]::text[];
BEGIN
  IF NOT has_schema_privilege(current_user, 'public', 'USAGE') OR NOT has_schema_privilege(current_user, 'public', 'CREATE') THEN
    missing := array_append(missing, 'schema-create');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = current_user AND rolcreatedb) THEN
    missing := array_append(missing, 'createdb');
  END IF;
  IF cardinality(missing) > 0 THEN
    RAISE EXCEPTION 'OPENADMINJS_MISSING_PRIVILEGES:%', array_to_string(missing, ',');
  END IF;
END
$openadminjs$;`;

export const POSTGRES_SCHEMA_CREATE_PROBE_SQL = `DO $openadminjs$
BEGIN
  IF NOT has_schema_privilege(current_user, 'public', 'USAGE') OR NOT has_schema_privilege(current_user, 'public', 'CREATE') THEN
    RAISE EXCEPTION 'OPENADMINJS_MISSING_PRIVILEGES:schema-create';
  END IF;
END
$openadminjs$;`;

export function analyzePostgresPrivilegeProbe(status: number | null, output: string) {
  if (status === 0) return { reachable: true, schemaCreate: true, createdb: true };
  const marker = output.match(/OPENADMINJS_MISSING_PRIVILEGES:([a-z,-]+)/)?.[1];
  if (marker) {
    const missing = new Set(marker.split(","));
    return { reachable: true, schemaCreate: !missing.has("schema-create"), createdb: !missing.has("createdb") };
  }
  return { reachable: false, schemaCreate: null, createdb: null };
}

export function postgresPrivilegeGuidance(kind: "schema-create" | "createdb" | "unreachable", packageManager = "pnpm") {
  if (kind === "schema-create") {
    return `The PostgreSQL role cannot create objects in schema public. Ask a database administrator to run GRANT USAGE, CREATE ON SCHEMA public TO your_app_role; then rerun ${packageManager} run db:migrate.`;
  }
  if (kind === "createdb") {
    return `The PostgreSQL role needs CREATEDB to run Prisma migrate dev and create a shadow database. Ask a database administrator to grant CREATEDB, or use ${packageManager} run db:migrate:deploy for already-created migrations.`;
  }
  return "Could not verify PostgreSQL privileges. Check DATABASE_URL connectivity and rerun the command.";
}

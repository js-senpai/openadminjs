export const POSTGRES_DB_INIT_SCHEMA_PROBE_SQL = `DO $openadminjs$
BEGIN
  IF NOT has_schema_privilege(current_user, 'public', 'USAGE') OR NOT has_schema_privilege(current_user, 'public', 'CREATE') THEN
    RAISE EXCEPTION 'OPENADMINJS_MISSING_PRIVILEGES:schema-create';
  END IF;
END
$openadminjs$;`;

export function postgresDbInitPreflightError(status, output) {
  if (status === 0) return null;
  if (/OPENADMINJS_MISSING_PRIVILEGES:schema-create/.test(output)) {
    return "The PostgreSQL role cannot create objects in schema public. Ask a database administrator to run GRANT USAGE, CREATE ON SCHEMA public TO your_app_role; then rerun pnpm db:init.";
  }
  return "Could not verify PostgreSQL privileges. Check DATABASE_URL connectivity and rerun pnpm db:init.";
}

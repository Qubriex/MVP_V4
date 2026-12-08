// migrations/0013_database_role.js — which database this is (QBX-034).
// The startup guard (core/deployEnv.js) creates the same table before any
// migration runs, so it can refuse the wrong database first; this migration
// keeps the schema complete for the structural SQL check.
import * as dal from '../core/db/dal.js';

export const id = '0013_database_role';

export async function up() {
  await dal.exec('CREATE TABLE IF NOT EXISTS qbx_database_role (id INTEGER PRIMARY KEY, role TEXT NOT NULL, marked_at TEXT NOT NULL);');
}

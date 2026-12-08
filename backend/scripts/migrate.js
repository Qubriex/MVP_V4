// scripts/migrate.js — apply pending migrations (npm run migrate).
// QBX-034: refuses a database marked "production" unless --production is
// passed (tech lead only). Run migrations on staging first.
import 'dotenv/config';
import { migrate } from '../core/db/migrate.js';
import { close } from '../core/db/dal.js';
import { assertScriptMayWrite } from '../core/deployEnv.js';

try {
  await assertScriptMayWrite({ allowProduction: process.argv.includes('--production'), purpose: 'migrations' });
  const applied = await migrate();
  console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date.');
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await close();
}

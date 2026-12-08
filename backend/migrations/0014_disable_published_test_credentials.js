// migrations/0014_disable_published_test_credentials.js — QBX-035, step 4.
// The test tenant's password and PIN were published in the docs, so on the
// production database every test account gets a fresh random secret nobody
// knows. Staging and local databases are untouched (they are re-seeded from
// QBX_TEST_PASSWORD / QBX_TEST_PIN). Sign-in is already refused on production
// (core/testTenant.js); this makes the published values useless even so.
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import * as dal from '../core/db/dal.js';
import { databaseRole } from '../core/deployEnv.js';

export const id = '0014_disable_published_test_credentials';

const unknowable = () => bcrypt.hashSync(crypto.randomBytes(24).toString('base64url'), 10);

export async function up() {
  if ((await databaseRole()) !== 'production') return;
  const h = unknowable();
  await dal.run('UPDATE institutions SET password_hash = ? WHERE is_test = 1', h);
  await dal.run('UPDATE institution_users SET password_hash = ? WHERE institution_id IN (SELECT id FROM institutions WHERE is_test = 1) AND password_hash IS NOT NULL', h);
  await dal.run('UPDATE employer_users SET password_hash = ? WHERE employer_id IN (SELECT id FROM employers WHERE is_test = 1)', h);
  await dal.run('UPDATE admin_users SET password_hash = ? WHERE is_test = 1', h);
  await dal.run('UPDATE learners SET pin_hash = ? WHERE institution_id IN (SELECT id FROM institutions WHERE is_test = 1) AND pin_hash IS NOT NULL', unknowable());
}

// QBX-002: the Home page card and /verify/QBX-DEMO-0000 show the same record.
import fs from 'fs';
import path from 'path';
import { DEMO } from './demoPassport';

test('QBX-002: the landing card is drawn from the demo record, not its own list', () => {
  const hero = fs.readFileSync(path.join(__dirname, '../components/public/HeroDemo.js'), 'utf8');
  const verify = fs.readFileSync(path.join(__dirname, '../pages/Verify.js'), 'utf8');
  expect(hero).toMatch(/from '..\/..\/utils\/demoPassport'/);
  expect(verify).toMatch(/from '..\/utils\/demoPassport'/);
  expect(hero).not.toMatch(/\['home\.s1'/);
  expect(verify).not.toMatch(/skills: \[/);
});

test('QBX-002: the record has the labels the landing page promises', () => {
  expect(DEMO.skills.map(s => [s.nameKey, s.label])).toEqual([['home.s1', 'Confirmed'], ['home.s2', 'Confirmed'], ['home.s3', 'Partial']]);
});

// scripts/build-java-runtime.js — a small Java runtime for server-side Java
// grading (QBX-024), made at build time: Eclipse Temurin 21 (open source, no
// account, no cost), cut down with jlink to the compiler and the base module
// (about 50 MB). Written to backend/runtime/jre, which the API function ships
// (vercel.json includeFiles). Skips work when it is already there.
import { execSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../runtime/jre');
const URL_JDK = 'https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse';

export function buildJavaRuntime({ log = console.log } = {}) {
  if (fs.existsSync(path.join(OUT, 'bin/java'))) { log(`Java runtime already at ${OUT}`); return OUT; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qbx-jdk-'));
  log('Downloading Temurin 21 for the Java grader…');
  execSync(`curl -fsSL -o jdk.tar.gz "${URL_JDK}" && tar -xzf jdk.tar.gz`, { cwd: tmp, stdio: 'inherit' });
  const jdk = fs.readdirSync(tmp).find(d => d.startsWith('jdk'));
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  execSync(`"${path.join(tmp, jdk, 'bin/jlink')}" --add-modules java.base,jdk.compiler,jdk.zipfs --strip-debug --no-header-files --no-man-pages --compress=zip-6 --output "${OUT}"`, { stdio: 'inherit', env: { PATH: process.env.PATH } });
  fs.rmSync(tmp, { recursive: true, force: true });
  log(`Java runtime ready at ${OUT}`);
  return OUT;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) buildJavaRuntime();

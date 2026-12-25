import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';

/** Runs both phone apps in a browser. Builds them with Flutter when needed, or always with --build. */
const apps = [['passenger', 5001], ['driver', 5002]] as const;
for (const [name, port] of apps) {
  const dir = path.resolve('apps', name);
  const out = path.join(dir, 'build', 'web');
  if (process.argv.includes('--build') || !existsSync(path.join(out, 'main.dart.js'))) {
    console.log(`Building the ${name} app. The first build takes a few minutes.`);
    const r = spawnSync('flutter', ['build', 'web', '--release', '--no-web-resources-cdn'], { cwd: dir, stdio: 'inherit', shell: process.platform === 'win32' });
    if (r.status !== 0) { console.error('The build failed. Flutter 3.44 or newer must be on your PATH.'); process.exit(1); }
  }
  express().use(express.static(out, { setHeaders: (res) => res.setHeader('cache-control', 'no-cache') })).listen(port, () => console.log(`${name}: http://localhost:${port}`));
}

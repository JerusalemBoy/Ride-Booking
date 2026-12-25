import { spawn, type ChildProcess } from 'node:child_process';
import { Socket } from 'node:net';
import './make-env.ts';

/** Prepares the database and runs every backend service, the simulated drivers, the admin dashboard and the website together. */
const { env, pool } = await import('@navuka/config');
if (!env.DEMO_MODE) { console.error('Set DEMO_MODE=true in .env to run the demo.'); process.exit(1); }

const reachable = (url: string) => new Promise<boolean>((resolve) => {
  const { hostname, port } = new URL(url);
  const s = new Socket().setTimeout(2000);
  const end = (ok: boolean) => { s.destroy(); resolve(ok); };
  s.once('connect', () => end(true)).once('error', () => end(false)).once('timeout', () => end(false)).connect(Number(port), hostname);
});
for (const [name, url] of [['PostgreSQL', env.DATABASE_URL], ['Redis', env.REDIS_URL]] as const) {
  if (!(await reachable(url))) { console.error(`${name} is not running at ${new URL(url).host}. Start it with: docker compose up -d postgres redis`); process.exit(1); }
}
const { migrate } = await import('./migrate.ts');
const { seed } = await import('./seed.ts');
await migrate();
await seed();
await pool.end();

const services: [string, string[]][] = [
  ['api', ['run', '-s', 'api']], ['realtime', ['run', '-s', 'realtime']], ['dispatcher', ['run', '-s', 'dispatcher']], ['simulator', ['run', '-s', 'simulator']], ['admin', ['run', '-s', 'admin']], ['website', ['run', '-s', 'website']],
];
const children: ChildProcess[] = [];
let stopping = false;
const stop = (code: number) => { if (stopping) return; stopping = true; for (const c of children) c.kill('SIGTERM'); setTimeout(() => process.exit(code), 1500); };
for (const [name, args] of services) {
  if (name === 'simulator') for (let i = 0; i < 40 && !(await fetch(`http://localhost:${env.API_PORT}/ready`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 250));
  const c = spawn('npm', args, { stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' });
  for (const s of [c.stdout, c.stderr]) s!.on('data', (d: Buffer) => { for (const line of d.toString().trimEnd().split('\n')) console.log(`[${name}] ${line}`); });
  c.on('exit', (code) => { if (!stopping) { console.error(`${name} stopped with code ${code}`); stop(1); } });
  children.push(c);
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
console.log(`
Navuka demo. Everything is simulated: drivers, positions, messages and payments.
  API          http://localhost:${env.API_PORT}/docs
  Website      http://localhost:3001
  Admin        http://localhost:3000     superadmin@demo.navuka.example / navuka-demo
  Passenger    +91 90000 00001 (app: see README)
  Driver       +91 91000 00001 (app: see README)
`);

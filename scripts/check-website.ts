/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium, type Page } from 'playwright';

/**
 * Visits every page of a running website in a real browser: status, titles, structured data, broken links, narrow screens and accessibility.
 * Then it fills in every form against the real API, in demo mode. Run: npm run check:website -- http://localhost:3001
 */
const site = (process.argv[2] ?? 'http://localhost:3001').replace(/\/$/, '');
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const problems: string[] = [];
const expect = (ok: unknown, what: string) => { if (!ok) problems.push(what); };
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});

const start = ['/', ...[...(await (await fetch(`${site}/sitemap.xml`)).text()).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]!).pathname)];
const queue = [...new Set(start)];
const seen = new Set(queue);
const titles = new Map<string, string>();
const anchors: [string, string, string][] = [];
const ids = new Map<string, Set<string>>();

async function visit(page: Page, path: string): Promise<void> {
  const errors: string[] = [];
  const note = (m: { type(): string; text(): string }) => { if (m.type() === 'error') errors.push(m.text()); };
  const crash = (e: Error) => errors.push(e.message);
  page.on('console', note); page.on('pageerror', crash);
  const r = await page.goto(site + path, { waitUntil: 'load' });
  expect(r?.status() === 200, `${path}: status ${r?.status()}`);
  const facts = await page.evaluate(() => ({
    title: document.title, h1: document.querySelectorAll('h1').length, description: document.querySelector<HTMLMetaElement>('meta[name=description]')?.content ?? '',
    canonical: document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href ?? '', image: document.querySelector<HTMLMetaElement>('meta[property="og:image"]')?.content ?? '',
    data: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent ?? ''), links: [...document.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? ''), ids: [...document.querySelectorAll('[id]')].map((e) => e.id),
    unnamed: [...document.querySelectorAll('img:not([alt])')].length,
  }));
  expect(facts.h1 === 1, `${path}: ${facts.h1} main headings`);
  expect(facts.description.length >= 50 && facts.description.length <= 170, `${path}: description has ${facts.description.length} characters`);
  expect(facts.canonical, `${path}: no canonical address`); expect(facts.image, `${path}: no sharing image`); expect(!facts.unnamed, `${path}: image without a text alternative`);
  expect(!titles.has(facts.title), `${path}: same title as ${titles.get(facts.title)}`);
  titles.set(facts.title, path); ids.set(path, new Set(facts.ids));
  for (const d of facts.data) try { JSON.parse(d); } catch { problems.push(`${path}: structured data is not valid JSON`); }
  for (const href of facts.links) {
    const url = new URL(href, site + path);
    if (url.origin !== site) continue;
    if (url.hash) anchors.push([path, url.pathname, url.hash.slice(1)]);
    if (!seen.has(url.pathname)) { seen.add(url.pathname); queue.push(url.pathname); }
  }
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.evaluate(axe);
    const found = await page.evaluate(async () => ((await (window as any).axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] })).violations as any[]).map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n: any) => n.target.join(' ')).join(' ; ')}`));
    for (const f of found) problems.push(`${path} (${scheme}): ${f}`);
  }
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(over <= 0, `${path}: ${over} pixels too wide at ${width}`);
  }
  for (const e of errors) problems.push(`${path}: ${e}`);
  page.off('console', note); page.off('pageerror', crash);
}
await Promise.all(Array.from({ length: 3 }, async () => {
  const page = await (await browser.newContext()).newPage();
  for (let next = queue.shift(); next; next = queue.shift()) await visit(page, next);
}));
for (const [from, path, id] of anchors) expect(ids.get(path)?.has(id), `${from}: link to ${path}#${id}, which does not exist`);
console.log(`${ids.size} pages visited`);
expect((await fetch(`${site}/no-such-page`)).status === 404, 'An unknown address does not answer 404');

// ---------- Forms ----------
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
page.setDefaultTimeout(10_000);
const step = async (name: string, work: () => Promise<void>) => { try { await work(); console.log(`ok  ${name}`); } catch (e) { problems.push(`${name}: ${(e as Error).message.split('\n')[0]}`); } };
let reference = '';
const email = 'visitor@example.com';

await step('fares change with the destination', async () => {
  await page.goto(`${site}/pricing`);
  const before = await page.locator('summary', { hasText: 'Auto' }).first().innerText();
  await page.getByLabel('To', { exact: true }).selectOption({ label: 'Whitefield Railway Station' });
  await page.waitForFunction((old) => [...document.querySelectorAll('summary')].some((s) => s.innerText.includes('Auto') && s.innerText !== old), before);
  await page.locator('summary', { hasText: 'Auto' }).first().click();
  await page.getByText('You pay').filter({ visible: true }).first().waitFor();
  await page.getByLabel('To', { exact: true }).selectOption({ label: 'Mysuru Palace' });
  await page.locator('summary', { hasText: 'Intercity car' }).waitFor();
  await page.getByLabel('From', { exact: true }).selectOption({ label: 'Hebbal Flyover' });
  await page.getByLabel('To', { exact: true }).selectOption({ label: 'Hebbal Flyover' });
  await page.getByText('Choose two different places.').first().waitFor();
});
await step('the phone menu opens, moves and closes', async () => {
  await page.goto(site);
  await page.getByText('Menu', { exact: true }).click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Safety' }).click();
  await page.waitForURL('**/safety');
  expect(!(await page.locator('header details').getAttribute('open')), 'The menu stays open after a choice');
});
await step('the contact form names what is wrong, then gives a reference', async () => {
  await page.goto(`${site}/contact`);
  await page.getByRole('button', { name: 'Send the message' }).click();
  await page.getByText('Enter your name.').waitFor();
  await page.getByLabel('Your name').fill('Test Visitor'); await page.getByLabel('Email').fill(email); await page.getByLabel('Your message').fill('I left a blue umbrella in the car.');
  await page.getByRole('button', { name: 'Send the message' }).click();
  reference = await page.locator('text=/^NW-[A-Z0-9]{8}$/').innerText();
});
await step('the sender can check the message, and nobody else', async () => {
  await page.goto(`${site}/grievance-redressal`);
  const form = page.locator('#status');
  await form.getByLabel('Reference').fill(reference); await form.getByLabel('Email you used').fill('other@example.com');
  await form.getByRole('button').click(); await form.getByText('was not found').waitFor();
  await form.getByLabel('Email you used').fill(email);
  await form.getByRole('button').click(); await form.getByText('Waiting for an answer').waitFor();
});
await step('a driver registers', async () => {
  const digits = String(Date.now()).slice(-8);
  await page.goto(`${site}/drive`);
  await page.getByLabel('Mobile number').fill('12'); await page.getByRole('button', { name: 'Send the code' }).click(); await page.locator('#register [role=alert]').waitFor();
  await page.getByLabel('Mobile number').fill(`98${digits}`); await page.getByRole('button', { name: 'Send the code' }).click();
  const code = (await page.locator('form strong').innerText()).trim();
  await page.getByLabel('6-digit code').fill(code === '000000' ? '111111' : '000000'); await page.getByRole('button', { name: 'Continue' }).click(); await page.getByText('That code is wrong').waitFor();
  await page.getByLabel('6-digit code').fill(code); await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Full name, as on your licence').fill('Test Driver');
  await page.getByRole('button', { name: 'Save my details' }).click(); await page.getByText('Choose at least one.').waitFor();
  expect((await page.getByLabel('Full name, as on your licence').inputValue()) === 'Test Driver', 'The form loses what was typed after an error');
  await page.getByLabel('Registration number').fill(`KA 05 ${digits.slice(-5)}`); await page.getByLabel('Make').fill('Bajaj'); await page.getByLabel('Model').fill('RE'); await page.getByLabel('Colour').fill('Yellow'); await page.getByLabel('Auto', { exact: true }).check();
  await page.getByRole('button', { name: 'Save my details' }).click(); await page.getByText('Your details are saved').waitFor();
  await page.goto(`${site}/drive`);
  await page.getByLabel('Mobile number').fill(`98${digits}`); await page.getByRole('button', { name: 'Send the code' }).click();
  await page.getByLabel('6-digit code').fill((await page.locator('form strong').innerText()).trim()); await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByText('This number is already registered').waitFor();
});
await browser.close();
if (problems.length) { console.error(`\n${problems.length} problems\n${[...new Set(problems)].join('\n')}`); process.exit(1); }
console.log('No problems found');

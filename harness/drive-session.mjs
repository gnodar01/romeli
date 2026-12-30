// Usage: node harness/drive-session.mjs <outdir>  (requires the harness): q keeps the session, Q forgets it.
import { BASE, checker, launch } from './lib.mjs';

const out = process.argv[2] ?? '.';
const browser = await launch();
const { check, done } = checker();
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 640 });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const keys = async (...ks) => {
  for (const k of ks) {
    if (k.length > 1) await page.keyboard.press(k);
    else await page.keyboard.type(k);
    await sleep(40);
  }
  await sleep(250);
};
const header = () => page.$eval('header', (e) => e.textContent.replace(/\s+/g, ' ').trim());
const tabCount = () => page.$$eval('.tabs > *', (e) => e.length);
const calls = () => page.evaluate(() => window.__calls.splice(0));
const open = async (query = '') => {
  await page.goto(BASE + '/browser.html' + query);
  await sleep(1200);
  await keys('n'); // decline the tidy-up prompt
};

await open();
const rows = await page.$$eval('.current .row', (rs) => rs.map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
const linux = rows.findIndex((r) => r.startsWith('▸ linux/'));
for (let i = 0; i < linux; i++) await keys('j');
await keys('l', 't'); // into linux/, then a second tab (tabNew's default key may differ; checked below)
const before = { header: await header(), tabs: await tabCount() };
await page.screenshot({ path: `${out}/session-before.png` });

await keys('q');
check((await calls()).some((c) => c[0] === 'window.close'), 'q closes the window');
await open();
check((await header()) === before.header, `q keeps the location: ${before.header} → ${await header()}`);
check((await tabCount()) === before.tabs, `q keeps the tabs (${before.tabs}) → ${await tabCount()}`);
await page.screenshot({ path: `${out}/session-after-q.png` });

// A restored session is used once: closing any other way (here: reload) forgets it.
await open();
check((await tabCount()) === 1 && (await header()) !== before.header, 'a session restores only once');

// Q forgets it
for (let i = 0; i < linux; i++) await keys('j');
await keys('l', 'Q');
check((await calls()).some((c) => c[0] === 'window.close'), 'Q closes the window');
await open();
check((await tabCount()) === 1 && (await header()) !== before.header, 'Q forgets the session');

// reveal with a session: an extra transient tab that never accumulates
await keys('j', 'l'); // somewhere other than root
await keys('q');
await open('?reveal=' + encodeURIComponent('https://kernel.org'));
const t1 = await tabCount();
check(t1 === 2, `reveal after a session adds one tab (${t1})`);
await keys('q');
await open('?reveal=' + encodeURIComponent('https://kernel.org'));
check((await tabCount()) === t1, `reopening does not accumulate tabs (${await tabCount()})`);
await page.screenshot({ path: `${out}/session-reveal.png` });

check(errors.length === 0, `no console errors: ${errors.join(' | ')}`);
await browser.close();
done();

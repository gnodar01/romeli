// Two same-named folders side by side (the browsers allow it; importing a bookmarks file twice makes it):
// romeli shows them as one tag and stays usable, the launch prompt offers to merge them, and u undoes it.
// Seeded by `?dupfolders` (harness/shim.ts).
import { BASE, checker, launch } from './lib.mjs';
const out = process.argv[2] ?? '.';
const browser = await launch();
const { check, done } = checker();
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 640 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const press = async (k, mod) => {
  if (mod) await page.keyboard.down(mod);
  await page.keyboard.press(k);
  if (mod) await page.keyboard.up(mod);
  await sleep(200);
};
const type = async (s) => { await page.keyboard.type(s, { delay: 25 }); await sleep(250); };
const all = (sel) => page.$$eval(sel, (rs) => rs.map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
const text = (sel) => page.$eval(sel, (e) => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => null);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const rows = () => all('.current .row');

// 1. The prompt names them; refusing still leaves a working, merged display.
await page.goto(BASE + '/browser.html?dupfolders'); await sleep(1200);
const prompt = (await text('.overlay-backdrop')) ?? '';
console.log('1 prompt:', prompt);
check(/same name side by side/.test(prompt) && prompt.includes('mystuff') && prompt.includes('2 folders'), 'the tidy-up prompt lists the same-named folders');
await shot('60-dupfolders-prompt');
await press('n'); await sleep(200);
const root = await rows();
console.log('1 root:', root);
check(root.filter((r) => r.startsWith('▸ mystuff/')).length === 1, 'two same-named folders show as one tag');
await press('/'); await type('mystuff'); await press('Enter');
await press('l'); await sleep(200);
const inside = await rows();
console.log('1 inside:', inside);
check(inside.length === 3 && inside.some((r) => r.includes('only one')) && inside.some((r) => r.includes('only two')), 'the tag holds both folders\' bookmarks (Hacker News once)');
const p0 = await text('footer');
await press('j'); await press('j');
check((await text('footer')) !== p0, 'navigation keeps working');
await shot('61-dupfolders-merged-view');

// 2. Accepting merges them; u undoes it.
await page.goto(BASE + '/browser.html?dupfolders'); await sleep(1200);
await press('y'); await sleep(600);
const msg = await text('footer');
console.log('2 after tidy:', msg);
await press('/'); await type('mystuff'); await press('Enter'); await press('l'); await sleep(200);
check((await rows()).length === 3, 'after merging, the one folder holds the union');
await press('u'); await sleep(600);
check((await text('footer'))?.includes('undid'), 'u undoes the tidy-up');
await press('h'); await sleep(200);
check((await rows()).filter((r) => r.includes('mystuff/')).length === 1, 'still one tag after undo (two folders again, shown merged)');

done(errors);
await browser.close();

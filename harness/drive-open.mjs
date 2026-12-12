// Checks: how items open (current tab / new tab / no normal window left).
// Usage: node harness/drive-open.mjs <outdir>  (requires the harness)
import { BASE, checker, launch } from './lib.mjs';

const browser = await launch();
const { check, done } = checker();
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 640 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const press = async (k) => { await page.keyboard.press(k); await sleep(150); };
const rows = () => page.$$eval('.current .row', (rs) => rs.map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
const calls = () => page.evaluate(() => window.__calls.splice(0));

await page.goto(BASE + '/browser.html');
await sleep(1200);
await press('n'); await sleep(500); // decline the normalization prompt
// go to the first item (tag rows end in "name/ count")
for (let depth = 0; depth < 4; depth++) {
  const rs = await rows();
  const idx = rs.findIndex((r) => !/\/ \d+$/.test(r));
  if (idx >= 0) { await page.keyboard.type('gg'); await sleep(200); if (idx === rs.length - 1) await page.keyboard.press('G'); else for (let i = 0; i < idx; i++) await press('j'); await sleep(200); break; }
  await press('g'); await press('g'); await press('l');
}

// 2: the open variants differ in focus and in whether romeli closes. The cursor stays on the item.
const names = (c) => c.map((x) => x[0]);
await calls();
await press('l');
let c = await calls();
check(JSON.stringify(names(c)) === '["tabs.update","windows.update"]', `l: open in the current tab and focus it: ${JSON.stringify(c)}`);
await press('o');
c = await calls();
check(JSON.stringify(names(c)) === '["tabs.update"]', `o: open in the current tab, keep focus on romeli: ${JSON.stringify(c)}`);
await press('O');
c = await calls();
check(c.length === 1 && c[0][0] === 'tabs.create' && c[0][1].active === false, `O: new background tab, stay: ${JSON.stringify(c)}`);
await page.keyboard.down('Shift'); await press('Enter'); await page.keyboard.up('Shift');
c = await calls();
check(JSON.stringify(names(c)) === '["tabs.create","windows.update","window.close"]' && c[0][1].active === true, `S-Enter: new tab, focus, close romeli: ${JSON.stringify(c)}`);
await press('Enter');
c = await calls();
check(JSON.stringify(names(c)) === '["tabs.update","windows.update","window.close"]', `Enter: open, focus, close romeli: ${JSON.stringify(c)}`);

// 13: with no normal window, opening creates one instead of a tab inside romeli's popup
await page.evaluate(() => { window.__noWindows = true; });
await calls();
await press('l');
c = await calls();
console.log('no windows:', JSON.stringify(c));
check(JSON.stringify(names(c)) === '["windows.create"]' && c[0][1].url.length === 1 && c[0][1].focused === true, 'no normal window: l opens a focused new window');
await press('o');
c = await calls();
check(JSON.stringify(names(c)) === '["windows.create"]' && c[0][1].focused === false, 'no normal window: o opens the window without focusing it');
await page.evaluate(() => { window.__noWindows = false; });

check(errors.length === 0, `no page errors: ${errors.join('; ')}`);
await browser.close();
done();

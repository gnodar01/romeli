import { BASE, checker, launch } from './lib.mjs';
const out = process.argv[2] ?? '.';
const browser = await launch();
const { check, done } = checker();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const type = async (s) => { await page.keyboard.type(s, { delay: 30 }); await sleep(150); };
const press = async (k) => { await page.keyboard.press(k); await sleep(150); };
const val = () => page.$eval('.tag-input input', (i) => i.value);
const comps = () => page.$$eval('.completions .row', (rs) => rs.map((r) => r.textContent.trim())).catch(() => []);

await page.setViewport({ width: 680, height: 420 });
await page.goto(BASE + '/create.html?url=' + encodeURIComponent('https://github.com/sharkdp/fd') + '&title=fd%20-%20a%20simple%20find');
await sleep(1000);
console.log('focused field is tags:', await page.evaluate(() => document.activeElement?.closest('.tag-input') !== null));
await type('lin');           console.log('lin →', (await comps()).slice(0, 3));
await press('Tab');          console.log('tab →', await val());
await type('term');          console.log('term →', (await comps()).slice(0, 2));
await press('Tab');          console.log('tab →', await val());
await type(', too');         console.log('too →', (await comps()).slice(0, 2));
await press('Tab');          console.log('tab →', await val());
await type('cl');            console.log('cl →', (await comps()).slice(0, 2));
await press('Tab');          console.log('tab →', await val());
await page.screenshot({ path: `${out}/10-create.png` });
// C-w deletes back one level, then Tab completes again
const before = await val();
await type('tmp/x');
await page.keyboard.down('Control'); await press('w'); await press('w'); await page.keyboard.up('Control');
check((await val()) === before, `C-w deletes back one level per press: ${JSON.stringify([before, await val()])}`);
await press('Enter');
console.log('Enter cycles to:', await page.evaluate(() => document.activeElement?.closest('label')?.textContent?.trim().slice(0, 4)));
await page.keyboard.down('Meta'); await press('Enter'); await page.keyboard.up('Meta');
await sleep(600);
console.log('locations:', await page.evaluate(() => window.__api.locations('https://github.com/sharkdp/fd')));
console.log('calls:', JSON.stringify(await page.evaluate(() => window.__calls)));

// C-u clears whichever field has focus (name, url, tags)
await page.goto(BASE + '/create.html?url=' + encodeURIComponent('https://yazi-rs.github.io'));
await sleep(1000);
const clearKey = async () => { await page.keyboard.down('Control'); await press('u'); await page.keyboard.up('Control'); };
for (const [label, sel] of [['tags', '.tag-input input'], ['name', 'input[placeholder^="(defaults"]'], ['url', 'input.url']]) {
  await page.focus(sel);
  check(!!(await page.$eval(sel, (i) => i.value)), `${label} field has text before C-u`);
  await clearKey();
  check((await page.$eval(sel, (i) => i.value)) === '', `C-u clears the ${label} field`);
}
await page.goto(BASE + '/create.html?url=' + encodeURIComponent('https://github.com/sharkdp/fd') + '&title=fd');
await sleep(800);
await page.focus('input[placeholder^="(defaults"]');
await clearKey();
await page.keyboard.down('Meta'); await press('z'); await page.keyboard.up('Meta');
const afterUndo = await page.$eval('input[placeholder^="(defaults"]', (i) => i.value);
// (puppeteer can't trigger editing commands such as undo in Chrome, so this is only checked on Firefox)
if ((process.env.TARGET ?? 'firefox') === 'firefox') check(afterUndo === 'fd', `the browser's own undo brings back what C-u cleared: ${JSON.stringify(afterUndo)}`);

// existing URL → edit mode
await page.goto(BASE + '/create.html?url=' + encodeURIComponent('https://yazi-rs.github.io'));
await sleep(1000);
console.log('edit heading:', await page.$eval('.box-title', (e) => e.textContent), '| tags:', await val());

// jump ranking in browser
await page.setViewport({ width: 1180, height: 640 });
await page.goto(BASE + '/browser.html');
await sleep(1000);
await press('z'); await type('kern');
console.log('jump rows:', (await page.$$eval('.picker .row', (rs) => rs.map((r) => r.textContent.trim()))).slice(0, 3));
await press('Enter'); console.log('jumped to:', await page.$eval('header', (e) => e.textContent.trim()));
await page.screenshot({ path: `${out}/11-preview.png` });

await page.goto(BASE + '/options.html');
await sleep(1000);
await page.screenshot({ path: `${out}/12-options.png` });
console.log('option rows:', await page.$$eval('.table .row', (r) => r.length));
await page.type('input.filter', 'abc'); await sleep(100);
await page.keyboard.down('Control'); await press('u'); await page.keyboard.up('Control');
check((await page.$eval('input.filter', (i) => i.value)) === '', 'options: C-u clears a single-line field');
const jsonBefore = await page.$eval('textarea.json', (t) => t.value);
await page.focus('textarea.json');
await page.keyboard.down('Control'); await press('u'); await page.keyboard.up('Control');
check((await page.$eval('textarea.json', (t) => t.value)) === jsonBefore, 'options: C-u leaves the multi-line JSON box alone');
console.log('ERRORS:', errors);
done(errors);
await browser.close();

// Checks: how items open (current tab / new tab / no normal window left).
// Usage: node harness/drive-open.mjs <outdir>  (requires the harness)
import { BASE, checker, launch } from './lib.mjs';

const out = process.argv[2] ?? '.';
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
// O: the "open in…" menu, one flat list: [hdr, current tab, NEW TAB*, new window, hdr, no group*, work, (untitled), new group…, (Firefox: hdr, no container*, Personal)]
const isFirefox = (process.env.TARGET ?? 'firefox') === 'firefox';
const html = () => page.content();
const downs = async (n) => { for (let i = 0; i < n; i++) await press('j'); };
await press('O');
check((await html()).includes('open in') && (await html()).includes('new group…'), 'O: opens the menu');
check(isFirefox === (await html()).includes('no container'), 'O: container section only in Firefox');
await page.screenshot({ path: `${out}/open-in-default.png` });
await press('Enter');
c = await calls();
check(c.length === 1 && c[0][0] === 'tabs.create' && c[0][1].active === false && !c[0][1].cookieStoreId, `O Enter: plain new background tab, stay: ${JSON.stringify(c)}`);

// current tab, chosen explicitly
await press('O'); await press('k'); await press(' '); await press('Enter');
c = await calls();
check(JSON.stringify(names(c)) === '["tabs.update"]', `O → current tab: replaces the page: ${JSON.stringify(c)}`);

// a group upgrades "current tab" to a new tab; an existing group is joined
await press('O'); await press('k'); await press(' '); await downs(4); await press(' ');
await page.screenshot({ path: `${out}/open-in-group.png` });
await press('Enter');
c = await calls();
check(JSON.stringify(names(c)) === '["tabs.create","tabs.group"]' && c[1][1].groupId === 5 && c[1][1].tabIds.length === 1, `O → work (from current tab): new tab joins the group: ${JSON.stringify(c)}`);

// space on the chosen group clears it again
await press('O'); await downs(3); await press(' '); await press(' '); await press('Enter');
c = await calls();
check(JSON.stringify(names(c)) === '["tabs.create"]', `O → work, Space again: no group: ${JSON.stringify(c)}`);

// new group: Space edits the name in the row, Enter leaves the field, Enter opens
await press('O'); await downs(5); await press(' ');
await page.keyboard.type('junk');
await page.screenshot({ path: `${out}/open-in-new-group-editing.png` });
const fieldBg = await page.$eval('.field.editing', (e) => getComputedStyle(e).backgroundColor);
const fieldFg = await page.$eval('.field.editing textarea', (e) => getComputedStyle(e).color);
check(fieldBg === 'rgb(40, 42, 54)' && fieldFg === 'rgb(248, 248, 242)', `new group field is an inset box in the normal colors: ${fieldBg} / ${fieldFg}`);
await page.keyboard.down('Control'); await press('u'); await page.keyboard.up('Control');
check((await page.$eval('.field.editing textarea', (e) => e.value)) === '', 'new group: C-u clears the field');
await page.keyboard.type('session'); await press('Enter');
check((await html()).includes('new group: session'), 'new group: the typed name stays in the row');
await press(' '); await page.keyboard.type('2'); await press('Escape'); // Space re-enters the field; Esc leaves it
check((await html()).includes('new group: session2'), 'new group: Space edits again, Esc keeps the text');
await page.screenshot({ path: `${out}/open-in-new-group.png` });
await press('Enter');
c = await calls();
check(JSON.stringify(names(c)) === '["tabs.create","tabs.group","tabGroups.update"]' && c[1][1].createProperties?.windowId === 1 && c[2][2].title === 'session2', `O → new group "session2": ${JSON.stringify(c)}`);

// new window drops an existing group and greys existing groups out
await press('O'); await downs(3); await press(' '); // work
await press('k'); await press('k'); await press(' '); // back up to new window and choose it
check(/class="[^"]*\boff\b/.test(await html()), 'new window: existing groups are greyed out');
await press('Enter');
c = await calls();
check(JSON.stringify(names(c)) === '["windows.create"]' && c[0][1].focused === false, `O → new window (group dropped): ${JSON.stringify(c)}`);

// container (Firefox), with a group
if (isFirefox) {
  await press('O'); await downs(3); await press(' '); await downs(4); await press(' ');
  await page.screenshot({ path: `${out}/open-in-container.png` });
  await press('Enter');
  c = await calls();
  check(JSON.stringify(names(c)) === '["tabs.create","tabs.group"]' && c[0][1].cookieStoreId === 'firefox-container-1' && c[1][1].groupId === 5, `O → group work + container Personal: ${JSON.stringify(c)}`);
}

// Shift+Enter in the menu focuses the page and closes romeli
await press('O');
await page.keyboard.down('Shift'); await press('Enter'); await page.keyboard.up('Shift');
c = await calls();
check(JSON.stringify(names(c)) === '["tabs.create","windows.update","window.close"]' && c[0][1].active === true, `O, S-Enter: open, focus, close romeli: ${JSON.stringify(c)}`);

// J / K jump between sections (wrapping): first row of the next, last row of the previous
const cur = () => page.$eval('.menu .row.cursor', (r) => r.textContent.replace(/\s+/g, ' ').trim());
await press('O');
await page.keyboard.down('Shift'); await press('J');
check((await cur()).startsWith('no group'), `O, J: top of the tab group section: ${await cur()}`);
await press('K'); await press('K');
const lastRow = await cur();
check(lastRow.startsWith(isFirefox ? 'Personal' : 'new group'),`O, K from the first section wraps to the last row: ${lastRow}`);
await page.keyboard.up('Shift');
await press('Escape');

// Escape cancels everything
await press('O'); await press('Escape');
c = await calls();
check(c.length === 0 && !(await html()).includes('new group…'), `O, Esc: opens nothing: ${JSON.stringify(c)}`);

// openNew is unbound by default, S-Enter is as before
await page.keyboard.down('Shift'); await press('Enter'); await page.keyboard.up('Shift');
c = await calls();
check(JSON.stringify(names(c)) === '["tabs.create","windows.update","window.close"]' && c[0][1].active === true, `S-Enter: new tab, focus, close romeli: ${JSON.stringify(c)}`);
await press('Enter');
c = await calls();
check(JSON.stringify(names(c)) === '["tabs.update","windows.update","window.close"]', `Enter: open, focus, close romeli: ${JSON.stringify(c)}`);

// choose the window by title: long titles stay on one line unless the cursor is on them
const LONG = 'A very long window title that cannot possibly fit in the menu on a single line, '.repeat(2);
await page.evaluate((long) => {
  window.__windows = [
    { id: 1, type: 'normal', title: 'Inbox', tabs: [{ id: 10, windowId: 1, active: true }] },
    { id: 2, type: 'normal', title: long, tabs: [{ id: 20, windowId: 2, active: true }, { id: 21, windowId: 2 }] },
  ];
}, LONG);
await press('O');
check((await html()).includes('Inbox'), 'O with two windows: window section lists titles');
await press('J'); await press('j');
const rowH = (sel) => page.$eval(sel, (e) => e.getBoundingClientRect().height);
const base = await page.$eval('.menu .row:not(.cursor):not(:has(.hdr))', (e) => e.getBoundingClientRect().height);
check((await cur()).startsWith('A very long'), `window 2 under the cursor: ${(await cur()).slice(0, 30)}`);
check((await rowH('.menu .row.cursor')) > base * 1.5, 'long window title wraps on the cursor row');
await press(' ');
await press('k');
const offH = await page.$$eval('.menu .row', (rs) => rs.find((r) => !r.classList.contains('cursor') && r.textContent.includes('A very long'))?.getBoundingClientRect().height);
check(offH !== undefined && offH <= base + 1, `long title is one line off the cursor: ${offH} vs ${base}`);
await press('J'); await press('j');
check((await html()).includes('reading') && !(await html()).includes('>work<'), 'group rows follow the chosen window');
await press('Escape');
await press('O'); await press('J'); await press('j'); await press(' '); await press('Enter');
c = await calls();
check(c.length === 1 && c[0][0] === 'tabs.create' && c[0][1].windowId === 2, `O → window 2: opens a tab there: ${JSON.stringify(c)}`);
await page.evaluate(() => { window.__windows = []; });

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

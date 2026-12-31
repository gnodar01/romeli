// Checks: save-window (the form, saving, closing the tabs) and reopening a saved session in a fresh window.
// Usage: node harness/drive-session-save.mjs <outdir>  (requires the harness)
import { BASE, checker, launch } from './lib.mjs';

const out = process.argv[2] ?? '.';
const browser = await launch();
const { check, done } = checker();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const press = async (k) => { await page.keyboard.press(k); await sleep(150); };
const chord = async (mod, k) => { await page.keyboard.down(mod); await press(k); await page.keyboard.up(mod); await sleep(300); };
const calls = () => page.evaluate(() => window.__calls.splice(0));
const text = (sel) => page.$eval(sel, (e) => e.textContent.replace(/\s+/g, ' ').trim());
const isFirefox = (process.env.TARGET ?? 'firefox') === 'firefox';
const where = (url) => page.evaluate((u) => window.__api.locations(u), url);

await page.setViewport({ width: 680, height: 380 });

// ---- 1: the form
await page.goto(BASE + '/session.html');
await sleep(1200);
const summary = await text('.summary');
const tabsN = isFirefox ? 8 : 7;
const pages = isFirefox ? 6 : 5; // a, b, c(+dup), d, yazi, (e)
const sessionPages = 5; // the seeded session below: a, b, c, d, e
check(summary.startsWith(`${tabsN} tabs`), `summary counts the tabs: ${summary}`);
check(summary.includes(`${pages - 1} new, 1 already bookmarked, 1 skipped`), `summary splits new / existing / skipped: ${summary}`);
const body = await page.$eval('.form', (e) => e.textContent);
check(body.includes('groups: work, untitled'), 'summary lists the groups');
check(!isFirefox || body.includes('containers: Personal'), 'summary lists containers (Firefox only)');
const name = await page.$eval('input[placeholder^="name"]', (i) => i.value);
const tags = `sessions/${name}`;
check(/^\d{4}-\d\d-\d\d-\d{4}$/.test(name), `the session name is prefilled with the date-time: ${name}`);
check(await page.evaluate(() => document.activeElement?.placeholder?.startsWith('name')), 'the session name field has focus');
check((await page.$eval('.chips', (e) => e.textContent)).includes(`${tags}/`), 'the chip shows the full tag under sessions/');
await page.screenshot({ path: `${out}/save-window-form.png` });

// ---- 2: save (no closing)
await press('Enter'); // on to the tags field
await page.keyboard.type('saved/extra', { delay: 20 });
await chord('Meta', 'Enter');
let c = await calls();
check(c.some((x) => x[0] === 'window.close') && !c.some((x) => x[0] === 'tabs.remove'), `save closes the popup but no tabs: ${JSON.stringify(c)}`);
const a = await where('https://example.com/a');
const cc = await where('https://example.com/c');
const d = await where('https://example.com/d');
check(a.length === 2 && a.some((l) => l === `${tags}/_group_work`) && a.some((l) => l === 'saved/extra'), `group tab: marker sub-tag plus the extra tag: ${a}`);
check(cc.some((l) => l === tags) && cc.some((l) => l === 'saved/extra'), `plain tab: the session tag itself: ${cc}`);
check(d.some((l) => l === `${tags}/_group_untitled`), `untitled group: ${d}`);
const yazi = await where('https://yazi-rs.github.io');
check(yazi.length >= 2 && yazi.some((l) => l.startsWith(tags)), `already bookmarked: keeps its tags and gains the session: ${yazi}`);
if (isFirefox) check((await where('https://example.com/e')).includes(`${tags}/_container_Personal`), 'Firefox: container marker');
else check((await where('https://example.com/e')).length === 0, 'Chrome: no containers');

// ---- 3: highlighted tabs only
await page.goto(BASE + '/session.html?highlight');
await sleep(1200);
const hs = await text('.summary');
check(hs.startsWith('2 tabs (highlighted)'), `several highlighted tabs: only those are saved: ${hs}`);

// ---- 4: close after saving, with confirmation
await page.goto(BASE + '/session.html');
await sleep(1200);
await page.keyboard.down('Alt'); await page.keyboard.press('KeyC'); await page.keyboard.up('Alt'); await sleep(300);
check((await text('.close')).includes('[x]'), 'Alt+C toggles close-after-saving');
await page.screenshot({ path: `${out}/save-window-close.png` });
await chord('Meta', 'Enter');
check((await page.content()).includes('Close tabs'), 'closing asks first');
check((await page.content()).includes('stays open: about:blank'), 'the confirmation names the tab that is not saved');
await page.screenshot({ path: `${out}/save-window-confirm.png` });
await press('n');
c = await calls();
check(!c.some((x) => x[0] === 'tabs.remove' || x[0] === 'window.close'), `N: nothing saved or closed: ${JSON.stringify(c)}`);
await chord('Meta', 'Enter');
await press('y');
await sleep(300);
c = await calls();
const removed = c.find((x) => x[0] === 'tabs.remove')?.[1] ?? [];
check(JSON.stringify([...removed].sort()) === JSON.stringify(isFirefox ? [11, 12, 13, 14, 15, 16, 17] : [11, 12, 13, 14, 15, 16]), `y: closes exactly the saved tabs, duplicates too: ${JSON.stringify(removed)}`);

// ---- 5: reopen a session from romeli. The harness tree is per page load, so seed one by hand (and poke a change event).
await page.setViewport({ width: 1180, height: 640 });
await page.goto(BASE + '/browser.html');
await sleep(1200);
await press('n'); await sleep(400); // decline the normalization prompt
await page.evaluate(() => {
  window.__api.seed({
    sessions: { test: {
      Gamma: 'https://example.com/c',
      _group_work: { Alpha: 'https://example.com/a', Beta: 'https://example.com/b' },
      _group_untitled: { Delta: 'https://example.com/d' },
      _container_Personal: { Epsilon: 'https://example.com/e' },
    } },
  });
  const any = [...window.__api.nodes.values()].find((n) => n.url);
  return (globalThis.browser ?? globalThis.chrome).bookmarks.update(any.id, { title: any.title });
});
await sleep(600);
await press('g'); await press('s'); // gs: go to sessions/
check((await text('header')).includes('sessions/'), `gs goes to sessions/: ${await text('header')}`);
await sleep(300);
await calls();
await press('O');
check((await page.content()).includes('open in'), 'O on a session tag opens the menu');
await page.screenshot({ path: `${out}/session-open-menu.png` });
await press('Enter');
await sleep(500);
c = await calls();
const names = c.map((x) => x[0]);
const win = c.find((x) => x[0] === 'windows.create');
const tabsMade = c.filter((x) => x[0] === 'tabs.create');
check(!!win && names.indexOf('windows.create') === 0, `a fresh window, not a tab: ${JSON.stringify(names)}`);
check(tabsMade.every((x) => x[1].active === false && x[1].windowId === 2), 'the rest open as background tabs of that window');
const groupCalls = c.filter((x) => x[0] === 'tabs.group');
const titles = c.filter((x) => x[0] === 'tabGroups.update').map((x) => x[2].title);
check(groupCalls.length === 2 && JSON.stringify(titles) === '["work"]', `groups are recreated (untitled stays untitled): ${JSON.stringify(c.filter((x) => /group/i.test(x[0])))}`);
const opened = [win[1].url, ...tabsMade.map((x) => x[1].url)];
check(opened.length === sessionPages && new Set(opened).size === sessionPages, `every page of the session opens once: ${JSON.stringify(opened)}`);
if (isFirefox) {
  const withStore = [win[1], ...tabsMade.map((x) => x[1])].filter((p) => p.cookieStoreId);
  check(withStore.length === 1 && withStore[0].url === 'https://example.com/e' && withStore[0].cookieStoreId === 'firefox-container-1', 'Firefox: the container tab reopens in its container');
}
await page.screenshot({ path: `${out}/session-browse.png` });

console.log('ERRORS:', errors);
done(errors);
await browser.close();

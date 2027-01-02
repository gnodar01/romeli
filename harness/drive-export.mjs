// Checks exporting views (E in the T dialog and in a view tab, and the options page): the picker,
// download vs. copy, the three formats, and that the exported web page renders. Seeded views: harness/shim.ts.
import { BASE, checker, launch } from './lib.mjs';
const out = process.argv[2] ?? '.';
const browser = await launch();
const { check, done } = checker();
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 700 });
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
const shot = (p, n) => p.screenshot({ path: `${out}/${n}.png` });

// Record what the page saves (Blob + <a download>) and copies instead of really doing it.
const spy = () => {
  window.__saved = [];
  window.__copied = [];
  const blobs = new Map();
  const create = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (b) => { const u = create(b); blobs.set(u, b); return u; };
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) blobs.get(this.href)?.text().then((t) => window.__saved.push({ name: this.download, text: t }));
  };
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => void window.__copied.push(t) }, configurable: true });
};
await page.evaluateOnNewDocument(spy);
const saved = () => page.evaluate(() => window.__saved);
const copied = () => page.evaluate(() => window.__copied);

await page.goto(BASE + '/browser.html'); await sleep(1200);
await press('n'); // dismiss the tidy-up prompt

// 1. E does nothing in a normal tab
await press('E');
check(!(await page.$('.picker')), 'E is ignored in a normal tab');

// 2. T dialog: E on the cursor's view, Enter downloads the importable bookmarks
await press('T');
await press('E');
check(!!(await page.$('.picker')), 'E in the views dialog opens the format picker');
const formats = await all('.picker .row');
console.log('2 formats:', formats);
check(formats.length === 3 && formats[0].startsWith('importable bookmarks') && formats[1].startsWith('markdown') && formats[2].startsWith('web page'), 'picker lists the three formats');
await shot(page, '50-export-picker');
check(!(await page.$('.picker textarea')), 'no text box in the format list');
const selIdx = () => page.$$eval('.picker .row', (rs) => rs.findIndex((r) => r.classList.contains('sel')));
check((await selIdx()) === 0, 'starts on the first format');
await press('j'); await press('j'); await press('j');
check((await selIdx()) === 2, 'j moves down (and stops at the end)');
await press('k');
check((await selIdx()) === 1, 'k moves up');
await press('G');
check((await selIdx()) === 2, 'G jumps to the last');
await press('g'); await press('g');
check((await selIdx()) === 0, 'gg jumps to the first');
await press('Escape');
check(!(await page.$('.picker')), 'Esc closes the list');
await press('E');
await press('Enter'); await sleep(300);
let s = await saved();
console.log('2 saved:', s.map((x) => x.name));
check(s.length === 1 && s[0].name === 'linux-stuff.bookmarks.html', 'downloads <view>.bookmarks.html');
check(s[0]?.text.startsWith('<!DOCTYPE NETSCAPE-Bookmark-file-1>') && s[0].text.includes('<DT><H3'), 'a Netscape bookmarks file with folders');
check(!(await page.$('.picker')), 'the picker closes');
check((await text('.dialog .foot'))?.includes('saved linux-stuff.bookmarks.html'), 'says what it saved');

// Shift+Enter copies markdown
await press('E'); await press('j');
await page.keyboard.down('Shift'); await page.keyboard.press('Enter'); await page.keyboard.up('Shift'); await sleep(300);
const c = await copied();
check(c.length === 1 && c[0].startsWith('# linux stuff\n') && /\d+ bookmarks? in \d+ tags?/.test(c[0]), 'Shift+Enter copies the markdown');
check(c[0]?.includes('\n## '), 'markdown has headings per tag');

// both views selected: one file each
await press(' '); await press(' ');
await press('E'); await press('Enter'); await sleep(400);
s = await saved();
check(s.length === 3 && s[1].name.endsWith('.bookmarks.html') && s[2].name.endsWith('.bookmarks.html') && s[1].name !== s[2].name, 'two selected views download one file each');

// 3. a view tab: E → web page
await page.reload(); await sleep(1200); await press('n');
await press('T'); await press('Enter'); await sleep(300);
check((await all('header .tab')).length === 2, 'opened the view as a tab');
await press('E');
await press('G'); // the last format: the web page
await press('Enter'); await sleep(300);
s = await saved();
check(s.length === 1 && s[0].name === 'linux-stuff.html', 'view tab exports <view>.html');
const html = s[0]?.text ?? '';
check(html.includes('<details open') && html.includes('<nav aria-label="Contents">') && html.includes('id="romeli-export"'), 'web page has contents, sections and the data block');
check((html.match(/<script/g) ?? []).length === 2, 'only the data block and the small expand/collapse script');
await shot(page, '51-view-tab-after-export');

// 4. the exported page renders
const viewer = await browser.newPage();
await viewer.setViewport({ width: 900, height: 700 });
const viewerErrors = [];
viewer.on('pageerror', (e) => viewerErrors.push(String(e)));
await viewer.setContent(html, { waitUntil: 'load' });
const info = await viewer.evaluate(() => ({
  h1: document.querySelector('h1')?.textContent,
  details: document.querySelectorAll('details').length,
  tocLinks: document.querySelectorAll('nav a').length,
  links: document.querySelectorAll('ul.items a').length,
  bg: getComputedStyle(document.documentElement).backgroundColor,
  dataOk: !!JSON.parse(document.getElementById('romeli-export').textContent).tags,
}));
console.log('4 page:', info);
check(info.h1 === 'linux stuff' && info.details > 0 && info.tocLinks === info.details && info.links > 0, 'page shows title, ToC, sections and links');
check(info.bg === 'rgb(40, 42, 54)', 'page paints the Dracula theme');
check(info.dataOk && !viewerErrors.length, 'embedded JSON parses and the page has no errors');
await shot(viewer, '52-exported-page');
await viewer.evaluate(() => document.querySelector('details > summary')?.click());
await sleep(100);
check(await viewer.evaluate(() => !document.querySelector('details').open), 'sections collapse');
const openCount = () => viewer.evaluate(() => [...document.querySelectorAll('details')].filter((d) => d.open).length);
check(await viewer.evaluate(() => !document.getElementById('tools').hidden), 'the buttons are shown when JavaScript runs');
await viewer.click('#tools button[data-open="0"]');
check((await openCount()) === 0, 'collapse all closes every section');
await shot(viewer, '53-exported-page-collapsed');
await viewer.click('#tools button[data-open="1"]');
check((await openCount()) === info.details, 'expand all opens every section');
// without JavaScript the buttons stay hidden
const plain = await browser.newPage();
// (WebDriver BiDi in Firefox can't turn scripting off, so drop the page's script, as a stripping viewer would.)
await plain.setContent(html.replace(/<script>[\s\S]*?<\/script>/, ''), { waitUntil: 'load' });
check(await plain.evaluate(() => getComputedStyle(document.getElementById('tools')).display === 'none'), 'without JavaScript there are no buttons');
await plain.close();
await viewer.close();

// 5. options page
await page.goto(BASE + '/options.html'); await sleep(1200);
const titles = await all('.box-title');
check(titles.includes('export a view'), 'options page has the export block');
const exportBox = await page.evaluateHandle(() => [...document.querySelectorAll('section.box')].find((x) => x.querySelector('.box-title')?.textContent === 'export a view'));
const el = exportBox.asElement();
await el.evaluate((e) => e.scrollIntoView());
const buttons = await el.$$('button');
const before = (await saved()).length;
await buttons[1].click(); await sleep(500);
const cc = await copied();
check(cc.length >= 1 && cc.at(-1).includes('<DT><A HREF='), 'options: copy puts the bookmarks file on the clipboard');
await buttons[0].click(); await sleep(500);
check((await saved()).length === before + 1, 'options: download saves a file');
await shot(page, '54-options-export');

done(errors);
await browser.close();

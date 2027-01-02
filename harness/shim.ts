/**
 * Dev-only stand-in for the WebExtension API, so the UI can run as a plain page (vite dev server +
 * puppeteer) with a seeded in-memory bookmark tree. With TARGET=chrome it imitates Chrome: the tree
 * has Chrome's shape, the API is exposed as `chrome` (not `browser`), and there's no commands.update.
 */
import { MemoryKV, MockBookmarks } from '../tests/mock';

const isChrome = __TARGET__ === 'chrome';

type Listener = (...args: unknown[]) => void;
const event = () => {
  const ls = new Set<Listener>();
  return {
    addListener: (f: Listener) => ls.add(f),
    removeListener: (f: Listener) => ls.delete(f),
    fire: (...a: unknown[]) => ls.forEach((f) => f(...a)),
  };
};

const api = new MockBookmarks(isChrome ? 'chrome' : 'firefox');
api.seed({
  linux: {
    terminal: { Alacritty: 'https://alacritty.org', 'kitty terminal': 'https://sw.kovidgoyal.net/kitty/' },
    kernel: { 'The Linux Kernel Archives': 'https://kernel.org' },
    'Arch Wiki': 'https://wiki.archlinux.org',
  },
  linus: { 'Linus on GitHub': 'https://github.com/torvalds' },
  tool: {
    CLI: { ripgrep: 'https://github.com/BurntSushi/ripgrep', yazi: 'https://yazi-rs.github.io' },
    cloud: {},
  },
  music: { Bandcamp: 'https://bandcamp.com' },
  'news, blogs': { 'LWN / Linux Weekly News': 'https://lwn.net' },
  'a / b testing': {},
  'Hacker News': 'https://news.ycombinator.com',
});
// a second tag for yazi
await api.create({ parentId: [...api.nodes.values()].find((n) => n.title === 'terminal')!.id, title: 'yazi', url: 'https://yazi-rs.github.io' });
// a duplicate copy in one folder (shown once; the launch prompt offers to merge it)
await api.create({ parentId: [...api.nodes.values()].find((n) => n.title === 'kernel')!.id, title: 'kernel.org', url: 'https://kernel.org' });

// `?dupfolders`: two folders with one name side by side, as importing a bookmarks file twice makes (shown as one tag; the launch prompt offers to merge them)
if (location.search.includes('dupfolders')) {
  const other = [...api.nodes.values()].find((n) => n.title === 'linux')!.parentId!;
  for (const extra of ['one', 'two']) {
    const f = await api.create({ parentId: other, title: 'mystuff' });
    await api.create({ parentId: f.id, title: 'Hacker News', url: 'https://news.ycombinator.com' });
    await api.create({ parentId: f.id, title: `only ${extra}`, url: `https://${extra}.example` });
  }
}

// `?sessions`: two saved sessions already exist (for the save-window name completion)
if (location.search.includes('sessions')) {
  api.seed({ sessions: { alpha: { Old2: 'https://old.example/2' }, work: { foo: { Old1: 'https://old.example/1' } } } });
}

const onCreated = event(), onRemoved = event(), onChanged = event(), onMoved = event(), storageChanged = event();
const onChildrenReordered = event(), onImportEnded = event(), onMessage = event();
/** Lets drive scripts send a runtime message, as the background does. */
(globalThis as any).__message = (msg: unknown) => onMessage.fire(msg);
const wrap = <A extends unknown[], R>(f: (...a: A) => Promise<R>, ev: { fire: Listener }) =>
  async (...a: A) => {
    const r = await f(...a);
    setTimeout(() => ev.fire(), 0);
    return r;
  };

const kv = (area: string) => {
  const m = new MemoryKV();
  return {
    get: (k: string | string[] | null) => m.get(typeof k === 'string' ? [k] : k),
    set: async (items: Record<string, unknown>) => {
      await m.set(items);
      storageChanged.fire(items, area);
    },
    remove: async (keys: string | string[]) => {
      await m.remove([keys].flat());
      storageChanged.fire(Object.fromEntries([keys].flat().map((k) => [k, {}])), area);
    },
  };
};

// storage.session survives a reload of the tab (like the real one survives closing romeli's window).
const sessionArea = (() => {
  const K = 'harness.session';
  const load = (): Record<string, unknown> => JSON.parse(sessionStorage.getItem(K) ?? '{}');
  const save = (o: Record<string, unknown>) => sessionStorage.setItem(K, JSON.stringify(o));
  return {
    get: async (k: string | string[] | null) => {
      const all = load();
      if (k === null) return all;
      return Object.fromEntries([k].flat().filter((x) => x in all).map((x) => [x, all[x]]));
    },
    set: async (items: Record<string, unknown>) => {
      save({ ...load(), ...items });
      storageChanged.fire(items, 'session');
    },
    remove: async (keys: string | string[]) => {
      const all = load();
      for (const x of [keys].flat()) delete all[x];
      save(all);
      storageChanged.fire(Object.fromEntries([keys].flat().map((x) => [x, {}])), 'session');
    },
  };
})();

// Views (storage.local) over the tree above; drive-views.mjs relies on these.
const localArea = kv('local');
const t = (tag: string, op = '+', not = false) => ({ op, not, ref: { tag } });
const v = (name: string, op = '+', not = false) => ({ op, not, ref: { var: name } });
await localArea.set({
  views: {
    v: 1,
    vars: [
      { id: 'v1', name: 'term_cli', expr: [t('linux/terminal'), t('tool/CLI', '&')] },
      { id: 'v2', name: 'linuxy', expr: [t('linux'), t('linus')] },
    ],
    views: [
      { id: 'w1', name: 'linux stuff', expr: [v('linuxy'), t('linux/kernel', '&', true)] },
      { id: 'w2', name: 'cli', expr: [t('tool/CLI'), v('term_cli')] },
    ],
  },
});

const calls: unknown[] = [];
(globalThis as any).__calls = calls;
(globalThis as any).__api = api;

/** Stand-in for Chrome's `_favicon` endpoint: a coloured square per host. */
const fakeFavicon = (path: string) => {
  const host = new URL(new URLSearchParams(path.split('?')[1]).get('pageUrl') ?? '').host;
  const hue = [...host].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 0);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="3" fill="hsl(${hue},60%,60%)"/></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
};

const commands = [
  { name: 'open-browser', description: 'Open the romeli bookmark browser', shortcut: isChrome ? '⌃⇧M' : 'Alt+Shift+M' },
  { name: 'create-bookmark', description: 'Bookmark the current page with romeli', shortcut: isChrome ? '⌃⇧B' : 'Alt+Shift+B' },
  { name: 'save-window', description: "Save this window's tabs as a session with romeli", shortcut: isChrome ? '⌃⇧W' : 'Alt+Shift+W' },
];

/** The tabs of window 1 for save-window (`?highlight` marks two of them, so only those are saved). */
const hl = location.search.includes('highlight');
const T = (id: number, url: string, title: string, extra: Record<string, unknown> = {}) => ({
  id, windowId: 1, index: id - 10, url, title, active: id === 10, highlighted: hl ? id === 11 || id === 12 : id === 10, groupId: -1, ...extra,
});
(globalThis as any).__tabs ??= [
  T(10, 'about:blank', 'New Tab'),
  T(11, 'https://example.com/a', 'Alpha', { groupId: 5 }),
  T(12, 'https://example.com/b', 'Beta', { groupId: 5 }),
  T(13, 'https://example.com/c', 'Gamma'),
  T(14, 'https://example.com/c', 'Gamma again'),
  T(15, 'https://example.com/d', 'Delta', { groupId: 6 }),
  T(16, 'https://yazi-rs.github.io', 'yazi'),
  ...(isChrome ? [] : [T(17, 'https://example.com/e', 'Epsilon', { cookieStoreId: 'firefox-container-1' })]),
];

const ext = {
  bookmarks: {
    getTree: () => api.getTree(),
    create: wrap(api.create.bind(api), onCreated),
    move: wrap(api.move.bind(api), onMoved),
    update: wrap(api.update.bind(api), onChanged),
    remove: wrap(api.remove.bind(api), onRemoved),
    removeTree: wrap(api.removeTree.bind(api), onRemoved),
    onCreated,
    onRemoved,
    onChanged,
    onMoved,
  },
  storage: { sync: kv('sync'), local: localArea, session: sessionArea, onChanged: storageChanged },
  windows: {
    getLastFocused: async () =>
      (globalThis as any).__noWindows ? { id: 99, type: 'popup' } : { id: 1, type: 'normal', tabs: [{ id: 10, windowId: 1, active: true, url: 'about:blank' }] },
    getAll: async () => (globalThis as any).__windows ?? [],
    get: async (id: number) => ((globalThis as any).__windows ?? []).find((w: any) => w.id === id) ?? Promise.reject(new Error('no window')),
    update: async (id: number, p: unknown) => calls.push(['windows.update', id, p]),
    create: async (p: unknown) => {
      calls.push(['windows.create', p]);
      return { id: 2, tabs: [{ id: 20 }] };
    },
  },
  tabs: {
    query: async ({ windowId }: { windowId?: number } = {}) => (globalThis as any).__tabs.filter((t: any) => windowId === undefined || t.windowId === windowId),
    remove: async (ids: unknown) => calls.push(['tabs.remove', ids]),
    update: async (id: number, p: unknown) => calls.push(['tabs.update', id, p]),
    create: async (p: unknown) => {
      calls.push(['tabs.create', p]);
      return { id: 100 + calls.length, windowId: 1 };
    },
    group: async (p: unknown) => {
      calls.push(['tabs.group', p]);
      return (p as { groupId?: number }).groupId ?? 7;
    },
  },
  tabGroups: {
    get: async (id: number) => ({ id, title: id === 5 ? 'work' : '' }),
    query: async ({ windowId }: { windowId?: number } = {}) =>
      windowId === 2
        ? [{ id: 8, title: 'reading', color: 'green', windowId: 2 }]
        : [
            { id: 5, title: 'work', color: 'blue', windowId: 1 },
            { id: 6, title: '', color: 'red', windowId: 1 },
          ],
    update: async (id: number, p: unknown) => calls.push(['tabGroups.update', id, p]),
  },
  ...(isChrome
    ? {}
    : { contextualIdentities: { query: async () => [{ cookieStoreId: 'firefox-container-1', name: 'Personal', color: 'blue' }] } }),
  commands: isChrome
    ? { getAll: async () => commands }
    : { getAll: async () => commands, update: async () => {}, reset: async () => {} },
  runtime: { getURL: (p: string) => (p.startsWith('/_favicon/') ? fakeFavicon(p) : '/' + p), onMessage },
};
if (isChrome) Object.assign(ext.bookmarks, { onChildrenReordered, onImportEnded });
(globalThis as any)[isChrome ? 'chrome' : 'browser'] = ext;
window.close = () => calls.push(['window.close']);

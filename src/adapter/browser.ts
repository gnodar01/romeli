import { OrderStore } from '../core/order';
import type { RestoreEntry, TabInfo } from '../core/session';
import { Store } from '../core/store';
import type { SortKey } from '../core/sort';
import { ViewStore } from '../core/views/store';
import type { BookmarksApi, KVStore } from '../core/types';
import { mergeBindings, type Bindings } from '../core/keymap';
import { sanitizeTheme, themeCss, type Theme } from '../core/theme';
import { ext } from '../platform/ext';
import { platform } from '../platform';
import type { WindowInfo } from './openMenu';
import { effectiveWhere, planGroup, type GroupInfo, type GroupTarget } from './openTarget';
import { pickWindow, pushRecent } from './windows';

export const bookmarksApi: BookmarksApi = {
  getTree: () => ext.bookmarks.getTree() as never,
  create: (d) => ext.bookmarks.create(d) as never,
  move: (id, dest) => ext.bookmarks.move(id, dest) as never,
  update: (id, c) => ext.bookmarks.update(id, c) as never,
  remove: (id) => ext.bookmarks.remove(id),
  removeTree: (id) => ext.bookmarks.removeTree(id),
};

export const syncKV: KVStore = {
  get: (keys) => ext.storage.sync.get(keys) as Promise<Record<string, unknown>>,
  set: (items) => ext.storage.sync.set(items),
  remove: (keys) => ext.storage.sync.remove(keys),
};

export const localKV: KVStore = {
  get: (keys) => ext.storage.local.get(keys) as Promise<Record<string, unknown>>,
  set: (items) => ext.storage.local.set(items),
  remove: (keys) => ext.storage.local.remove(keys),
};

/** Views live in storage.local: they can outgrow storage.sync's quota (so they stay on this device). */
export function createViewStore(): ViewStore {
  return new ViewStore(localKV);
}

/** Pass the view store so that renaming or moving a tag rewrites the views that reference it. */
export function createStore(views?: ViewStore): Store {
  return new Store(bookmarksApi, new OrderStore(syncKV), platform.resolveRoots, views);
}

// ------------------------------------------------------------------ session

const SESSION_KEY = 'session';

/** The saved UI session (`storage.session`: survives closing romeli, not a browser restart). Shape: ui/browser/session.ts. */
export async function loadSession(): Promise<unknown> {
  return (await ext.storage.session.get(SESSION_KEY))[SESSION_KEY];
}

export async function saveSession(session: unknown): Promise<void> {
  await ext.storage.session.set({ [SESSION_KEY]: session });
}

export async function clearSession(): Promise<void> {
  await ext.storage.session.remove(SESSION_KEY);
}

// ------------------------------------------------------------------ settings

export type { SortKey };

export interface Settings {
  sort: SortKey;
  reverse: boolean;
  tagsFirst: boolean;
  /** Offer to tidy up when the browser opens: folder names containing ',' or '/', and duplicate copies in one folder. */
  askNormalize: boolean;
  /** What actions that close romeli after opening a page do: keep the session for next time, or quit and forget it. */
  closeBehavior: 'persist' | 'quit';
  /** In the save-window form: close the saved tabs once they're bookmarked. */
  closeAfterSave: boolean;
  bindings: Partial<Record<string, string[]>>;
}

export const DEFAULT_SETTINGS: Settings = { sort: 'alpha', reverse: false, tagsFirst: true, askNormalize: true, closeBehavior: 'persist', closeAfterSave: false, bindings: {} };

export async function loadSettings(): Promise<Settings> {
  const { settings } = await ext.storage.sync.get('settings');
  return { ...DEFAULT_SETTINGS, ...(settings as Partial<Settings> | undefined) };
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await loadSettings()), ...patch };
  await ext.storage.sync.set({ settings: next });
  return next;
}

/** The effective bindings; actions this browser lacks (platform.hiddenActions) are left unbound. */
export function bindingsOf(s: Settings): Bindings {
  const b = mergeBindings(s.bindings);
  for (const a of platform.hiddenActions) b[a] = [];
  return b;
}

// ------------------------------------------------------------------ theme

/** Stored in its own `storage.sync` key (not in `settings`) to keep each item well under the quota. */
const THEME_KEY = 'theme';
/** Synchronous copy of the generated CSS, so pages paint with the custom theme from the first frame. */
const THEME_CACHE = 'romeli-theme-css';

export const isCssColor = (v: string): boolean => CSS.supports('color', v);

let ctx: CanvasRenderingContext2D | null = null;
/** Any CSS color as #rrggbb (alpha dropped), via the canvas's color normalization. */
export function cssColorToHex(c: string): string {
  ctx ??= document.createElement('canvas').getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillStyle = c;
  const v = ctx.fillStyle;
  if (v.startsWith('#')) return v;
  const m = v.match(/[\d.]+/g);
  return m ? '#' + m.slice(0, 3).map((n) => Math.round(+n).toString(16).padStart(2, '0')).join('') : '#000000';
}

export async function loadTheme(): Promise<Theme> {
  const { [THEME_KEY]: raw } = await ext.storage.sync.get(THEME_KEY);
  return sanitizeTheme(raw, isCssColor).theme;
}

export async function saveTheme(theme: Theme): Promise<Theme> {
  const clean = sanitizeTheme(theme, isCssColor).theme;
  if (Object.keys(clean).length) await ext.storage.sync.set({ [THEME_KEY]: clean });
  else await ext.storage.sync.remove(THEME_KEY);
  applyTheme(clean);
  return clean;
}

function styleEl(): HTMLStyleElement {
  let el = document.getElementById('romeli-theme') as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement('style');
    el.id = 'romeli-theme';
    document.head.append(el);
  }
  return el;
}

export function applyTheme(theme: Theme) {
  const css = themeCss(theme, cssColorToHex);
  styleEl().textContent = css;
  try {
    localStorage.setItem(THEME_CACHE, css);
  } catch {
    // storage may be unavailable; the theme still applies once storage.sync answers
  }
}

/** Apply the cached theme now, then the stored one, and follow later changes (from any window). */
export function initTheme() {
  let cached: string | null = null;
  try {
    cached = localStorage.getItem(THEME_CACHE);
  } catch {
    // ignore
  }
  styleEl().textContent = cached ?? themeCss({}, cssColorToHex);
  void loadTheme().then(applyTheme);
  ext.storage.onChanged.addListener((changes: Record<string, unknown>, area: string) => {
    if (area === 'sync' && THEME_KEY in changes) void loadTheme().then(applyTheme);
  });
}

// ------------------------------------------------------------------ favicons

export type Favicons = Record<string, string>;

export const hostOf = (url: string): string => {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
};

/** The icon to show for a bookmark: from the browser when it can provide one, else the captured one. */
export function faviconFor(favicons: Favicons, url: string): string | undefined {
  return platform.favicon?.(url) ?? favicons[hostOf(url)];
}

export async function loadFavicons(): Promise<Favicons> {
  const { favicons } = await ext.storage.local.get('favicons');
  return (favicons as Favicons | undefined) ?? {};
}

export async function saveFavicon(url: string, icon: string | undefined) {
  const host = hostOf(url);
  if (!host || !icon || icon.startsWith('chrome:')) return;
  const all = await loadFavicons();
  if (all[host] === icon) return;
  all[host] = icon;
  await ext.storage.local.set({ favicons: all });
}

// ------------------------------------------------------------------ change notifications

/** Calls `fn` (debounced) whenever bookmarks or romeli's synced data change. */
export function onExternalChange(fn: () => void, delay = 80): () => void {
  let t: ReturnType<typeof setTimeout> | undefined;
  const fire = () => {
    clearTimeout(t);
    t = setTimeout(fn, delay);
  };
  const events = platform.bookmarkEvents();
  events.forEach((e) => e.addListener(fire));
  const onStorage = (_: unknown, area: string) => area === 'sync' && fire();
  ext.storage.onChanged.addListener(onStorage);
  return () => {
    events.forEach((e) => e.removeListener(fire));
    ext.storage.onChanged.removeListener(onStorage);
  };
}

// ------------------------------------------------------------------ tabs

const RECENT_KEY = 'recentWindows';
let recentQueue = Promise.resolve();

/** Record that a normal window was focused (`storage.session`, most recent first). Called by the background. */
export function rememberWindow(id: number): Promise<void> {
  recentQueue = recentQueue
    .then(async () => {
      const recent = ((await ext.storage.session.get(RECENT_KEY))[RECENT_KEY] as number[] | undefined) ?? [];
      if (recent[0] !== id) await ext.storage.session.set({ [RECENT_KEY]: pushRecent(recent, id) });
    })
    .catch(() => {});
  return recentQueue;
}

/** The active tab of the most recently focused normal (non-popup) window. */
export async function activeNormalTab(): Promise<browser.tabs.Tab | undefined> {
  // Firefox ignores windowTypes here and returns romeli's popup while it's focused; pickWindow handles that.
  const last = await ext.windows.getLastFocused({ windowTypes: ['normal'], populate: true }).catch(() => undefined);
  if (last?.type === 'normal') return last.tabs?.find((t) => t.active);
  const all = await ext.windows.getAll({ windowTypes: ['normal'], populate: true });
  const recent = (await ext.storage.session.get(RECENT_KEY))[RECENT_KEY] as number[] | undefined;
  return pickWindow(last, all, recent ?? [])?.tabs?.find((t) => t.active);
}

export interface OpenOpts {
  /** One URL: replace the current tab or add a new one. Several URLs always open as new tabs. */
  where: 'current' | 'new';
  /** Bring the page to the front: focus its window and make the (first) tab active. Else romeli keeps focus. */
  focus: boolean;
  /** Open in this window (a tab of it) instead of the default one. Ignored with `newWindow`, or if it has closed. */
  windowId?: number;
  /** Open in a new window instead of a tab of the current one. */
  newWindow?: boolean;
  /** Put the new tabs in this tab group (of the target window), or in a new one. Implies a new tab. */
  group?: GroupTarget;
  /** Open in this container (a cookieStoreId, Firefox only). Implies a new tab. */
  container?: string;
}

/**
 * The normal windows, for the picker, with the one opens go to by default first. A window's title needs the `tabs`
 * permission (Firefox); without it (Chrome's `activeTab`) the title is unreadable, so the window is called
 * "window N" (its place in the list).
 */
export async function listWindows(): Promise<{ windows: WindowInfo[]; defaultWindow?: number }> {
  const defaultWindow = (await activeNormalTab().catch(() => undefined))?.windowId;
  const all = await ext.windows.getAll({ windowTypes: ['normal'], populate: true }).catch(() => []);
  const normal = all.filter((w) => w.type === 'normal' && w.id !== undefined);
  normal.sort((a, b) => Number(b.id === defaultWindow) - Number(a.id === defaultWindow));
  const windows = await Promise.all(
    normal.map(async (w, i) => ({
      id: w.id!,
      title: w.title || w.tabs?.find((t) => t.active)?.title || `window ${i + 1}`,
      tabs: w.tabs?.length ?? 0,
      groups: await listTabGroups(w.id),
    })),
  );
  return { windows, defaultWindow };
}

/** The groups of the window opens go to, for the picker. Empty where the API is missing. */
export async function listTabGroups(inWindow?: number): Promise<GroupInfo[]> {
  const windowId = inWindow ?? (await activeNormalTab().catch(() => undefined))?.windowId;
  if (windowId === undefined) return [];
  const groups = await ext.tabGroups?.query({ windowId }).catch(() => []);
  return (groups ?? []).map((g) => ({ id: g.id, title: g.title, color: g.color }));
}

/**
 * Open URLs in the most recently focused normal window. With no normal window at all (only romeli's popup
 * is left) a new window is created, since a tab created without a window id would land in romeli's own popup.
 * Returns warnings for whatever couldn't be honored (a container or group that went away); the pages still open.
 */
export async function openUrls(urls: string[], opts: OpenOpts): Promise<string[]> {
  if (!urls.length) return [];
  const { focus, group, container } = opts;
  const warnings: string[] = [];
  let tab: browser.tabs.Tab | undefined;
  if (opts.windowId !== undefined && !opts.newWindow) {
    const w = await ext.windows.get(opts.windowId, { populate: true }).catch(() => undefined);
    tab = w?.tabs?.find((t) => t.active);
    if (!tab) warnings.push("that window is gone; opened in the default one");
  }
  tab ??= await activeNormalTab();
  let windowId = tab?.windowId;
  const tabIds: number[] = [];
  const created = windowId === undefined || !!opts.newWindow;
  if (created) {
    const win = await ext.windows.create({ url: urls, focused: focus, ...(container ? { cookieStoreId: container } : {}) } as browser.windows._CreateCreateData);
    windowId = win?.id;
    for (const t of win?.tabs ?? []) if (t.id !== undefined) tabIds.push(t.id);
  } else if (urls.length === 1 && effectiveWhere(opts) === 'current' && tab?.id !== undefined) {
    await ext.tabs.update(tab.id, { url: urls[0] });
  } else {
    for (const [i, url] of urls.entries()) {
      const props = { url, windowId, active: focus && i === 0 };
      let made: browser.tabs.Tab | undefined;
      if (container) {
        // e.g. a private window, or the container was deleted meanwhile
        made = await ext.tabs.create({ ...props, cookieStoreId: container }).catch(() => undefined);
        if (!made && i === 0) warnings.push("couldn't open in that container; opened without it");
      }
      made ??= await ext.tabs.create(props);
      if (made?.id !== undefined) tabIds.push(made.id);
    }
  }
  if (group && windowId !== undefined && tabIds.length) {
    try {
      const plan = planGroup(group, await listTabGroups(windowId));
      if (plan.warn) warnings.push(plan.warn);
      if (plan.kind === 'existing') await ext.tabs.group({ tabIds, groupId: plan.id });
      else {
        const id = await ext.tabs.group({ tabIds, createProperties: { windowId } });
        if (plan.title) await ext.tabGroups.update(id, { title: plan.title });
      }
    } catch (e) {
      warnings.push(`couldn't group the tabs: ${(e as Error).message}`);
    }
  }
  if (focus && !created && windowId !== undefined) await ext.windows.update(windowId, { focused: true });
  return warnings;
}

/** Open one URL and focus it (the search prompt's Shift+Enter). */
export const openUrl = (url: string, where: 'current' | 'new') => openUrls([url], { where, focus: true });

// ------------------------------------------------------------------ sessions

/** A window's tabs as `save-window` found them: the highlighted ones if several are, else all of them. */
export interface WindowSnapshot {
  windowId: number;
  /** True when only the highlighted tabs were taken. */
  highlighted: boolean;
  /** In tab order; `ref` is the tab id. */
  tabs: TabInfo[];
}

const PENDING_KEY = 'pendingSave';

/** Read the tabs of the most recently focused normal window (a Firefox/Chrome group's title and a container's name included). */
export async function snapshotWindow(): Promise<WindowSnapshot | undefined> {
  const windowId = (await activeNormalTab().catch(() => undefined))?.windowId;
  if (windowId === undefined) return undefined;
  const all = (await ext.tabs.query({ windowId })).sort((a, b) => a.index - b.index);
  const marked = all.filter((t) => t.highlighted);
  const highlighted = marked.length > 1;
  const picked = highlighted ? marked : all;
  const containers = new Map(((await platform.containers?.list().catch(() => [])) ?? []).map((c) => [c.id, c.name]));
  const titles = new Map<number, string>();
  for (const id of new Set(picked.map((t) => (t as { groupId?: number }).groupId))) {
    if (id === undefined || id < 0) continue;
    titles.set(id, (await ext.tabGroups?.get(id).catch(() => undefined))?.title ?? '');
  }
  const tabs = picked.map((t): TabInfo => {
    const gid = (t as { groupId?: number }).groupId;
    return {
      ref: t.id!,
      url: t.url ?? '',
      title: t.title ?? '',
      group: gid !== undefined && titles.has(gid) ? titles.get(gid) : undefined,
      container: t.cookieStoreId ? containers.get(t.cookieStoreId) : undefined,
    };
  });
  return { windowId, highlighted, tabs };
}

/** Hand a snapshot from the background to the save-window popup (`storage.session`; URL lists are too long for a query string). */
export const setPendingWindow = (snap: WindowSnapshot | undefined) =>
  snap ? ext.storage.session.set({ [PENDING_KEY]: snap }) : ext.storage.session.remove(PENDING_KEY);

/** The snapshot for the save-window popup. Left in place, so reloading the popup still works; the next shortcut overwrites it. */
export async function readPendingWindow(): Promise<WindowSnapshot | undefined> {
  return (await ext.storage.session.get(PENDING_KEY))[PENDING_KEY] as WindowSnapshot | undefined;
}

export const closeTabs = (ids: number[]) => (ids.length ? ext.tabs.remove(ids) : Promise.resolve());

/**
 * Reopen a session in a fresh window: tabs in order, each in its container, and one new group per distinct group
 * name (a marker called "untitled" is a group without a title). A container that's gone is skipped with a warning.
 */
export async function openSession(entries: RestoreEntry[], focus: boolean): Promise<string[]> {
  if (!entries.length) return [];
  const warnings: string[] = [];
  const ids = new Map(((await platform.containers?.list().catch(() => [])) ?? []).map((c) => [c.name, c.id]));
  const missing = new Set<string>();
  const storeOf = (name?: string) => {
    if (!name) return undefined;
    const id = ids.get(name);
    if (!id && !missing.has(name)) {
      missing.add(name);
      if (platform.containers) warnings.push(`container "${name}" is gone; opened without it`);
    }
    return id;
  };

  const [first, ...rest] = entries;
  const firstStore = storeOf(first.container);
  const win =
    (firstStore
      ? await ext.windows.create({ url: first.url, focused: focus, cookieStoreId: firstStore } as browser.windows._CreateCreateData).catch(() => undefined)
      : undefined) ?? (await ext.windows.create({ url: first.url, focused: focus }));
  const windowId = win?.id;
  const tabIds: (number | undefined)[] = [win?.tabs?.[0]?.id];
  for (const e of rest) {
    const props = { url: e.url, windowId, active: false };
    const cookieStoreId = storeOf(e.container);
    const made =
      (cookieStoreId ? await ext.tabs.create({ ...props, cookieStoreId }).catch(() => undefined) : undefined) ?? (await ext.tabs.create(props));
    tabIds.push(made?.id);
  }

  const groups = new Map<string, number[]>();
  entries.forEach((e, i) => {
    const id = tabIds[i];
    if (e.group === undefined || id === undefined) return;
    groups.set(e.group, [...(groups.get(e.group) ?? []), id]);
  });
  for (const [name, ids] of groups) {
    try {
      const id = await ext.tabs.group({ tabIds: ids, createProperties: { windowId } });
      if (name !== 'untitled') await ext.tabGroups.update(id, { title: name });
    } catch (e) {
      warnings.push(`couldn't group the tabs: ${(e as Error).message}`);
    }
  }
  return warnings;
}

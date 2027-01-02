/**
 * Sessions: a browser window saved as bookmarks under one tag, and reopened from it. Pure and browser-agnostic:
 * the adapter turns real tabs into `TabInfo`s (resolving group titles and container names) and back.
 *
 * Sessions live under the top-level `sessions/` tag: `sessions/foo` is a session, whatever its name. A tab saved in a
 * tab group or container gets reserved sub-tags of the session tag, `sessions/foo/_group_<name>` and
 * `sessions/foo/_container_<name>`. A plain tab is just `sessions/foo`. Opening a session reads those markers back
 * (`planRestore`).
 */
import { fuzzyFilter } from './fuzzy';
import type { Model, TagNode } from './model';
import { normalizeName } from './store';
import { addTag, formatPath, parsePath } from './tags';
import type { TagPath } from './types';

/** The top-level tag every session lives under. */
export const SESSIONS_ROOT = 'sessions';
export const GROUP_PREFIX = '_group_';
export const CONTAINER_PREFIX = '_container_';

const pad = (n: number) => String(n).padStart(2, '0');

/** `2026-12-30-1530` (local time): the default session name. */
export const defaultSessionName = (d = new Date()): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;

/** The tag of a session called `name` (`work/foo` nests): under `sessions/`, with `,` in names made safe. Empty if unnamed. */
export function sessionPath(name: string): TagPath {
  const parts = parsePath(name).map(normalizeName);
  return parts.length ? [SESSIONS_ROOT, ...parts] : [];
}

/** A session is anything inside `sessions/` (not `sessions/` itself). */
export const isSessionPath = (p: TagPath): boolean => p[0] === SESSIONS_ROOT && p.length > 1;

export type Marker = { kind: 'group' | 'container'; name: string };

/** `_group_work` → group "work". Anything else is not a marker. */
export function markerOf(segment: string): Marker | undefined {
  if (segment.startsWith(GROUP_PREFIX)) return { kind: 'group', name: segment.slice(GROUP_PREFIX.length) };
  if (segment.startsWith(CONTAINER_PREFIX)) return { kind: 'container', name: segment.slice(CONTAINER_PREFIX.length) };
  return undefined;
}

/** Bookmarks can only hold web-ish addresses; about:, chrome:, moz-extension: and the like are skipped. */
export const isWebUrl = (url: string): boolean => /^(https?|ftp|file):/i.test(url);

/** What the adapter reads off a tab. Array order is the tab order. */
export interface TabInfo {
  /** Opaque handle the caller uses to close the tab afterwards. */
  ref: number | string;
  url: string;
  title: string;
  /** Title of its tab group ('' for an untitled group); absent when ungrouped. */
  group?: string;
  /** Name of its container (Firefox); absent for none. */
  container?: string;
}

export interface SessionEntry {
  url: string;
  title: string;
  /** The item's complete tag list after saving (existing tags kept). */
  tags: TagPath[];
  /** Every tab this entry stands for (duplicates of one URL collapse into one entry). */
  refs: (number | string)[];
  existed: boolean;
}

export interface SessionPlan {
  entries: SessionEntry[];
  skipped: TabInfo[];
  /** Tabs that were already bookmarked, for the summary. */
  existing: number;
  /** Distinct group / container names that will become markers. */
  groups: string[];
  containers: string[];
  warnings: string[];
}

const markerName = (raw: string, fallback: string): string => normalizeName(raw.trim()) || fallback;

/**
 * Work out what saving `tabs` as the session `base` does (markers go under it); `extras` are further tags every tab
 * gets. Already-bookmarked tabs keep their other tags and just gain the new ones.
 */
export function planSessionSave(tabs: readonly TabInfo[], base: TagPath, extras: readonly TagPath[], model: Model): SessionPlan {
  const entries = new Map<string, SessionEntry>();
  const skipped: TabInfo[] = [];
  const warnings: string[] = [];
  const groups = new Set<string>();
  const containers = new Set<string>();
  if (!base.length) return { entries: [], skipped: [...tabs], existing: 0, groups: [], containers: [], warnings };

  for (const tab of tabs) {
    if (!isWebUrl(tab.url)) {
      skipped.push(tab);
      continue;
    }
    const dup = entries.get(tab.url);
    if (dup) {
      dup.refs.push(tab.ref);
      continue;
    }
    const item = model.item(tab.url);
    const wanted: TagPath[] = [];
    if (tab.group !== undefined) {
      const name = markerName(tab.group, 'untitled');
      groups.add(name);
      wanted.push([...base, GROUP_PREFIX + name]);
    }
    if (tab.container) {
      const name = markerName(tab.container, 'container');
      containers.add(name);
      wanted.push([...base, CONTAINER_PREFIX + name]);
    }
    if (!wanted.length) wanted.push(base);
    let list = (item?.tags ?? []).filter((t) => t.length);
    const title = item?.title || tab.title || tab.url;
    for (const t of [...wanted, ...extras]) {
      const res = addTag(list, t);
      if (res.redundant) warnings.push(`${title}: already tagged ${formatPath(res.redundant)}`);
      list = res.tags;
    }
    entries.set(tab.url, { url: tab.url, title, tags: list, refs: [tab.ref], existed: !!item });
  }
  const list = [...entries.values()];
  return {
    entries: list,
    skipped,
    existing: list.filter((e) => e.existed).length,
    groups: [...groups],
    containers: [...containers],
    warnings,
  };
}

/** One page to open and where it goes inside the restored window. */
export interface RestoreEntry {
  url: string;
  group?: string;
  container?: string;
}

/**
 * The items to reopen for a session scope, each with the group/container its markers name, in the order they were
 * saved (oldest copy inside the scope first; ties keep folder order). A session is saved in tab order, so this is the
 * window's tab order even though groups live in separate folders. Only tags inside `scope` count, so an item that
 * also sits in another session isn't pulled into this one's groups. An item under several markers takes the first of
 * each kind.
 */
export function planRestore(model: Model, scope: TagNode): RestoreEntry[] {
  const out = new Map<string, RestoreEntry & { added: number }>();
  for (const tag of model.subtree(scope)) {
    for (const c of tag.copies) {
      const entry = out.get(c.url) ?? { url: c.url, added: c.dateAdded };
      entry.added = Math.min(entry.added, c.dateAdded);
      for (const seg of tag.path) {
        const m = markerOf(seg);
        if (m?.kind === 'group') entry.group ??= m.name;
        if (m?.kind === 'container') entry.container ??= m.name;
      }
      out.set(c.url, entry);
    }
  }
  return [...out.values()].sort((a, b) => a.added - b.added).map(({ added: _, ...e }) => e);
}

export interface SessionSuggestion {
  /** The session name as typed in the save form (without `sessions/`). */
  label: string;
  positions: number[];
  /** The form's original suggestion; always first. */
  prefilled?: boolean;
}

/**
 * Completions for the session-name field: `prefilled` (the default name) is always the first row, whether or not it
 * matches, so it can be recovered after completing another name and clearing the field. Then every existing session
 * (nested ones like `work/foo` too, group/container markers excluded), fuzzy-filtered by `query`.
 */
export function sessionSuggestions(model: Model, query: string, prefilled: string): SessionSuggestion[] {
  const names = model
    .allTags()
    .filter((t) => isSessionPath(t.path) && !t.path.some((seg) => markerOf(seg)))
    .map((t) => t.path.slice(1).join('/'))
    .filter((n) => n !== prefilled);
  const rest = fuzzyFilter(query.trim(), names, (n) => n).map((r) => ({ label: r.value, positions: r.match.positions }));
  return [{ label: prefilled, positions: [], prefilled: true }, ...rest];
}

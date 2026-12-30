import type { TagPath } from '../../core/types';

/** One tab of the saved UI session: plain JSON (no closures), so it fits in `storage.session`. */
export interface SessionTab {
  path: TagPath;
  /** The view this tab shows (read-only), if any. */
  view?: string;
  recursive: boolean;
  remember: Record<string, string>;
  history: TagPath[];
  future: TagPath[];
  filter: string;
  selected: string[];
  hover: string | null;
  index: number;
}

export interface Session {
  v: 1;
  /** The active tab. */
  ti: number;
  tabs: SessionTab[];
}

const isPath = (x: unknown): x is TagPath => Array.isArray(x) && x.every((s) => typeof s === 'string');
const isPaths = (x: unknown): x is TagPath[] => Array.isArray(x) && x.every(isPath);

function parseTab(x: unknown): SessionTab | null {
  if (!x || typeof x !== 'object') return null;
  const t = x as Record<string, unknown>;
  if (!isPath(t.path) || !isPaths(t.history) || !isPaths(t.future)) return null;
  if (t.view !== undefined && typeof t.view !== 'string') return null;
  const remember: Record<string, string> = {};
  if (t.remember && typeof t.remember === 'object') {
    for (const [k, v] of Object.entries(t.remember)) if (typeof v === 'string') remember[k] = v;
  }
  return {
    path: t.path,
    view: t.view,
    recursive: t.recursive === true,
    remember,
    history: t.history,
    future: t.future,
    filter: typeof t.filter === 'string' ? t.filter : '',
    selected: Array.isArray(t.selected) ? t.selected.filter((s): s is string => typeof s === 'string') : [],
    hover: typeof t.hover === 'string' ? t.hover : null,
    index: typeof t.index === 'number' && t.index >= 0 ? Math.floor(t.index) : 0,
  };
}

/** Validate what came out of storage; null if it isn't a usable session. */
export function parseSession(raw: unknown): Session | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1 || !Array.isArray(r.tabs)) return null;
  const tabs = r.tabs.map(parseTab).filter((t): t is SessionTab => !!t);
  if (!tabs.length || tabs.length !== r.tabs.length) return null;
  const ti = typeof r.ti === 'number' ? Math.max(0, Math.min(Math.floor(r.ti), tabs.length - 1)) : 0;
  return { v: 1, ti, tabs };
}

/**
 * Drop view tabs whose view is gone and history entries whose tag is gone, keeping the active tab
 * where possible. Null if no tab is left.
 */
export function pruneSession(s: Session, hasView: (id: string) => boolean, hasPath: (t: SessionTab, p: TagPath) => boolean): Session | null {
  const active = s.tabs[s.ti];
  const tabs = s.tabs
    .filter((t) => !t.view || hasView(t.view))
    .map((t) => ({ ...t, history: t.history.filter((p) => hasPath(t, p)), future: t.future.filter((p) => hasPath(t, p)) }));
  if (!tabs.length) return null;
  const at = s.tabs.filter((t) => !t.view || hasView(t.view)).indexOf(active);
  return { v: 1, ti: at >= 0 ? at : Math.min(s.ti, tabs.length - 1), tabs };
}

/**
 * The state and rules of the `O` "open in…" menu: one flat list in up to three sections (where, tab group,
 * container), plus a window section when several windows are open. Pure, so it's unit-testable; `OpenMenu.svelte` only draws it and feeds it keys.
 *
 * Where: exactly one of current tab / new tab / new window for one item; current window / new window for several.
 * Group, container: zero or one (a second `space` on the chosen row clears it). Choices that can't work together
 * adjust each other instead of being refused: a group or container needs a tab of its own (so "current tab"
 * becomes "new tab"), and a group belongs to one window (so "new window" drops an existing group).
 */
import { groupLabel, type GroupInfo, type GroupTarget } from './openTarget';

/** `tab` is "new tab" for one item and "current window" for several. */
export type Where = 'current' | 'tab' | 'window';
/** The group choice: none, a group by id, or `new` (named by `name`). */
export type GroupChoice = 'none' | 'new' | number;

export interface MenuState {
  where: Where;
  /** The browser window to open in (undefined: the default one). Ignored for "new window". */
  window?: number;
  group: GroupChoice;
  /** The new group's name, kept while another group is chosen. */
  name: string;
  /** A cookieStoreId, or '' for no container. */
  container: string;
}

export interface ContainerInfo {
  id: string;
  name: string;
  color: string;
}

/** A normal browser window, for the picker. */
export interface WindowInfo {
  id: number;
  /** The window title, or the best stand-in the browser lets us read. */
  title: string;
  tabs: number;
  groups: readonly GroupInfo[];
}

export interface MenuInput {
  items: number;
  /** The groups of the default window; used when `windows` has no entry for the chosen one. */
  groups: readonly GroupInfo[];
  /** Normal windows, the default one first. The window section is only shown when there is more than one. */
  windows?: readonly WindowInfo[];
  containers: readonly ContainerInfo[];
}

export type Section = 'where' | 'window' | 'group' | 'container';

export type MenuRow =
  | { key: string; kind: 'header'; label: string }
  | { key: string; kind: 'option'; section: Section; label: string; sub?: string; value: Where | GroupChoice | string }
  | { key: string; kind: 'text'; section: 'group'; label: string; value: 'new' };

export const initialState = (items: number, name = '', window?: number, where: Where = 'tab'): MenuState => ({
  where,
  window,
  group: 'none',
  name,
  container: '',
});

/** The rows, top to bottom. The container section is left out when there are no containers. */
export function menuRows({ items, groups: defaultGroups, containers, windows = [] }: MenuInput, windowId?: number): MenuRow[] {
  const groups = windows.find((w) => w.id === windowId)?.groups ?? defaultGroups;
  const rows: MenuRow[] = [{ key: 'h-where', kind: 'header', label: 'open in' }];
  const opt = (section: Section, value: Where | GroupChoice | string, label: string, sub?: string): MenuRow => ({
    key: `${section}:${value}`,
    kind: 'option',
    section,
    label,
    sub,
    value,
  });
  if (items === 1) rows.push(opt('where', 'current', 'current tab'), opt('where', 'tab', 'new tab'), opt('where', 'window', 'new window'));
  else rows.push(opt('where', 'tab', 'current window'), opt('where', 'window', 'new window'));
  if (windows.length > 1) {
    rows.push({ key: 'h-window', kind: 'header', label: 'window' });
    for (const w of windows) rows.push(opt('window', w.id, w.title, `${w.tabs} ${w.tabs === 1 ? 'tab' : 'tabs'}`));
  }
  rows.push({ key: 'h-group', kind: 'header', label: 'tab group' }, opt('group', 'none', 'no group'));
  for (const g of groups) rows.push(opt('group', g.id, groupLabel(g), g.color));
  rows.push({ key: 'group:new', kind: 'text', section: 'group', label: 'new group…', value: 'new' });
  if (containers.length) {
    rows.push({ key: 'h-container', kind: 'header', label: 'container' }, opt('container', '', 'no container'));
    for (const c of containers) rows.push(opt('container', c.id, c.name, c.color));
  }
  return rows;
}

/** An existing window or group can't be used with a new window (groups belong to one window). */
export const disabled = (s: MenuState, row: MenuRow): boolean =>
  s.where === 'window' && row.kind === 'option' && (row.section === 'window' || (row.section === 'group' && typeof row.value === 'number'));

export function isSelected(s: MenuState, row: MenuRow): boolean {
  if (row.kind === 'header') return false;
  if (row.section === 'where') return s.where === row.value;
  if (row.section === 'window') return s.window === row.value;
  if (row.section === 'group') return s.group === row.value;
  return s.container === row.value;
}

/**
 * `space` on a row. Where is a strict choice; group and container toggle back to none when chosen again.
 * (`new group…` is handled by the view: space selects it and starts editing the name, every time.)
 */
export function choose(s: MenuState, row: MenuRow): MenuState {
  if (row.kind === 'header' || disabled(s, row)) return s;
  if (row.section === 'where') {
    const where = row.value as Where;
    return { ...s, where, group: where === 'window' && typeof s.group === 'number' ? 'none' : s.group };
  }
  if (row.section === 'window') {
    // groups belong to one window, so an existing group doesn't follow
    return { ...s, window: row.value as number, group: typeof s.group === 'number' ? 'none' : s.group };
  }
  const needsTab = s.where === 'current' ? 'tab' : s.where;
  if (row.section === 'group') {
    const group = isSelected(s, row) ? 'none' : (row.value as GroupChoice);
    return { ...s, group, where: group === 'none' ? s.where : needsTab };
  }
  const container = isSelected(s, row) ? '' : (row.value as string);
  return { ...s, container, where: container ? needsTab : s.where };
}

/** Selecting `new group…`: the group becomes `new`, and (like any group) it needs a tab of its own. */
export const chooseNew = (s: MenuState): MenuState => ({ ...s, group: 'new', where: s.where === 'current' ? 'tab' : s.where });

export interface Choice {
  where: 'current' | 'new';
  newWindow: boolean;
  /** Open in this window (absent: the default one). */
  windowId?: number;
  group?: GroupTarget;
  container?: string;
  /** Something the user should hear about, e.g. an empty group name. */
  note?: string;
}

/** What Enter confirms. `groups` is only used to carry a chosen group's title as a fallback. */
export function toChoice(s: MenuState, groups: readonly GroupInfo[]): Choice {
  const out: Choice = { where: s.where === 'current' ? 'current' : 'new', newWindow: s.where === 'window' };
  if (s.window !== undefined && s.where !== 'window') out.windowId = s.window;
  if (s.group === 'new') {
    const name = s.name.trim();
    if (name) out.group = { create: name };
    else out.note = 'no group name: opened without a group';
  } else if (s.group !== 'none') out.group = { id: s.group, title: groups.find((g) => g.id === s.group)?.title };
  if (s.container) out.container = s.container;
  return out;
}

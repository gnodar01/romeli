/**
 * Where an open lands beyond "which window": in a tab group and/or a container.
 * Left pure, so it's unit-testable without a browser.
 */

export interface GroupInfo {
  id: number;
  title?: string;
  color?: string;
}

/** An existing group (by id, with its title as a fallback if it vanishes) or a group to create. */
export type GroupTarget = { id: number; title?: string } | { create: string };

export interface TargetOpts {
  where: 'current' | 'new';
  newWindow?: boolean;
  group?: GroupTarget;
  /** A cookieStoreId (Firefox containers). */
  container?: string;
}

/**
 * A tab can't change container, and putting the page in a group means a tab of its own,
 * so either one makes the open a new tab.
 */
export const effectiveWhere = ({ where, group, container }: TargetOpts): 'current' | 'new' =>
  group || container ? 'new' : where;

export type GroupPlan =
  | { kind: 'existing'; id: number; warn?: undefined }
  | { kind: 'create'; title: string; warn?: string };

/**
 * What to do with the opened tabs, given the groups that exist in the window right now.
 * A group that vanished between picking and opening is replaced by the one with the same title,
 * or else recreated (with a warning).
 */
export function planGroup(target: GroupTarget, existing: readonly GroupInfo[]): GroupPlan {
  if ('create' in target) return { kind: 'create', title: target.create };
  if (existing.some((g) => g.id === target.id)) return { kind: 'existing', id: target.id };
  const title = target.title ?? '';
  const same = title ? existing.find((g) => g.title === title) : undefined;
  if (same) return { kind: 'existing', id: same.id };
  return { kind: 'create', title, warn: `tab group "${title || 'untitled'}" is gone; made a new one` };
}

/** How a group is shown in the picker. */
export const groupLabel = (g: GroupInfo): string => g.title || '(untitled)';

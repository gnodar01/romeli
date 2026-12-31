import type { Copy, Model, TagNode } from '../model';
import { markerOf } from '../session';
import { orderEntries, type SortOptions } from '../sort';
import type { TagPath } from '../types';

/** A bookmark as exported (ms since epoch for `added`). */
export interface ExportItem {
  title: string;
  url: string;
  added: number;
}

export interface ExportTag {
  name: string;
  path: TagPath;
  added: number;
  /** The `toolbar/` root: marked as the bookmarks toolbar in the importable file. */
  toolbar?: boolean;
  tags: ExportTag[];
  items: ExportItem[];
  /** Tags and items in sorted order (they can interleave when "tags first" is off). */
  entries: (ExportTag | ExportItem)[];
}

export interface ExportTree {
  name: string;
  /** Distinct bookmarks (an item shown under several tags counts once). */
  count: number;
  /** Tags in the tree, at every depth. */
  tagCount: number;
  tags: ExportTag[];
  /** Untagged bookmarks (they sit in the root). */
  items: ExportItem[];
  entries: (ExportTag | ExportItem)[];
}

export interface ExportOptions extends SortOptions {
  /** Keep session `_group_` / `_container_` marker tags as folders (the importable file does); otherwise their contents join the parent tag. */
  markers: boolean;
}

export const DEFAULT_SORT: SortOptions = { sort: 'alpha', reverse: false, tagsFirst: true };

export const isTag = (e: ExportTag | ExportItem): e is ExportTag => 'entries' in e;

/**
 * The tree a view exports: the **projected** model (what a view tab shows), sorted like a tab,
 * with an item repeated under each of its tags. Tags with nothing under them are dropped.
 */
export function exportTree(model: Model, name: string, o: ExportOptions): ExportTree {
  type Node = TagNode | Copy;
  const get = {
    name: (x: Node) => ('url' in x ? x.title || x.url : x.name),
    value: (x: Node, tag: boolean) =>
      tag
        ? { alpha: 0, created: (x as TagNode).dateAdded, modified: (x as TagNode).dateModified, native: (x as TagNode).index }[o.sort]
        : { alpha: 0, created: (x as Copy).dateAdded, modified: (x as Copy).dateAdded, native: (x as Copy).index }[o.sort],
  };

  /** The tags and copies that show up under `tag`, with hidden marker tags folded into it. */
  const gather = (tag: TagNode, subs: TagNode[], copies: Copy[]) => {
    copies.push(...tag.copies);
    for (const s of tag.tags) {
      if (!o.markers && markerOf(s.name)) gather(s, subs, copies);
      else subs.push(s);
    }
  };

  const build = (tag: TagNode): { tags: ExportTag[]; items: ExportItem[]; entries: (ExportTag | ExportItem)[] } => {
    const subs: TagNode[] = [];
    const all: Copy[] = [];
    gather(tag, subs, all);
    const seen = new Set<string>();
    const copies = all.filter((c) => !seen.has(c.url) && !!seen.add(c.url));
    const entries: (ExportTag | ExportItem)[] = [];
    const tags: ExportTag[] = [];
    const items: ExportItem[] = [];
    for (const n of orderEntries<Node>(subs, copies, o, get)) {
      if ('url' in n) {
        const item = { title: n.title, url: n.url, added: n.dateAdded };
        items.push(item);
        entries.push(item);
      } else {
        const sub = build(n);
        if (!sub.entries.length) continue;
        const t: ExportTag = { name: n.name, path: n.path, added: n.dateAdded, ...sub };
        if (n.fixed && n.path.length === 1 && n.name === 'toolbar') t.toolbar = true;
        tags.push(t);
        entries.push(t);
      }
    }
    return { tags, items, entries };
  };

  const root = build(model.root);
  const urls = new Set<string>();
  let tagCount = 0;
  const walk = (t: { tags: ExportTag[]; items: ExportItem[] }) => {
    for (const i of t.items) urls.add(i.url);
    for (const s of t.tags) {
      tagCount++;
      walk(s);
    }
  };
  walk(root);
  return { name, count: urls.size, tagCount, ...root };
}

/** The plain-data form embedded in the HTML page (the contract for a future viewer). */
export function toJson(tree: ExportTree): unknown {
  const tag = (t: ExportTag): unknown => ({ name: t.name, path: t.path, added: t.added, ...(t.toolbar ? { toolbar: true } : {}), tags: t.tags.map(tag), items: t.items });
  return { format: 'romeli-export/1', name: tree.name, count: tree.count, tags: tree.tags.map(tag), items: tree.items };
}

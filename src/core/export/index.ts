import type { Model } from '../model';
import type { Theme } from '../theme';
import { projectView } from '../views/project';
import type { Def, ViewDefs } from '../views/types';
import { toHtml } from './html';
import { toMarkdown } from './markdown';
import { toNetscape } from './netscape';
import { DEFAULT_SORT, exportTree, type ExportTree } from './tree';
import type { SortOptions } from '../sort';

export type ExportFormat = 'bookmarks' | 'markdown' | 'html';

export const EXPORT_FORMATS: { id: ExportFormat; label: string; sub: string; suffix: string; mime: string }[] = [
  { id: 'bookmarks', label: 'importable bookmarks', sub: 'Firefox & Chrome: Import from HTML', suffix: '.bookmarks.html', mime: 'text/html' },
  { id: 'markdown', label: 'markdown', sub: 'GitHub-flavoured, with contents', suffix: '.md', mime: 'text/markdown' },
  { id: 'html', label: 'web page', sub: 'one self-contained .html file', suffix: '.html', mime: 'text/html' },
];

export interface ExportResult {
  filename: string;
  mime: string;
  text: string;
  /** Distinct bookmarks in the export. */
  count: number;
}

/** A file name from a view name: letters and digits, the rest becomes '-'. */
export function fileStem(name: string): string {
  return name.normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'view';
}

/** What `projectView` + the format produce for one view; `null` when the view matches nothing. */
export function exportView(model: Model, def: Def, defs: ViewDefs, format: ExportFormat, theme: Theme, sort: SortOptions = DEFAULT_SORT): ExportResult | null {
  const projected = projectView(model, def, defs);
  // The importable file is a backup, so it keeps session markers; the readable pages hide them.
  const tree: ExportTree = exportTree(projected, def.name, { ...sort, markers: format === 'bookmarks' });
  if (!tree.count) return null;
  const f = EXPORT_FORMATS.find((x) => x.id === format)!;
  const text = format === 'bookmarks' ? toNetscape(tree) : format === 'markdown' ? toMarkdown(tree) : toHtml(tree, theme);
  return { filename: fileStem(def.name) + f.suffix, mime: f.mime, text, count: tree.count };
}

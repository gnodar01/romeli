import { escapeHtml, oneLine } from './common';
import { isTag, type ExportItem, type ExportTag, type ExportTree } from './tree';

const secs = (ms: number) => (ms > 0 ? Math.floor(ms / 1000) : 0);

/**
 * The bookmarks file Firefox ("Import Bookmarks from HTML") and Chrome ("Import bookmarks and
 * settings") both read: Netscape's format, folders as nested `<DL>`. Tags stay folders, an item
 * under several tags appears in each. Native tags (`TAGS=`) are deliberately not written.
 */
export function toNetscape(tree: ExportTree): string {
  const out: string[] = [
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
    '<!-- This is an automatically generated file. It will be read and overwritten. DO NOT EDIT! -->',
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    '<TITLE>Bookmarks</TITLE>',
    '<H1>Bookmarks</H1>',
    '<DL><p>',
  ];
  const item = (i: ExportItem, pad: string) =>
    out.push(`${pad}<DT><A HREF="${escapeHtml(i.url)}" ADD_DATE="${secs(i.added)}">${escapeHtml(oneLine(i.title) || i.url)}</A>`);
  const walk = (entries: (ExportTag | ExportItem)[], depth: number) => {
    const pad = '    '.repeat(depth);
    for (const e of entries) {
      if (!isTag(e)) {
        item(e, pad);
        continue;
      }
      const toolbar = e.toolbar && depth === 1 ? ' PERSONAL_TOOLBAR_FOLDER="true"' : '';
      out.push(`${pad}<DT><H3 ADD_DATE="${secs(e.added)}"${toolbar}>${escapeHtml(oneLine(e.name))}</H3>`, `${pad}<DL><p>`);
      walk(e.entries, depth + 1);
      out.push(`${pad}</DL><p>`);
    }
  };
  walk(tree.entries, 1);
  out.push('</DL><p>');
  return out.join('\n') + '\n';
}

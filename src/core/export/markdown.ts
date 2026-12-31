import { anchors, countLine, hostOf, isLinkable, oneLine } from './common';
import type { ExportItem, ExportTag, ExportTree } from './tree';

/** Deepest heading level used; tags below that become nested lists. */
const MAX_HEADING = 6;

const esc = (s: string) => oneLine(s).replace(/[\\`*_[\]<>|&#]/g, '\\$&');
const dest = (url: string) => url.replace(/\s/g, (c) => encodeURIComponent(c)).replace(/[()<>]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

function row(i: ExportItem): string {
  const host = hostOf(i.url);
  const title = esc(i.title || i.url);
  // Never a link for javascript: and the like: some Markdown viewers don't sanitize.
  return `${isLinkable(i.url) ? `[${title}](${dest(i.url.trim())})` : title}${host ? ` — ${host}` : ''}`;
}

/** GitHub-flavoured Markdown: `# name`, a contents list, a heading per tag (h2…h6), bookmarks as bullets. */
export function toMarkdown(tree: ExportTree): string {
  const ids = anchors(tree, MAX_HEADING - 1);
  const out: string[] = [`# ${esc(tree.name)}`, '', countLine(tree), ''];

  const toc = (tags: ExportTag[], depth: number) => {
    for (const t of tags) {
      if (!ids.has(t)) continue;
      out.push(`${'  '.repeat(depth)}- [${esc(t.name)}](#${ids.get(t)})`);
      toc(t.tags, depth + 1);
    }
  };
  if (tree.tags.length) {
    toc(tree.tags, 0);
    out.push('');
  }
  if (tree.items.length) out.push(...tree.items.map((i) => `- ${row(i)}`), '');

  /** Tags too deep for a heading: nested bullets. */
  const deep = (t: ExportTag, depth: number) => {
    const pad = '  '.repeat(depth);
    out.push(`${pad}- **${esc(t.name)}**`, ...t.items.map((i) => `${pad}  - ${row(i)}`));
    t.tags.forEach((s) => deep(s, depth + 1));
  };
  const section = (t: ExportTag, depth: number) => {
    out.push(`${'#'.repeat(depth + 1)} ${esc(t.name)}`, '');
    if (t.items.length) out.push(...t.items.map((i) => `- ${row(i)}`), '');
    if (depth + 1 < MAX_HEADING) t.tags.forEach((s) => section(s, depth + 1));
    else if (t.tags.length) {
      t.tags.forEach((s) => deep(s, 0));
      out.push('');
    }
  };
  tree.tags.forEach((t) => section(t, 1));
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

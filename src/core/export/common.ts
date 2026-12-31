import type { ExportTag, ExportTree } from './tree';

export const escapeHtml = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const oneLine = (s: string): string => s.replace(/\s+/g, ' ').trim();

/** The host of a URL, or '' when it has none (or isn't a URL). */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** URLs worth linking on a shared page (never `javascript:` and friends). */
export const isLinkable = (url: string): boolean => /^(https?|ftp):/i.test(url.trim());

/** GitHub's heading anchors: lowercase, drop punctuation, spaces to hyphens, `-1`, `-2` for repeats. */
export function slugger() {
  const used = new Set<string>();
  return (text: string): string => {
    const base = text.toLowerCase().replace(/[^\p{L}\p{N}\p{M}\p{Pc}\- ]/gu, '').replace(/ /g, '-') || 'tag';
    let slug = base;
    for (let n = 1; used.has(slug); n++) slug = `${base}-${n}`;
    used.add(slug);
    return slug;
  };
}

/** An anchor for every tag down to `maxDepth` (top-level tags are depth 1), assigned depth first, as the page lists them. */
export function anchors(tree: ExportTree, maxDepth = Infinity): Map<ExportTag, string> {
  const slug = slugger();
  const out = new Map<ExportTag, string>();
  const walk = (tags: ExportTag[], depth: number) => {
    if (depth > maxDepth) return;
    for (const t of tags) {
      out.set(t, slug(t.name));
      walk(t.tags, depth + 1);
    }
  };
  walk(tree.tags, 1);
  return out;
}

export const countLine = (tree: ExportTree): string =>
  `${tree.count} ${tree.count === 1 ? 'bookmark' : 'bookmarks'} in ${tree.tagCount} ${tree.tagCount === 1 ? 'tag' : 'tags'}`;

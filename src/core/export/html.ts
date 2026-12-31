import { themeCss, type Theme } from '../theme';
import { anchors, countLine, escapeHtml, hostOf, isLinkable, oneLine } from './common';
import { toJson, type ExportItem, type ExportTag, type ExportTree } from './tree';

const CSS = `
* { box-sizing: border-box; }
html { background: var(--bg); color: var(--fg); }
body { margin: 0; font: var(--font-size)/1.5 var(--mono); }
main { max-width: 56rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; }
a { color: var(--url); text-decoration: none; }
a:hover, a:focus-visible { text-decoration: underline; }
h1 { margin: 0 0 .25rem; color: var(--accent); font-size: 1.6em; }
h2, h3, h4, h5, h6 { display: inline; margin: 0; color: var(--tag); font-size: 1.15em; }
h3, h4, h5, h6 { font-size: 1.05em; }
.count, .host { color: var(--dim); font-size: var(--font-size-sm); }
nav { margin: 1.25rem 0; padding: .75rem 1rem; border: 1px solid var(--border); }
nav ul { margin: 0; padding-left: 1.25rem; list-style: none; }
nav > ul { padding-left: 0; }
nav a { color: var(--tag); }
details { margin: .6rem 0 0 0; padding-left: .9rem; border-left: 1px solid var(--divider); }
details > summary { cursor: pointer; padding: .1rem 0; }
details > summary:hover, details > summary:focus-visible { background: var(--line-bg); outline: none; }
summary::marker { color: var(--dim); }
ul.items { margin: .25rem 0 .25rem; padding-left: 1.25rem; list-style: none; }
ul.items li::before { content: "\\2022 "; color: var(--dim); margin-left: -.9rem; margin-right: .35rem; }
ul.items li { padding: .05rem 0; overflow-wrap: anywhere; }
.tools { margin-top: .6rem; display: flex; gap: .5rem; }
.tools[hidden] { display: none; }
.tools button { font: inherit; font-size: var(--font-size-sm); color: var(--fg); background: var(--button-bg); border: 1px solid var(--border); padding: .1rem .6rem; cursor: pointer; }
.tools button:hover, .tools button:focus-visible { border-color: var(--accent); outline: none; }
.n { color: var(--dim); font-size: var(--font-size-sm); }
@media print {
  html { background: #fff; color: #000; }
  a, h1, h2, h3, h4, h5, h6, nav a { color: #000; }
  nav, .tools { display: none; }
}
`;

function itemsHtml(items: ExportItem[]): string {
  if (!items.length) return '';
  const li = items.map((i) => {
    const title = escapeHtml(oneLine(i.title) || i.url);
    const host = hostOf(i.url);
    const label = isLinkable(i.url) ? `<a href="${escapeHtml(i.url.trim())}" rel="noopener noreferrer">${title}</a>` : `<span>${title}</span>`;
    return `<li>${label}${host ? ` <span class="host">${escapeHtml(host)}</span>` : ''}</li>`;
  });
  return `<ul class="items">\n${li.join('\n')}\n</ul>`;
}

/** `news` holding only `tech` holding only `linux` reads as one heading, `news/tech/linux`. */
function collapse(t: ExportTag): ExportTag {
  let name = t.name;
  let cur = t;
  while (!cur.items.length && cur.tags.length === 1) {
    cur = cur.tags[0];
    name += `/${cur.name}`;
  }
  const tags = cur.tags.map(collapse);
  return { ...cur, name, tags, entries: [...tags, ...cur.items] };
}

/** Distinct bookmarks anywhere under a tag. */
function urlsUnder(t: ExportTag, into = new Set<string>()): Set<string> {
  t.items.forEach((i) => into.add(i.url));
  t.tags.forEach((s) => urlsUnder(s, into));
  return into;
}

/**
 * The page's only code, so the expand/collapse buttons can exist: they start hidden and are shown
 * from here, so without JavaScript (or when a viewer strips it) the page is just as it was. No
 * network, no data access: it only sets `open` on the `<details>`.
 */
const TOOLS_JS = `(function () {
  var tools = document.getElementById('tools');
  if (!tools) return;
  tools.hidden = false;
  tools.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button[data-open]');
    if (!b) return;
    var open = b.getAttribute('data-open') === '1';
    document.querySelectorAll('details').forEach(function (d) { d.open = open; });
  });
})();`;

/** JSON for a `<script type="application/json">` block: `<` is escaped so no text can close the tag. */
const jsonBlock = (tree: ExportTree) => JSON.stringify(toJson(tree)).replace(/</g, '\\u003c');

/**
 * A single self-contained page, no JavaScript and no network: contents, collapsible sections
 * (`<details>`), the theme baked in as CSS variables. The romeli JSON is embedded so a richer
 * viewer can render the same file later.
 */
export function toHtml(source: ExportTree, theme: Theme): string {
  const tags = source.tags.map(collapse);
  const tree: ExportTree = { ...source, tags, entries: [...tags, ...source.items] };
  const ids = anchors(tree);
  const toc = (tags: ExportTag[]): string =>
    tags.length
      ? `<ul>${tags.map((t) => `<li><a href="#${escapeHtml(ids.get(t)!)}">${escapeHtml(oneLine(t.name))}</a>${toc(t.tags)}</li>`).join('')}</ul>`
      : '';
  const section = (t: ExportTag, depth: number): string => {
    const h = `h${Math.min(depth + 1, 6)}`;
    const counts = [t.tags.length, t.items.length, urlsUnder(t).size];
    const label = `${counts[0]} sub-tags, ${counts[1]} direct bookmarks, ${counts[2]} bookmarks in total`;
    return [
      `<details open id="${escapeHtml(ids.get(t)!)}">`,
      `<summary><${h}>${escapeHtml(oneLine(t.name))}</${h}> <span class="n" title="${label}">${counts.join(' · ')}</span></summary>`,
      itemsHtml(t.items),
      ...t.tags.map((s) => section(s, depth + 1)),
      '</details>',
    ]
      .filter(Boolean)
      .join('\n');
  };
  const title = escapeHtml(oneLine(tree.name));
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
${themeCss(theme)}${CSS}</style>
</head>
<body>
<main>
<header>
<h1>${title}</h1>
<div class="count">${countLine(tree)}</div>
<div class="count">numbers next to a tag: sub-tags · direct bookmarks · bookmarks in total</div>
${tree.tags.length ? '<div class="tools" id="tools" hidden><button type="button" data-open="1">expand all</button><button type="button" data-open="0">collapse all</button></div>' : ''}
</header>
${tree.tags.length ? `<nav aria-label="Contents">${toc(tree.tags)}</nav>` : ''}
${itemsHtml(tree.items)}
${tree.tags.map((t) => section(t, 1)).join('\n')}
</main>
<script type="application/json" id="romeli-export">${jsonBlock(source)}</script>
${tree.tags.length ? `<script>${TOOLS_JS}</script>\n` : ''}</body>
</html>
`;
}

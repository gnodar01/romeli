import { describe, expect, it } from 'vitest';
import { EXPORT_FORMATS, exportView, fileStem } from '../src/core/export';
import { toHtml } from '../src/core/export/html';
import { toMarkdown } from '../src/core/export/markdown';
import { toNetscape } from '../src/core/export/netscape';
import { exportTree, toJson, type ExportTag, type ExportTree } from '../src/core/export/tree';
import { ACTION_GROUPS } from '../src/core/keymap';
import type { Theme } from '../src/core/theme';
import { projectView } from '../src/core/views/project';
import { term } from '../src/core/views/defs';
import type { Def, ViewDefs } from '../src/core/views/types';
import { FLAVORS, setup, type Spec } from './mock';

const U = (n: string) => `https://www.${n}.example/path`;
const SPEC: Spec = {
  t: {
    zeta: { 'Zed one': U('z1'), shared: U('shared') },
    alpha: { 'Alpha one': U('a1'), shared: U('shared') },
    'c++': { 'C++ [intro] *x*': U('cpp') },
    'a & b': { '<img src=x onerror=alert(1)>': U('xss'), '</script><script>alert(2)</script>': U('xss2') },
    bomb: { 'js link': 'javascript:alert(1)', 'spaced (url)': 'https://spaces.example/a b/(c)' },
    deep: { one: { two: { three: { four: { five: { six: { 'Deep item': U('deep') } } } } } } },
    sessions: { s1: { _group_work: { 'Tab in group': U('grp') } } },
  },
  other: { Nothing: U('other') },
};
const view = (name: string, key: string): Def => ({ id: name, name, expr: [term({ tag: key }, '+', false)] });
const defsOf = (...views: Def[]): ViewDefs => ({ vars: [], views });
const THEME: Theme = {};
const SORT = { sort: 'alpha', reverse: false, tagsFirst: true } as const;

const names = (tags: ExportTag[]) => tags.map((t) => t.name);

describe.each(FLAVORS)('export (%s)', (flavor) => {
  const build = async (key = 't') => {
    const { store } = await setup(SPEC, flavor);
    const def = view('v', key);
    const defs = defsOf(def);
    return { model: store.model, def, defs };
  };
  const treeOf = async (o: Partial<{ sort: 'alpha' | 'created' | 'native'; reverse: boolean; tagsFirst: boolean; markers: boolean }> = {}) => {
    const { model, def, defs } = await build();
    return exportTree(projectView(model, def, defs), 'v', { ...SORT, markers: false, ...o });
  };

  it('repeats an item under each of its tags and counts it once', async () => {
    const tree = await treeOf();
    const t = tree.tags.find((x) => x.name === 't')!;
    const urls = (n: string) => t.tags.find((x) => x.name === n)!.items.map((i) => i.url);
    expect(urls('zeta')).toContain(U('shared'));
    expect(urls('alpha')).toContain(U('shared'));
    const all: string[] = [];
    const walk = (x: { tags: ExportTag[]; items: { url: string }[] }) => (all.push(...x.items.map((i) => i.url)), x.tags.forEach(walk));
    walk(tree);
    expect(all.filter((u) => u === U('shared'))).toHaveLength(2);
    expect(tree.count).toBe(new Set(all).size);
    expect(tree.items).toEqual([]); // `other` is not in the view
  });

  it('follows the sort options', async () => {
    const t = (await treeOf()).tags[0];
    expect(names(t.tags).slice(0, 3)).toEqual(['a & b', 'alpha', 'bomb']);
    expect(names((await treeOf({ reverse: true })).tags[0].tags)[0]).toBe('zeta');
  });

  it('hides session marker tags unless asked, folding their items into the parent', async () => {
    const find = (tree: ExportTree) => tree.tags[0].tags.find((x) => x.name === 'sessions')!.tags.find((x) => x.name === 's1')!;
    const hidden = find(await treeOf({ markers: false }));
    expect(hidden.tags).toEqual([]);
    expect(hidden.items.map((i) => i.title)).toEqual(['Tab in group']);
    expect(names(find(await treeOf({ markers: true })).tags)).toEqual(['_group_work']);
  });

  it('exports nothing for a view that matches nothing', async () => {
    const { model, defs } = await build();
    const empty = view('empty', 'nope');
    expect(exportView(model, empty, defsOf(empty), 'markdown', THEME)).toBeNull();
    expect(exportView(model, defs.views[0], defs, 'markdown', THEME)?.filename).toBe('v.md');
  });
});

const tree = async (key = 't', markers = false) => {
  const { store } = await setup(SPEC);
  const def = view('My <View>', key);
  return exportTree(projectView(store.model, def, defsOf(def)), def.name, { ...SORT, markers });
};

describe('netscape', () => {
  it('writes nested folders with escaped titles, seconds and no native tags', async () => {
    const out = toNetscape(await tree());
    expect(out.startsWith('<!DOCTYPE NETSCAPE-Bookmark-file-1>')).toBe(true);
    expect(out).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(out).not.toContain('<img');
    expect(out).not.toContain('TAGS=');
    expect(out).toContain('<DT><H3 ADD_DATE="');
    // balanced folders
    expect(out.match(/<DL><p>/g)!.length).toBe(out.match(/<\/DL><p>/g)!.length);
    expect(out).toMatch(/ADD_DATE="\d{1,11}"/);
    // markers stay in the importable file
    expect((await tree('t', true)).tags[0].tags.some((x) => x.name === 'sessions')).toBe(true);
  });

  it('marks only a top-level toolbar folder as the toolbar', () => {
    const item = { title: 'x', url: 'https://x.example', added: 0 };
    const mk = (name: string, toolbar?: boolean, tags: ExportTag[] = []): ExportTag => ({ name, path: [name], added: 0, toolbar, tags, items: [item], entries: [...tags, item] });
    const inner = mk('toolbar', true);
    const top = mk('toolbar', true, [inner]);
    const out = toNetscape({ name: 'v', count: 1, tagCount: 2, tags: [top], items: [], entries: [top] });
    expect(out.match(/PERSONAL_TOOLBAR_FOLDER/g)).toHaveLength(1);
  });
});

describe('markdown', () => {
  it('has a title, count, contents and a heading per tag', async () => {
    const md = toMarkdown(await tree());
    expect(md.startsWith('# My \\<View\\>\n')).toBe(true);
    expect(md).toMatch(/\d+ bookmarks in \d+ tags/);
    expect(md).toContain('- [t](#t)');
    expect(md).toContain('  - [zeta](#zeta)');
    expect(md).toContain('\n## t\n');
    expect(md).toContain('\n### zeta\n');
    expect(md).toContain('[Zed one](https://www.z1.example/path) — z1.example');
  });

  it('escapes markup in titles and destinations', async () => {
    const md = toMarkdown(await tree());
    expect(md).toContain('C++ \\[intro\\] \\*x\\*');
    expect(md).toContain('\\<img src=x onerror=alert(1)\\>');
    expect(md).toContain('(https://spaces.example/a%20b/%28c%29)');
  });

  it('uses headings down to h6 and nested bullets below', async () => {
    const md = toMarkdown(await tree());
    expect(md).toContain('\n###### three\n');
    expect(md).toContain('- **four**');
    expect(md).toContain('      - [Deep item]');
    expect(md).not.toContain('(javascript:');
    expect(md).not.toContain('####### ');
    expect(md).not.toContain('(#four)');
  });

  it('numbers repeated headings like GitHub does', () => {
    const item = { title: 'x', url: 'https://x.example', added: 0 };
    const mk = (name: string): ExportTag => ({ name, path: [name], added: 0, tags: [], items: [item], entries: [item] });
    const tags = [mk('Same'), mk('same'), mk('Same')];
    const md = toMarkdown({ name: 'v', count: 1, tagCount: 3, tags, items: [], entries: tags });
    expect(md).toContain('(#same)');
    expect(md).toContain('(#same-1)');
    expect(md).toContain('(#same-2)');
  });
});

describe('html', () => {
  it('is one page with no external requests and no code but the data and the expand/collapse buttons', async () => {
    const t = await tree();
    const html = toHtml(t, THEME);
    const scripts = html.match(/<script\b[^>]*>/g) ?? [];
    expect(scripts).toEqual(['<script type="application/json" id="romeli-export">', '<script>']);
    const code = /<script>([\s\S]*?)<\/script>/.exec(html)![1];
    expect(code).not.toMatch(/fetch|XMLHttp|http|import\(|eval|innerHTML|document\.write|location/);
    expect(html).toContain('<div class="tools" id="tools" hidden>');
    expect(html).toContain('data-open="1">expand all</button>');
    expect(html).toContain('data-open="0">collapse all</button>');
    expect(html).not.toMatch(/<(link|img|iframe|object|embed)\b/i);
    expect(html).not.toMatch(/(src|href)="(?!#|https?:\/\/[^"]*\.example)/);
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('<title>My &lt;View&gt;</title>');
    expect(html).toContain('--bg:');
  });

  it('embeds JSON that parses back to the tree, even with </script> in a title', async () => {
    const t = await tree();
    const html = toHtml(t, THEME);
    const m = /<script type="application\/json" id="romeli-export">([\s\S]*?)<\/script>/.exec(html)!;
    expect(JSON.parse(m[1])).toEqual(JSON.parse(JSON.stringify(toJson(t))));
    expect(m[1]).not.toContain('<');
    expect((toJson(t) as { format: string }).format).toBe('romeli-export/1');
  });

  it('links only web URLs, safely, and keeps the contents anchors in step', async () => {
    const html = toHtml(await tree(), THEME);
    expect(html).not.toContain('href="javascript:');
    expect(html).toContain('<span>js link</span>');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('<details open id="zeta">');
    expect(html).toContain('<a href="#zeta">zeta</a>');
  });
});

describe('html headings', () => {
  const item = (n: string) => ({ title: n, url: `https://${n}.example`, added: 0 });
  const mk = (name: string, tags: ExportTag[] = [], items = [] as ReturnType<typeof item>[]): ExportTag => ({ name, path: [name], added: 0, tags, items, entries: [...tags, ...items] });
  const page = (...tags: ExportTag[]) => toHtml({ name: 'v', count: 9, tagCount: 9, tags, items: [], entries: tags }, THEME);

  it('shows sub-tags, direct bookmarks and the total (distinct, bookmarks only)', () => {
    const shared = item('shared');
    const html = page(mk('top', [mk('a', [], [item('a1'), shared]), mk('b', [mk('c', [], [shared, item('c1')])], [item('b1')])], [item('t1')]));
    expect(html).toMatch(/<h2>top<\/h2> <span class="n" title="2 sub-tags, 1 direct bookmarks, 5 bookmarks in total">2 · 1 · 5<\/span>/);
    expect(html).toMatch(/<h3>a<\/h3> <span class="n"[^>]*>0 · 2 · 2<\/span>/);
    expect(html).toMatch(/<h3>b<\/h3> <span class="n"[^>]*>1 · 1 · 3<\/span>/);
  });

  it('merges a chain of single sub-tags with no bookmarks into one heading', () => {
    const html = page(mk('news', [mk('tech', [mk('linux', [], [item('l1'), item('l2')])])]));
    expect(html).toContain('<h2>news/tech/linux</h2>');
    expect(html).toContain('0 · 2 · 2');
    expect(html).toContain('<a href="#newstechlinux">news/tech/linux</a>');
    expect(html.match(/<details/g)).toHaveLength(1);
  });

  it('stops merging at a tag with bookmarks of its own or several sub-tags', () => {
    const html = page(mk('news', [mk('tech', [mk('x', [], [item('x1')]), mk('y', [], [item('y1')])], [])]));
    expect(html).toContain('<h2>news/tech</h2>');
    expect(html).toContain('<h3>x</h3>');
    const own = page(mk('news', [mk('tech', [mk('x', [], [item('x1')])], [item('t1')])]));
    expect(own).toContain('<h2>news/tech</h2>'); // news has nothing of its own, tech does: stop at tech
    expect(own).toContain('<h3>x</h3>');
  });
});

describe('formats', () => {
  it('names files after the view', () => {
    expect(fileStem('Linux & Friends!')).toBe('linux-friends');
    expect(fileStem('***')).toBe('view');
    expect(EXPORT_FORMATS.map((f) => f.suffix)).toEqual(['.bookmarks.html', '.md', '.html']);
  });

  it('puts the export action in the help pane', () => {
    expect(ACTION_GROUPS.flatMap(([, a]) => a)).toContain('exportView');
  });
});

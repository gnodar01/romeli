import { describe, expect, it } from 'vitest';
import { entriesOf } from '../src/ui/browser/view';
import { parsePath as P } from '../src/core/tags';
import { FLAVORS, setup } from './mock';

const SHOW = { sort: 'native', reverse: false, tagsFirst: true, recursive: false, filter: '' } as const;

/** Two folders named `mystuff` side by side, as importing the same bookmarks twice makes them. */
async function twoFolders(flavor: (typeof FLAVORS)[number]) {
  const { api, store, kv } = await setup({}, flavor);
  const mk = async (parentId: string, title: string, url?: string) => (await api.create({ parentId, title, url })).id;
  const a = await mk(api.otherId, 'mystuff');
  const b = await mk(api.otherId, 'mystuff');
  await mk(a, 'Hacker News', 'https://news.ycombinator.com');
  await mk(a, 'only-a', 'https://a.example');
  await mk(b, 'Hacker News', 'https://news.ycombinator.com');
  await mk(b, 'only-b', 'https://b.example');
  const subA = await mk(a, 'sub');
  const subB = await mk(b, 'sub');
  await mk(subA, 'deep a', 'https://deep-a.example');
  await mk(subB, 'deep b', 'https://deep-b.example');
  await store.reload();
  return { api, store, kv, ids: { a, b } };
}

describe.each(FLAVORS)('same-named sibling folders (%s)', (flavor) => {
  it('show up as one tag holding everything, with unique entries', async () => {
    const { store, ids } = await twoFolders(flavor);
    const m = store.model;
    const tops = m.root.tags.filter((t) => t.name === 'mystuff');
    expect(tops).toHaveLength(1);
    expect(tops[0].ids).toEqual([ids.a, ids.b]);
    expect(m.tagsById.get(ids.b)).toBe(tops[0]);
    expect(tops[0].tags.map((t) => t.name)).toEqual(['sub']);
    expect(tops[0].tags[0].ids).toHaveLength(2);
    expect(tops[0].tags[0].copies.map((c) => c.title).sort()).toEqual(['deep a', 'deep b']);
    expect(m.tag(P('mystuff'))!.copies).toHaveLength(4);
    const keys = entriesOf(m, tops[0], SHOW).map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(m.duplicateFolders().map((t) => t.name)).toEqual(['mystuff', 'sub']);
  });

  it('merge into the first folder, recursively, and undo restores both', async () => {
    const { api, store, ids } = await twoFolders(flavor);
    const before = api.dump();
    const { entry } = await store.mergeDuplicateFolders();
    expect(entry?.label).toBe('merge 2 duplicate folders');
    expect(store.duplicateFolders()).toEqual([]);
    expect(api.nodes.has(ids.b)).toBe(false);
    const merged = api.dump();
    expect(merged).toEqual([
      {
        mystuff: [
          'Hacker News https://news.ycombinator.com',
          'only-a https://a.example',
          { sub: ['deep a https://deep-a.example', 'deep b https://deep-b.example'] },
          'Hacker News https://news.ycombinator.com',
          'only-b https://b.example',
        ],
      },
    ]);
    expect(store.model.root.tags.filter((t) => t.name === 'mystuff')).toHaveLength(1);

    await entry!.undo();
    await store.reload();
    expect(api.dump()).toEqual(before);
    expect(store.duplicateFolders().map((t) => t.name)).toEqual(['mystuff', 'sub']);

    await entry!.redo();
    expect(api.dump()).toEqual(merged);
    await entry!.undo();
    expect(api.dump()).toEqual(before);
  });

  it('leaves the same bookmark in both for mergeDuplicates, and the union is unique', async () => {
    const { store } = await twoFolders(flavor);
    await store.mergeDuplicateFolders();
    expect(store.duplicateCopies().map((c) => c.url)).toEqual(['https://news.ycombinator.com']);
    await store.mergeDuplicates();
    const t = store.model.tag(P('mystuff'))!;
    expect(t.copies.map((c) => c.title).sort()).toEqual(['Hacker News', 'only-a', 'only-b']);
  });

  it('the whole tidy-up (folders, then duplicate bookmarks) undoes and redoes in reverse', async () => {
    const { api, store } = await twoFolders(flavor);
    const before = api.dump();
    const folders = await store.mergeDuplicateFolders();
    const copies = await store.mergeDuplicates();
    const after = api.dump();
    await copies.entry!.undo();
    await folders.entry!.undo();
    await store.reload();
    // the removed duplicate comes back in the first folder, not necessarily the one it was in
    expect(store.model.duplicateFolders().map((t) => t.name)).toEqual(['mystuff', 'sub']);
    expect(store.model.tag(P('mystuff'))!.copies).toHaveLength(4);
    expect(store.model.tag(P('mystuff/sub'))!.copies).toHaveLength(2);
    await folders.entry!.redo();
    await copies.entry!.redo();
    await store.reload();
    expect(store.model.duplicateFolders()).toEqual([]);
    expect(store.duplicateCopies()).toEqual([]);
    expect(store.model.tag(P('mystuff'))!.copies.map((c) => c.title).sort()).toEqual(['Hacker News', 'only-a', 'only-b']);
    expect(before).not.toEqual(after);
  });

  it('does nothing when there are none', async () => {
    const { store } = await setup({ a: { x: 'https://x.example' } }, flavor);
    expect((await store.mergeDuplicateFolders()).entry).toBeUndefined();
  });

  it('rename, move and delete act on every folder of the tag', async () => {
    const { api, store } = await twoFolders(flavor);
    await store.renameTag(P('mystuff'), 'renamed');
    expect([...api.nodes.values()].filter((n) => n.title === 'renamed' && !n.url)).toHaveLength(2);
    await store.reload();
    expect(store.model.tag(P('renamed'))!.ids).toHaveLength(2);

    await store.createTag(P('dest'));
    await store.moveTag(P('renamed'), P('dest'));
    await store.reload();
    expect(store.model.tag(P('dest/renamed'))!.ids).toHaveLength(2);
    expect(store.model.root.tags.some((t) => t.name === 'renamed')).toBe(false);

    await store.deleteTag(P('dest/renamed'));
    await store.reload();
    expect([...api.nodes.values()].some((n) => n.title === 'renamed')).toBe(false);
  });

  it('normalizing a name renames every folder of the tag', async () => {
    const { api, store } = await setup({}, flavor);
    await api.create({ parentId: api.otherId, title: 'a,b' });
    await api.create({ parentId: api.otherId, title: 'a,b' });
    await store.reload();
    await store.normalizeNames();
    expect([...api.nodes.values()].filter((n) => n.title === 'a;b')).toHaveLength(2);
    expect([...api.nodes.values()].some((n) => n.title === 'a,b')).toBe(false);
  });
});

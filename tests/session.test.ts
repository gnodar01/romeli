import { describe, expect, it } from 'vitest';
import {
  defaultSessionName,
  isSessionPath,
  isWebUrl,
  markerOf,
  planRestore,
  planSessionSave,
  sessionPath,
  sessionSuggestions,
  type TabInfo,
} from '../src/core/session';
import { parsePath as P } from '../src/core/tags';
import { FLAVORS, setup as setupFlavor } from './mock';

const tab = (n: number | string, extra: Partial<TabInfo> = {}): TabInfo => ({
  ref: n,
  url: `https://${n}.example/`,
  title: `tab ${n}`,
  ...extra,
});

describe('helpers', () => {
  it('names the default session from local time', () => {
    expect(defaultSessionName(new Date(2026, 11, 30, 9, 5))).toBe('2026-12-30-0905');
  });

  it('puts a session name under sessions/, nesting on / and sanitizing ,', () => {
    expect(sessionPath('foo')).toEqual(P('sessions/foo'));
    expect(sessionPath(' work / foo ')).toEqual(P('sessions/work/foo'));
    expect(sessionPath('a, b')).toEqual(['sessions', 'a; b']);
    expect(sessionPath('  /  ')).toEqual([]);
  });

  it('a session is anything inside the top-level sessions/, under any name', () => {
    expect(isSessionPath(P('sessions/foo'))).toBe(true);
    expect(isSessionPath(P('sessions/foo/_group_a'))).toBe(true);
    expect(isSessionPath(P('sessions/work/foo'))).toBe(true);
    expect(isSessionPath(P('sessions'))).toBe(false);
    expect(isSessionPath(P('work/sessions/foo'))).toBe(false);
    expect(isSessionPath(P('session-2026-12-30'))).toBe(false);
    expect(isSessionPath([])).toBe(false);
  });

  it('reads markers', () => {
    expect(markerOf('_group_work')).toEqual({ kind: 'group', name: 'work' });
    expect(markerOf('_container_Shopping')).toEqual({ kind: 'container', name: 'Shopping' });
    expect(markerOf('work')).toBeUndefined();
  });

  it('only saves web-ish URLs', () => {
    for (const u of ['https://a.b', 'http://a.b', 'ftp://a.b', 'file:///x']) expect(isWebUrl(u)).toBe(true);
    for (const u of ['about:newtab', 'chrome://settings', 'moz-extension://x/y.html', 'chrome-extension://x', 'javascript:1'])
      expect(isWebUrl(u)).toBe(false);
  });
});

describe.each(FLAVORS)('%s', (flavor) => {
  const setup = (spec = {}) => setupFlavor(spec, flavor);

  describe('planSessionSave', () => {
    it('skips unsaveable tabs, collapses duplicate URLs and keeps tab order', async () => {
      const { store } = await setup();
      const tabs = [tab(1), tab(2, { url: 'about:newtab' }), tab(3), tab('3b', { url: tab(3).url }), tab(4, { url: 'chrome://x' })];
      const plan = planSessionSave(tabs, P('sessions/a'), [], store.model);
      expect(plan.entries.map((e) => e.url)).toEqual([tab(1).url, tab(3).url]);
      expect(plan.entries[1].refs).toEqual([3, '3b']);
      expect(plan.skipped.map((t) => t.ref)).toEqual([2, 4]);
      expect(plan.entries[0].tags).toEqual([P('sessions/a')]);
    });

    it('puts groups and containers under the session tag, sanitized', async () => {
      const { store } = await setup();
      const plan = planSessionSave(
        [tab(1, { group: 'a/b, c' }), tab(2, { group: '' }), tab(3, { group: 'w', container: 'Shop' }), tab(4)],
        P('sessions/a'),
        [P('extra')],
        store.model,
      );
      expect(plan.entries.map((e) => e.tags.map((t) => t.join('/')))).toEqual([
        ['sessions/a/_group_a|b; c', 'extra'],
        ['sessions/a/_group_untitled', 'extra'],
        ['sessions/a/_group_w', 'sessions/a/_container_Shop', 'extra'],
        ['sessions/a', 'extra'],
      ]);
      expect(plan.groups).toEqual(['a|b; c', 'untitled', 'w']);
      expect(plan.containers).toEqual(['Shop']);
    });

    it('keeps the other tags of tabs that are already bookmarked, and reports redundancy', async () => {
      const { store } = await setup({ reading: { Known: tab(1).url }, sessions: { a: { _group_g: { Again: tab(2).url } } } });
      const plan = planSessionSave([tab(1), tab(2, { group: 'g' }), tab(3)], P('sessions/a'), [], store.model);
      const [one, two, three] = plan.entries;
      expect(one.tags).toEqual([P('reading'), P('sessions/a')]);
      expect(one.title).toBe('Known');
      expect(one.existed).toBe(true);
      expect(two.tags).toEqual([P('sessions/a/_group_g')]);
      expect(three.existed).toBe(false);
      expect(plan.existing).toBe(2);
      // re-saving a tab that already sits in that marker is a no-op, with a warning
      expect(plan.warnings).toEqual(['Again: already tagged sessions/a/_group_g/']);
      // a bare session tag on an item that already sits deeper in that session is a no-op, with a warning
      const again = planSessionSave([tab(2)], P('sessions/a'), [], store.model);
      expect(again.warnings).toEqual(['Again: already tagged sessions/a/_group_g/']);
    });

    it('suggests session names: the prefilled one always first, then existing sessions fuzzy-filtered', async () => {
      const { store } = await setup({
        sessions: { alpha: { _group_g: { A: tab(1).url } }, work: { foo: { B: tab(2).url }, bar: { C: tab(3).url } } },
        reading: { D: tab(4).url },
      });
      const names = (q: string, pre = '2026-01-01-0900') => sessionSuggestions(store.model, q, pre).map((s) => s.label);
      expect(names('')).toEqual(['2026-01-01-0900', 'alpha', 'work', 'work/foo', 'work/bar']);
      expect(sessionSuggestions(store.model, '', 'x')[0].prefilled).toBe(true);
      expect(names('foo')).toEqual(['2026-01-01-0900', 'work/foo']); // prefilled stays though it doesn't match
      expect(names('zzz')).toEqual(['2026-01-01-0900']);
      expect(names('', 'alpha')).toEqual(['alpha', 'work', 'work/foo', 'work/bar']); // no duplicate of the prefilled name
    });

    it('with no tag there is nothing to save', async () => {
      const { store } = await setup();
      expect(planSessionSave([tab(1)], [], [], store.model).entries).toEqual([]);
    });
  });

  describe('saveSession + planRestore', () => {
    it('saves in tab order, then reads groups and containers back', async () => {
      const { api, kv, store } = await setup({ reading: { Known: tab(2).url } });
      const tabs = [tab(1), tab(2, { group: 'work' }), tab(3, { group: 'work', container: 'Shop' }), tab(4, { group: 'read' }), tab(5)];
      const plan = planSessionSave(tabs, P('sessions/a'), [], store.model);
      kv.writes = 0;
      const res = await store.saveSession(plan.entries);
      expect(kv.writes).toBeLessThanOrEqual(2);
      expect(api.locations(tab(1).url)).toEqual(['sessions/a']);
      const tagsOf = (n: number) => store.model.item(tab(n).url)?.tags.map((t) => t.join('/'));
      expect(tagsOf(2)).toEqual(['reading', 'sessions/a/_group_work']);
      expect(tagsOf(3)).toEqual(['sessions/a/_group_work', 'sessions/a/_container_Shop']);

      const scope = store.model.tag(P('sessions/a'))!;
      // reopened in the order they were saved (the window's tab order), though groups are separate folders
      expect(planRestore(store.model, scope)).toEqual([
        { url: tab(1).url },
        { url: tab(2).url, group: 'work' },
        { url: tab(3).url, group: 'work', container: 'Shop' },
        { url: tab(4).url, group: 'read' },
        { url: tab(5).url },
      ]);
      // scoped to a marker, only that marker's items
      expect(planRestore(store.model, store.model.tag(P('sessions/a/_group_work'))!).map((e) => e.url)).toEqual([tab(2).url, tab(3).url]);

      await res.entry!.undo();
      expect(store.model.tag(P('sessions/a'))?.copies.length ?? 0).toBe(0);
      expect(store.model.item(tab(2).url)?.tags.map((t) => t.join('/'))).toEqual(['reading']);
      expect(store.model.item(tab(1).url)).toBeUndefined();
    });

    it("ignores another session's markers for an item that is in both", async () => {
      const { store } = await setup({
        sessions: { a: { _group_x: { A: tab(1).url } }, b: { _group_y: { A: tab(1).url } } },
      });
      expect(planRestore(store.model, store.model.tag(P('sessions/b'))!)).toEqual([{ url: tab(1).url, group: 'y' }]);
    });
  });
});

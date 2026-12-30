import { describe, expect, it } from 'vitest';
import { choose, chooseNew, initialState, isSelected, menuRows, toChoice, disabled, type MenuRow } from '../src/adapter/openMenu';

const groups = [
  { id: 5, title: 'work', color: 'blue' },
  { id: 6, title: '', color: 'red' },
];
const containers = [{ id: 'c1', name: 'Personal', color: 'blue' }];
const rowOf = (rows: MenuRow[], key: string) => rows.find((r) => r.key === key)!;

describe('menuRows', () => {
  it('one item: three targets; several: two; the container section only exists with containers', () => {
    const one = menuRows({ items: 1, groups, containers });
    expect(one.filter((r) => r.kind === 'option' && r.section === 'where').map((r) => r.label)).toEqual(['current tab', 'new tab', 'new window']);
    expect(one.filter((r) => r.kind === 'header').map((r) => r.label)).toEqual(['open in', 'tab group', 'container']);
    const many = menuRows({ items: 3, groups: [], containers: [] });
    expect(many.filter((r) => r.kind === 'option' && r.section === 'where').map((r) => r.label)).toEqual(['current window', 'new window']);
    expect(many.filter((r) => r.kind === 'header').map((r) => r.label)).toEqual(['open in', 'tab group']);
    expect(many.map((r) => r.label)).toContain('new group…');
  });
  it('labels untitled groups', () => {
    expect(menuRows({ items: 1, groups, containers: [] }).map((r) => r.label)).toContain('(untitled)');
  });
});

describe('defaults', () => {
  it('new tab / current window, no group, no container', () => {
    const s = initialState(1);
    expect(s).toMatchObject({ where: 'tab', group: 'none', container: '' });
    const rows = menuRows({ items: 1, groups, containers });
    expect(isSelected(s, rowOf(rows, 'where:tab'))).toBe(true);
    expect(isSelected(s, rowOf(rows, 'group:none'))).toBe(true);
    expect(isSelected(s, rowOf(rows, 'container:'))).toBe(true);
    expect(toChoice(s, groups)).toEqual({ where: 'new', newWindow: false });
  });
});

describe('choose', () => {
  const rows = menuRows({ items: 1, groups, containers });
  it('where is a strict choice', () => {
    let s = choose(initialState(1), rowOf(rows, 'where:current'));
    expect(toChoice(s, groups)).toMatchObject({ where: 'current', newWindow: false });
    s = choose(s, rowOf(rows, 'where:current'));
    expect(s.where).toBe('current');
    s = choose(s, rowOf(rows, 'where:window'));
    expect(toChoice(s, groups)).toMatchObject({ newWindow: true });
  });
  it('a group or container upgrades current tab to new tab', () => {
    const cur = choose(initialState(1), rowOf(rows, 'where:current'));
    expect(choose(cur, rowOf(rows, 'group:5')).where).toBe('tab');
    expect(choose(cur, rowOf(rows, 'container:c1')).where).toBe('tab');
    expect(chooseNew(cur).where).toBe('tab');
  });
  it('picking none leaves the target alone', () => {
    const cur = choose(initialState(1), rowOf(rows, 'where:current'));
    expect(choose(cur, rowOf(rows, 'group:none')).where).toBe('current');
  });
  it('space on a chosen group or container clears it', () => {
    let s = choose(initialState(1), rowOf(rows, 'group:5'));
    expect(s.group).toBe(5);
    s = choose(s, rowOf(rows, 'group:5'));
    expect(s.group).toBe('none');
    s = choose(s, rowOf(rows, 'container:c1'));
    expect(s.container).toBe('c1');
    s = choose(s, rowOf(rows, 'container:c1'));
    expect(s.container).toBe('');
  });
  it('a group is exclusive: choosing another replaces it', () => {
    const s = choose(choose(initialState(1), rowOf(rows, 'group:5')), rowOf(rows, 'group:6'));
    expect(s.group).toBe(6);
  });
  it('new window drops an existing group and greys existing groups out, but keeps a new one', () => {
    let s = choose(initialState(1), rowOf(rows, 'group:5'));
    s = choose(s, rowOf(rows, 'where:window'));
    expect(s.group).toBe('none');
    expect(disabled(s, rowOf(rows, 'group:5'))).toBe(true);
    expect(choose(s, rowOf(rows, 'group:5')).group).toBe('none');
    expect(disabled(s, rowOf(rows, 'group:none'))).toBe(false);
    let n = chooseNew({ ...initialState(1, 'x'), where: 'tab' });
    n = choose(n, rowOf(rows, 'where:window'));
    expect(n.group).toBe('new');
  });
});

describe('toChoice', () => {
  it('names a new group, and carries an existing group with its title', () => {
    expect(toChoice({ ...initialState(1), group: 'new', name: ' session ' }, groups).group).toEqual({ create: 'session' });
    expect(toChoice({ ...initialState(1), group: 5 }, groups).group).toEqual({ id: 5, title: 'work' });
  });
  it('an empty new group name opens without a group, with a note', () => {
    const c = toChoice({ ...initialState(1), group: 'new', name: '  ' }, groups);
    expect(c.group).toBeUndefined();
    expect(c.note).toMatch(/no group name/);
  });
  it('carries the container and the window choice', () => {
    expect(toChoice({ ...initialState(3), where: 'window', container: 'c1' }, groups)).toEqual({ where: 'new', newWindow: true, container: 'c1' });
  });
});

describe('window section', () => {
  const windows = [
    { id: 1, title: 'Inbox — Mozilla Firefox', tabs: 4, groups: [{ id: 5, title: 'work' }] },
    { id: 2, title: 'A very long window title '.repeat(8), tabs: 1, groups: [{ id: 9, title: 'other' }] },
  ];
  const input = { items: 1, groups: windows[0].groups, containers: [], windows };
  it('is only there with several windows, and group rows follow the chosen window', () => {
    expect(menuRows({ ...input, windows: [windows[0]] }).some((r) => r.key === 'h-window')).toBe(false);
    const rows = menuRows(input, 1);
    expect(rows.filter((r) => r.kind === 'option' && r.section === 'window').map((r) => r.label)).toEqual([windows[0].title, windows[1].title]);
    expect(rows.some((r) => r.key === 'group:5')).toBe(true);
    expect(menuRows(input, 2).some((r) => r.key === 'group:9')).toBe(true);
    expect(menuRows(input, 2).some((r) => r.key === 'group:5')).toBe(false);
  });
  it('choosing a window selects it, drops a group of another window, and reaches the choice', () => {
    const rows = menuRows(input, 1);
    let s = choose(initialState(1, '', 1), rowOf(rows, 'group:5'));
    s = choose(s, rowOf(rows, 'window:2'));
    expect(s).toMatchObject({ window: 2, group: 'none' });
    expect(isSelected(s, rowOf(rows, 'window:2'))).toBe(true);
    expect(toChoice(s, [])).toMatchObject({ windowId: 2, newWindow: false });
  });
  it('a new window greys windows out and carries no window id', () => {
    const rows = menuRows(input, 1);
    const s = choose(choose(initialState(1, '', 1), rowOf(rows, 'window:2')), rowOf(rows, 'where:window'));
    expect(disabled(s, rowOf(rows, 'window:1'))).toBe(true);
    expect(choose(s, rowOf(rows, 'window:1')).window).toBe(2);
    expect(toChoice(s, []).windowId).toBeUndefined();
  });
});

import { describe, expect, it } from 'vitest';
import { effectiveWhere, groupLabel, planGroup } from '../src/adapter/openTarget';

const groups = [
  { id: 5, title: 'work' },
  { id: 6, title: '' },
];

describe('effectiveWhere', () => {
  it('keeps the requested target when there is no group or container', () => {
    expect(effectiveWhere({ where: 'current' })).toBe('current');
    expect(effectiveWhere({ where: 'new' })).toBe('new');
  });
  it('a container or a group forces a new tab', () => {
    expect(effectiveWhere({ where: 'current', container: 'firefox-container-1' })).toBe('new');
    expect(effectiveWhere({ where: 'current', group: { id: 5 } })).toBe('new');
    expect(effectiveWhere({ where: 'current', group: { create: 'x' } })).toBe('new');
  });
});

describe('planGroup', () => {
  it('uses an existing group by id', () => {
    expect(planGroup({ id: 5, title: 'work' }, groups)).toEqual({ kind: 'existing', id: 5 });
  });
  it('creates a named group on request, without a warning', () => {
    expect(planGroup({ create: 'session' }, groups)).toEqual({ kind: 'create', title: 'session' });
  });
  it('falls back to a group with the same title when the id vanished', () => {
    expect(planGroup({ id: 99, title: 'work' }, groups)).toEqual({ kind: 'existing', id: 5 });
  });
  it('recreates a vanished group with a warning', () => {
    const p = planGroup({ id: 99, title: 'gone' }, groups);
    expect(p).toMatchObject({ kind: 'create', title: 'gone' });
    expect(p.kind === 'create' && p.warn).toContain('gone');
  });
  it('never matches an untitled vanished group by title', () => {
    expect(planGroup({ id: 99 }, groups)).toMatchObject({ kind: 'create', title: '' });
  });
});

it('labels untitled groups', () => {
  expect(groupLabel({ id: 1 })).toBe('(untitled)');
  expect(groupLabel({ id: 1, title: 'a' })).toBe('a');
});

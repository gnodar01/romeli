import { describe, expect, it } from 'vitest';
import { parseSession, pruneSession, type Session, type SessionTab } from '../src/ui/browser/session';

const tab = (over: Partial<SessionTab> = {}): SessionTab => ({
  path: ['a'], recursive: false, remember: {}, history: [], future: [], filter: '', selected: [], hover: null, index: 0, ...over,
});
const session = (tabs: SessionTab[], ti = 0): Session => ({ v: 1, ti, tabs });

describe('session', () => {
  it('round-trips through JSON', () => {
    const s = session([tab({ history: [['x']], hover: 'k' }), tab({ view: 'v1' })], 1);
    expect(parseSession(JSON.parse(JSON.stringify(s)))).toEqual({ ...s, tabs: s.tabs.map((t) => ({ ...t })) });
  });

  it('rejects junk', () => {
    expect(parseSession(null)).toBeNull();
    expect(parseSession({ v: 2, tabs: [] })).toBeNull();
    expect(parseSession({ v: 1, tabs: [] })).toBeNull();
    expect(parseSession({ v: 1, tabs: [{ path: 'a' }] })).toBeNull();
  });

  it('clamps the active tab', () => {
    expect(parseSession({ ...session([tab()]), ti: 9 })?.ti).toBe(0);
  });

  it('drops dead view tabs and stale history, keeping the active tab', () => {
    const s = session([tab({ view: 'gone' }), tab({ history: [['a'], ['zzz']] }), tab({ view: 'ok' })], 2);
    const out = pruneSession(s, (id) => id === 'ok', (_t, p) => p[0] !== 'zzz')!;
    expect(out.tabs.map((t) => t.view)).toEqual([undefined, 'ok']);
    expect(out.tabs[0].history).toEqual([['a']]);
    expect(out.ti).toBe(1);
  });

  it('returns null when nothing is left', () => {
    expect(pruneSession(session([tab({ view: 'gone' })]), () => false, () => true)).toBeNull();
  });
});

import { loadTheme } from '../../adapter/browser';
import { saveText } from '../../adapter/download';
import { EXPORT_FORMATS, exportView, type ExportFormat } from '../../core/export';
import { keyName, type Bindings } from '../../core/keymap';
import type { Model } from '../../core/model';
import type { SortOptions } from '../../core/sort';
import { plural } from '../../core/store';
import type { Def, ViewDefs } from '../../core/views/types';
import type { Overlays } from './overlays.svelte';

export type Delivery = 'download' | 'copy';
export type Say = (text: string, kind?: 'info' | 'warn' | 'error') => void;

/** The format list (no text box: it's three items): Enter downloads, Shift+Enter copies. `names` is what's being exported (for the title). */
export function pickExport(overlays: Overlays, bindings: Bindings, names: string[], run: (format: ExportFormat, how: Delivery) => void) {
  overlays.picker({
    title: names.length === 1 ? `export "${names[0]}"` : `export ${plural(names.length, 'view')}`,
    searchable: false,
    hint: `${keyName(bindings, 'down', 'up')} move · ↵ ${names.length === 1 ? 'download file · S-↵ copy to clipboard' : 'download one file per view'} · ${keyName(bindings, 'escape')} cancel`,
    search: () =>
      EXPORT_FORMATS.map((f) => ({
        key: f.id,
        label: f.label,
        sub: f.sub,
        value: { go: () => run(f.id, 'download'), alt: () => run(f.id, 'copy') },
      })),
  });
}

/** Export views in one format and deliver them; says what happened. */
export async function runExport(o: {
  model: Model;
  defs: ViewDefs;
  views: Def[];
  format: ExportFormat;
  how: Delivery;
  sort?: SortOptions;
  say: Say;
}) {
  const { say, views, how } = o;
  if (how === 'copy' && views.length > 1) return say('copy works on one view at a time', 'warn');
  try {
    const theme = await loadTheme();
    const done: string[] = [];
    for (const def of views) {
      const r = exportView(o.model, def, o.defs, o.format, theme, o.sort);
      if (!r) {
        say(`"${def.name}" matches no bookmarks, nothing exported`, 'warn');
        continue;
      }
      if (how === 'copy') await navigator.clipboard.writeText(r.text);
      else saveText(r.filename, r.mime, r.text);
      done.push(r.filename);
      if (views.length === 1) return say(`${how === 'copy' ? 'copied' : 'saved'} ${r.filename} (${plural(r.count, 'bookmark')})`);
    }
    if (done.length) say(`saved ${done.join(', ')}`);
  } catch (e) {
    say(`export failed: ${(e as Error).message}`, 'error');
  }
}

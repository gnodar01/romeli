<script lang="ts">
  import { onMount } from 'svelte';
  import { createStore, createViewStore, loadSettings } from '../../adapter/browser';
  import { EXPORT_FORMATS, type ExportFormat } from '../../core/export';
  import type { Model } from '../../core/model';
  import { EMPTY_DEFS, type ViewDefs } from '../../core/views/types';
  import { runExport, type Delivery } from '../lib/exportUi';

  let { flash }: { flash: (text: string, error?: boolean) => void } = $props();

  const views = createViewStore();
  const store = createStore(views);
  let defs = $state.raw<ViewDefs>(EMPTY_DEFS);
  let model = $state.raw<Model | null>(null);
  let id = $state('');
  let format = $state<ExportFormat>('bookmarks');

  onMount(async () => {
    defs = await views.load();
    model = await store.load();
    id = defs.views[0]?.id ?? '';
  });

  async function run(how: Delivery) {
    const def = defs.views.find((v) => v.id === id);
    if (!def || !model) return;
    // Fresh bookmarks and the sort set in the browser's settings, like a view tab would use.
    model = await store.load();
    const { sort, reverse, tagsFirst } = await loadSettings();
    await runExport({ model, defs, views: [def], format, how, sort: { sort, reverse, tagsFirst }, say: (t, k) => flash(t, k === 'error' || k === 'warn') });
  }
</script>

<section class="box">
  <span class="box-title">export a view</span>
  <p class="dim">
    Turn a view into a file: bookmarks that Firefox or Chrome can import (<em>Import from HTML</em>; tags are folders, an
    item with several tags appears in each, and the file is not merged into existing folders), a Markdown page, or a
    self-contained web page to send to someone. In the browser, <code>E</code> in a view tab or in the views dialog
    (<code>T</code>) does the same.
  </p>
  {#if defs.views.length}
    <label class="check">
      <select bind:value={id}>
        {#each defs.views as v (v.id)}<option value={v.id}>{v.name}</option>{/each}
      </select>
      as
      <select bind:value={format}>
        {#each EXPORT_FORMATS as f (f.id)}<option value={f.id}>{f.label}</option>{/each}
      </select>
    </label>
    <div class="toolbar">
      <button onclick={() => run('download')}>download</button>
      <button onclick={() => run('copy')}>copy</button>
    </div>
  {:else}
    <p class="dim">No views yet: create one with <code>K</code> in the browser.</p>
  {/if}
</section>

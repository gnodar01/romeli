<script lang="ts">
  import { onMount } from 'svelte';
  import {
    bindingsOf,
    closeTabs,
    createStore,
    loadSettings,
    readPendingWindow,
    saveSettings,
    type WindowSnapshot,
  } from '../../adapter/browser';
  import { parseTagInput } from '../../core/complete';
  import { keyName, type Bindings } from '../../core/keymap';
  import type { Model } from '../../core/model';
  import { defaultSessionName, planSessionSave, sessionPath } from '../../core/session';
  import { plural } from '../../core/store';
  import { formatPath, normalizeTags } from '../../core/tags';
  import Confirm from '../components/Confirm.svelte';
  import { clearLineKey } from '../lib/inputKeys';
  import SessionInput from '../components/SessionInput.svelte';
  import TagInput from '../components/TagInput.svelte';
  import type { ConfirmLine } from '../browser/view';

  const store = createStore();

  let model = $state.raw<Model>();
  let bindings = $state.raw<Bindings>();
  let snap = $state.raw<WindowSnapshot>();
  let loaded = $state(false);
  const prefilled = defaultSessionName();
  let name = $state(prefilled);
  let tags = $state('');
  let closeAfter = $state(false);
  let error = $state('');
  let saving = $state(false);
  let confirm = $state<{ lines: ConfirmLine[] }>();
  let tagsEl = $state<HTMLInputElement>();
  let nameEl = $state<HTMLInputElement>();

  onMount(async () => {
    const [m, s, pending] = await Promise.all([store.load(), loadSettings(), readPendingWindow()]);
    bindings = bindingsOf(s);
    closeAfter = s.closeAfterSave;
    snap = pending;
    model = m;
    loaded = true;
    queueMicrotask(() => {
      nameEl?.focus();
      nameEl?.select();
    });
  });

  /** The session's own tag (always under `sessions/`), and the extra tags every tab gets. */
  const session = $derived(sessionPath(name));
  const extraTags = $derived(model ? normalizeTags(parseTagInput(model, tags)) : []);
  const plan = $derived(model && snap ? planSessionSave(snap.tabs, session, extraTags, model) : undefined);

  const summary = $derived.by(() => {
    if (!snap || !plan) return '';
    const parts = [`${plural(snap.tabs.length, 'tab')}${snap.highlighted ? ' (highlighted)' : ''}`];
    const n = plan.entries.length;
    parts.push(`${n - plan.existing} new`, `${plan.existing} already bookmarked`);
    if (plan.skipped.length) parts.push(`${plan.skipped.length} skipped`);
    return parts.join(', ');
  });
  const extras = $derived.by(() => {
    if (!plan) return [];
    const out: string[] = [];
    if (plan.groups.length) out.push(`groups: ${plan.groups.join(', ')}`);
    if (plan.containers.length) out.push(`containers: ${plan.containers.join(', ')}`);
    if (plan.warnings.length) out.push(`${plan.warnings.length} already in this session (unchanged)`);
    return out;
  });

  async function toggleClose() {
    closeAfter = !closeAfter;
    await saveSettings({ closeAfterSave: closeAfter });
  }

  /** Validate, then save (asking first when it will close tabs). */
  async function submit() {
    if (!plan || !snap || saving) return;
    if (!session.length) return void (error = 'a session name is required');
    if (!plan.entries.length) return void (error = 'no saveable tabs');
    error = '';
    if (!closeAfter) return save();
    const lines: ConfirmLine[] = [`Save ${plural(plan.entries.length, 'page')} and close their tabs?`];
    for (const t of plan.skipped) lines.push({ text: t.title || t.url, sub: `not saved, and stays open: ${t.url}`, warn: true });
    confirm = { lines };
  }

  async function save() {
    if (!plan) return;
    saving = true;
    try {
      await store.saveSession(plan.entries);
      if (closeAfter) await closeTabs(plan.entries.flatMap((e) => e.refs).filter((r): r is number => typeof r === 'number'));
      window.close();
    } catch (e) {
      error = (e as Error).message;
      saving = false;
    }
  }

  function answer(yes: boolean) {
    confirm = undefined;
    if (yes) void save();
    else queueMicrotask(() => tagsEl?.focus());
  }

  const isMac = navigator.platform.toLowerCase().includes('mac');
  const saveKey = isMac ? '⌘↵' : 'C-↵';
  const closeKey = isMac ? '⌥C' : 'Alt+C';

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      e.stopPropagation();
      if (isMac ? e.metaKey : e.ctrlKey) void submit();
      else {
        const next = document.activeElement === nameEl ? tagsEl : nameEl;
        next?.focus();
        next?.setSelectionRange(next.value.length, next.value.length);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      window.close();
    } else if (e.altKey && e.code === 'KeyC') {
      // by physical key: ⌥C types "ç" on a Mac
      e.preventDefault();
      void toggleClose();
    } else clearLineKey(bindings!, e);
  }
</script>

<main>
  {#if loaded && model && bindings}
    <div class="box form" role="dialog" tabindex="-1" {onkeydown}>
      <span class="box-title">save window</span>
      {#if !snap}
        <div class="error">couldn't find a browser window to save</div>
        <div class="hints dim"><span><b>Esc</b> close</span></div>
      {:else}
        <div class="summary">{summary}</div>
        {#each extras as x}<div class="dim">{x}</div>{/each}
        <div class="field">
          <span class="label">session</span>
          <SessionInput {model} {bindings} {prefilled} bind:value={name} bind:input={nameEl} placeholder="name (a/b nests)" />
        </div>
        <div class="field">
          <span class="label">tags</span>
          <TagInput {model} {bindings} bind:value={tags} bind:input={tagsEl} placeholder="extra tags for every tab (optional)" />
        </div>
        <div class="chips">
          {#each [session, ...extraTags].filter((t) => t.length) as t, i}
            {@const isNew = !model.resolve(t)}
            <span class="chip" class:new={isNew} class:primary={i === 0}>
              {i === 0 ? '★ ' : ''}{formatPath(t)}{isNew ? ' +new' : ''}
            </span>
          {:else}
            <span class="dim">a session name is required</span>
          {/each}
        </div>
        <div class="close" class:on={closeAfter}>[{closeAfter ? 'x' : ' '}] close the saved tabs afterwards</div>
        {#if error}<div class="error">{error}</div>{/if}
        <div class="hints dim">
          <span><b>↵</b> next field</span><span><b>{keyName(bindings, 'complete')}</b> complete</span>
          <span><b>{closeKey}</b> close tabs</span>
          <span><b>{saveKey}</b> {saving ? 'saving…' : 'save'}</span><span><b>Esc</b> cancel</span>
        </div>
      {/if}
    </div>
    {#if confirm}<Confirm title="Close tabs" lines={confirm.lines} onAnswer={answer} />{/if}
  {/if}
</main>

<style>
  main {
    height: 100vh;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    padding: 18px 12px;
  }
  .form {
    width: min(640px, calc(100vw - 24px));
    padding-top: 12px;
    background: var(--bg);
  }
  .summary {
    color: var(--fg);
    margin-bottom: 2px;
  }
  .field {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 3px 0;
    margin-top: 6px;
    border-bottom: 1px solid var(--divider);
  }
  .field:focus-within .label {
    color: var(--accent);
  }
  .field > :global(.tag-input),
  .field > :global(.session-input) {
    flex: 1;
    min-width: 0;
  }
  .label {
    width: 7ch;
    flex: none;
    color: var(--dim);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    margin: 8px 0 4px;
    min-height: var(--row);
  }
  .chip {
    color: var(--tag);
  }
  .chip.primary {
    color: var(--tag-primary);
  }
  .chip.new {
    color: var(--tag-new);
  }
  .close {
    color: var(--dim);
  }
  .close.on {
    color: var(--accent);
  }
  .error {
    color: var(--error);
  }
  .hints {
    display: flex;
    flex-wrap: wrap;
    gap: 0 14px;
    margin-top: 6px;
    font-size: var(--font-size-sm);
  }
  .hints b {
    color: var(--fg);
    font-weight: normal;
  }
</style>

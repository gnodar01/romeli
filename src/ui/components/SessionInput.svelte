<script lang="ts">
  import { inputAction, type Bindings } from '../../core/keymap';
  import type { Model } from '../../core/model';
  import { sessionSuggestions } from '../../core/session';
  import CompletionList from './CompletionList.svelte';

  /**
   * The session-name field of the save-window form. Its completions are the form's original (prefilled) name, always
   * first, then the existing sessions; Tab accepts the highlighted one, so adding to an existing session is a
   * completion away, and the original name can be brought back after clearing the field.
   */
  let {
    model,
    bindings,
    prefilled,
    value = $bindable(''),
    input = $bindable<HTMLInputElement | undefined>(),
    placeholder = '',
  }: {
    model: Model;
    bindings: Bindings;
    prefilled: string;
    value?: string;
    input?: HTMLInputElement;
    placeholder?: string;
  } = $props();

  let sel = $state(0);
  let focused = $state(false);
  let dismissed = $state(false);
  let list = $state<HTMLElement>();

  const items = $derived(sessionSuggestions(model, value, prefilled));
  // nothing to offer but the name already typed: no dropdown
  const open = $derived(focused && !dismissed && !(items.length === 1 && items[0].label === value));

  $effect(() => {
    if (sel >= items.length) sel = 0;
    list?.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  });

  function accept() {
    const c = items[sel];
    if (!c) return;
    value = c.label;
    sel = 0;
    dismissed = false;
    queueMicrotask(() => input?.setSelectionRange(value.length, value.length));
  }

  function onkeydown(e: KeyboardEvent) {
    const ctrl = e.ctrlKey && !e.altKey && !e.metaKey;
    if (inputAction(bindings, e) === 'complete' && open) {
      e.preventDefault();
      accept();
    } else if (open && (e.key === 'ArrowDown' || (ctrl && e.key === 'n'))) {
      e.preventDefault();
      sel = (sel + 1) % items.length;
    } else if (open && (e.key === 'ArrowUp' || (ctrl && e.key === 'p'))) {
      e.preventDefault();
      sel = (sel - 1 + items.length) % items.length;
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      dismissed = true;
    }
  }
</script>

<div class="session-input">
  <input
    bind:this={input}
    bind:value
    {placeholder}
    spellcheck="false"
    autocomplete="off"
    oninput={() => {
      dismissed = false;
      sel = 0;
    }}
    {onkeydown}
    onfocus={() => (focused = true)}
    onblur={() => (focused = false)}
  />
  {#if open}
    <CompletionList {items} {sel} bind:list />
  {/if}
</div>

<style>
  .session-input {
    position: relative;
  }
</style>

<script lang="ts">
  import { untrack } from 'svelte';
  import {
    choose,
    chooseNew,
    disabled,
    initialState,
    isSelected,
    menuRows,
    toChoice,
    type Choice,
    type ContainerInfo,
    type MenuRow,
  } from '../../adapter/openMenu';
  import type { GroupInfo } from '../../adapter/openTarget';
  import { KeyResolver, bindingsFor, type Action, type Bindings } from '../../core/keymap';
  import { KeyFeed } from '../lib/keys.svelte';
  import RowList from './RowList.svelte';
  import WrapInput from './WrapInput.svelte';

  /**
   * `O`: one flat menu (where to open, tab group, container) with no dialog after it. j/k move, Space chooses,
   * Enter opens (Shift+Enter also focuses the page and closes romeli), Esc cancels. Space on `new group…`
   * edits its name in the row; Enter or Esc leaves the field with what you typed. Owns its keys while open.
   */
  let {
    items,
    groups,
    containers,
    name,
    bindings,
    onDone,
  }: {
    items: number;
    groups: GroupInfo[];
    containers: ContainerInfo[];
    /** Prefills the new group's name (the tag being opened). */
    name: string;
    bindings: Bindings;
    onDone: (c: (Choice & { focus: boolean }) | null) => void;
  } = $props();

  const rows = $derived(menuRows({ items, groups, containers }));
  let st = $state(untrack(() => initialState(items, name)));
  let cursor = $state(untrack(() => menuRows({ items, groups, containers }).findIndex((r) => r.key === 'where:tab')));
  let editing = $state(false);
  let field = $state<HTMLTextAreaElement>();
  let note = $state('');

  const keys = new KeyFeed();
  const resolver = $derived(new KeyResolver(bindingsFor(bindings, 'dialog')));
  const selectable = (i: number) => rows[i].kind !== 'header';

  function move(by: number) {
    let i = cursor;
    for (let n = 0; n < rows.length; n++) {
      i = (i + by + rows.length) % rows.length;
      if (selectable(i)) return (cursor = i);
    }
  }
  function jump(end: 'top' | 'bottom') {
    cursor = end === 'top' ? rows.findIndex((_, i) => selectable(i)) : rows.length - 1 - [...rows].reverse().findIndex((_, i) => selectable(rows.length - 1 - i));
  }

  function activate(row: MenuRow) {
    note = '';
    if (row.kind === 'text') {
      st = chooseNew(st);
      editing = true;
    } else if (disabled(st, row)) {
      note = 'groups belong to one window: pick a new group, or a different target';
    } else st = choose(st, row);
  }

  const confirm = (focus: boolean) => onDone({ ...toChoice(st, groups), focus });

  function exec(a: Action) {
    switch (a) {
      case 'down': return move(1);
      case 'up': return move(-1);
      case 'top': return jump('top');
      case 'bottom': return jump('bottom');
      case 'halfDown':
      case 'pageDown': return move(5);
      case 'halfUp':
      case 'pageUp': return move(-5);
      case 'toggleSelect': return activate(rows[cursor]);
      case 'openClose': return confirm(false);
      case 'openNewClose': return confirm(true);
      case 'escape':
      case 'quit': return onDone(null);
    }
  }

  function onkeydown(ev: KeyboardEvent) {
    if (editing) return;
    ev.stopPropagation();
    keys.handle(ev, resolver, exec);
  }

  function fieldKeys(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault();
      editing = false;
    }
  }

  $effect(() => {
    if (editing && field) {
      field.focus();
      field.setSelectionRange(st.name.length, st.name.length);
    }
  });
</script>

<svelte:window {onkeydown} />

<div class="overlay-backdrop">
  <div class="box menu" role="dialog" aria-label="open in">
    <span class="box-title">open in{items > 1 ? ` · ${items} items` : ''}</span>
    <div class="rows">
      <RowList {rows} {cursor} active mark={(r) => (isSelected(st, r) ? 'sel' : undefined)}>
        {#snippet row(r)}
          {#if r.kind === 'header'}
            <span class="name hdr">{r.label}</span>
          {:else if r.kind === 'text'}
            {#if editing}
              <span class="lead">new group:</span>
              <span class="field"><WrapInput bind:el={field} bind:value={st.name} placeholder="name" onkeydown={fieldKeys} /></span>
            {:else}
              <span class="name">{st.name ? `new group: ${st.name}` : r.label}</span>
            {/if}
          {:else}
            <span class="name" class:off={disabled(st, r)}>{r.label}</span>
            {#if r.sub}<span class="sub">{r.sub}</span>{/if}
          {/if}
        {/snippet}
      </RowList>
    </div>
    <div class="foot">
      {#if note}
        <span class="warn">{note}</span>
      {:else if editing}
        <span class="dim">↵ / Esc done typing</span>
      {:else}
        <span class="dim">j/k move · Space choose · ↵ open · ⇧↵ open + focus · Esc cancel</span>
      {/if}
    </div>
  </div>
</div>

<style>
  .menu {
    width: min(520px, calc(100vw - 24px));
    padding-top: 10px;
  }
  .rows {
    max-height: 60vh;
    overflow: auto;
  }
  .rows :global(.list) {
    height: auto;
  }
  .name {
    flex: 1;
    min-width: 0;
  }
  .hdr {
    color: var(--dim);
    font-size: var(--font-size-sm);
    padding-top: 4px;
  }
  .off {
    color: var(--dim);
    text-decoration: line-through;
  }
  .sub {
    flex: none;
    color: var(--dim);
    font-size: var(--font-size-sm);
  }
  .lead {
    flex: none;
  }
  .field {
    flex: 1;
    min-width: 0;
  }
  .foot {
    margin-top: 4px;
    padding-top: 2px;
    border-top: 1px solid var(--divider);
    font-size: var(--font-size-sm);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .warn {
    color: var(--warn);
  }
</style>

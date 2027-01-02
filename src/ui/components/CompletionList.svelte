<script lang="ts">
  import Highlight from './Highlight.svelte';

  /** The suggestion dropdown under a text input (TagInput, SessionInput). The owner tracks `sel` and keys. */
  let {
    items,
    sel,
    list = $bindable(),
  }: {
    items: { label: string; positions: number[]; isNew?: boolean }[];
    sel: number;
    list?: HTMLElement;
  } = $props();
</script>

<div class="completions scroll" bind:this={list}>
  {#each items as c, i}
    <div class="row" class:sel={i === sel} class:new={c.isNew}>
      {#if c.isNew}
        {c.label} <span class="badge">[new]</span>
      {:else}
        <Highlight text={c.label} positions={c.positions} />
      {/if}
    </div>
  {/each}
</div>

<style>
  .completions {
    position: absolute;
    left: -10px;
    right: -10px;
    top: calc(var(--row) + 6px);
    max-height: calc(var(--row) * 8 + 2px);
    border: 1px solid var(--border);
    background: var(--popup-bg);
    z-index: 5;
  }
  .row {
    padding: 0 10px;
    color: var(--tag);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .row.new {
    color: var(--tag-new);
  }
  .row.sel {
    background: var(--line-bg);
  }
  .badge {
    color: var(--dim);
  }
</style>

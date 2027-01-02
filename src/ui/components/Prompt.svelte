<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import type { Bindings } from '../../core/keymap';
  import { clearLineKey } from '../lib/inputKeys';
  import WrapInput from './WrapInput.svelte';

  let {
    title,
    value = '',
    hint = '',
    bindings,
    onInput,
    onSubmit,
    onCancel,
  }: {
    title: string;
    value?: string;
    hint?: string;
    bindings: Bindings;
    onInput?: (v: string) => void;
    onSubmit: (v: string) => void;
    onCancel: () => void;
  } = $props();

  let v = $state(untrack(() => value));
  let input = $state<HTMLTextAreaElement>();

  onMount(() => {
    input?.focus();
    input?.setSelectionRange(v.length, v.length);
  });

  function onkeydown(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      onSubmit(v);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    } else clearLineKey(bindings, e);
  }
</script>

<div class="overlay-backdrop">
  <div class="box prompt">
    <span class="box-title">{title}</span>
    <WrapInput bind:el={input} bind:value={v} {onkeydown} oninput={() => onInput?.(v)} />
    {#if hint}<div class="dim hint">{hint}</div>{/if}
  </div>
</div>

<style>
  .prompt {
    width: min(520px, calc(100vw - 24px));
    padding-top: 10px;
  }
  .hint {
    font-size: var(--font-size-sm);
    margin-top: 4px;
  }
</style>

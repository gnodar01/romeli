<script lang="ts">
  import type { Bindings } from '../../core/keymap';
  import Confirm from '../components/Confirm.svelte';
  import HelpPane from '../components/HelpPane.svelte';
  import OpenMenu from '../components/OpenMenu.svelte';
  import Picker from '../components/Picker.svelte';
  import Prompt from '../components/Prompt.svelte';
  import type { Overlays } from './overlays.svelte';

  let { overlays, bindings }: { overlays: Overlays; bindings: Bindings } = $props();
  const o = $derived(overlays.current);
</script>

{#if o?.kind === 'prompt'}
  <Prompt {...o} {bindings} />
{:else if o?.kind === 'confirm'}
  <Confirm title={o.title} lines={o.lines} onAnswer={o.onAnswer} />
{:else if o?.kind === 'picker'}
  <Picker
    title={o.title}
    value={o.value}
    placeholder={o.placeholder}
    hint={o.hint}
    searchable={o.searchable}
    search={o.search}
    {bindings}
    deleteBack={o.deleteBack}
    onPick={(act, alt) => {
      overlays.close();
      (alt && act.alt ? act.alt : act.go)();
    }}
    onCancel={() => {
      const cancel = o.onCancel;
      overlays.close();
      cancel?.();
    }}
  />
{:else if o?.kind === 'openMenu'}
  <OpenMenu items={o.items} groups={o.groups} windows={o.windows} defaultWindow={o.defaultWindow} containers={o.containers} name={o.name} where={o.where} {bindings} onDone={o.onDone} />
{:else if o?.kind === 'help'}
  <HelpPane {bindings} screens={o.screens} onClose={() => overlays.close()} />
{/if}

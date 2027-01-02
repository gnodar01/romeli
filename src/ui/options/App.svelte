<script lang="ts">
  import { onMount } from 'svelte';
  import { bindingsOf, createStore, createViewStore, DEFAULT_SETTINGS, loadSettings, saveSettings, type Settings } from '../../adapter/browser';
  import {
    ACTIONS,
    DEFAULT_BINDINGS,
    describeAction,
    eventToKey,
    formatBindings,
    fullBindings,
    platformWarnings,
    sanitizeBindings,
    screenHas,
    SCREENS,
    type Action,
  } from '../../core/keymap';
  import { normalizeName, plural } from '../../core/store';
  import { formatPath } from '../../core/tags';
  import { platform } from '../../platform';
  import { ext } from '../../platform/ext';
  import { clearLineKey } from '../lib/inputKeys';
  import Commented from './Commented.svelte';
  import TextIO from './TextIO.svelte';
  import ThemeEditor from './ThemeEditor.svelte';
  import ViewsIO from './ViewsIO.svelte';
  import ExportViews from './ExportViews.svelte';

  const isMac = navigator.platform.toLowerCase().includes('mac');
  const store = createStore(createViewStore());

  let settings = $state<Settings>(DEFAULT_SETTINGS);
  let commands = $state<browser.commands.Command[]>([]);
  let cmdErrors = $state<Record<string, string>>({});
  let filter = $state('');
  let status = $state<{ text: string; error: boolean } | null>(null);
  let recording = $state<Action | null>(null);
  let recordingCmd = $state<string | null>(null);
  let badTags = $state<{ path: string; name: string }[]>([]);
  let dups = $state<{ path: string; title: string }[]>([]);
  let dupFolders = $state<{ path: string; n: number }[]>([]);
  let keysJson = $state('');
  /** What the last keys import ignored or expects not to work on this OS. */
  let importNotes = $state<string[]>([]);
  let statusTimer: ReturnType<typeof setTimeout> | undefined;

  const actions = (Object.keys(ACTIONS) as Action[]).filter((a) => !platform.hiddenActions.includes(a));
  const describe = (a: Action) => describeAction(a, platform.browserName);
  const bound = (a: Action) => settings.bindings[a] ?? DEFAULT_BINDINGS[a];
  const shown = $derived(
    actions.filter((a) => {
      const q = filter.toLowerCase();
      return !q || a.toLowerCase().includes(q) || describe(a).toLowerCase().includes(q) || bound(a).join(' ').includes(filter);
    }),
  );
  /** Keys bound to more than one action on the same screen (see `Screen`). */
  const conflicts = $derived.by(() => {
    const seen = new Map<string, Action[]>();
    for (const a of actions) for (const k of bound(a)) seen.set(k, [...(seen.get(k) ?? []), a]);
    const clash = (as: Action[]) => SCREENS.some((s) => as.filter((a) => screenHas(s, a)).length > 1);
    return new Map([...seen].filter(([, v]) => clash(v)));
  });

  async function loadBadTags() {
    await store.load();
    badTags = store.unnormalizedTags().map((t) => ({ path: formatPath(t.path), name: t.name }));
    dupFolders = store.duplicateFolders().map((t) => ({ path: formatPath(t.path), n: t.ids.length }));
    dups = store.duplicateCopies().map((c) => ({ path: formatPath(c.tag.path), title: c.title || c.url }));
  }

  const fmtKeys = (b: Settings['bindings']) => formatBindings(fullBindings(b, actions));

  onMount(async () => {
    settings = await loadSettings();
    keysJson = fmtKeys(settings.bindings);
    commands = await ext.commands.getAll();
    await loadBadTags();
  });

  /** Info messages fade after a few seconds; errors stay until dismissed (Esc / click) or replaced. */
  function flash(text: string, error = false) {
    status = { text, error };
    clearTimeout(statusTimer);
    if (!error) statusTimer = setTimeout(() => (status = null), 3000);
  }

  async function saveBindings(bindings: Settings['bindings'], label: string) {
    settings = await saveSettings({ bindings });
    keysJson = fmtKeys(settings.bindings);
    flash(label);
  }

  function setBinding(a: Action, value: string) {
    const keys = value.split(/\s+/).filter(Boolean);
    const bindings = { ...settings.bindings };
    if (keys.join(' ') === DEFAULT_BINDINGS[a].join(' ')) delete bindings[a];
    else bindings[a] = keys;
    return saveBindings(bindings, `saved: ${describe(a)}`);
  }

  const resetAll = () => saveBindings({}, 'all keys reset to defaults');

  async function importKeys() {
    let raw: unknown;
    try {
      raw = JSON.parse(keysJson);
    } catch (e) {
      return flash(`invalid JSON: ${(e as Error).message}`, true);
    }
    const { bindings, problems } = sanitizeBindings(raw);
    await saveBindings(bindings, 'keys imported');
    importNotes = [...problems.map((p) => `ignored: ${p}`), ...platformWarnings(bindings, isMac)];
  }

  /** Record a single key press (e.g. <C-x>) and append it to the binding being edited. */
  function onRecordKey(e: KeyboardEvent, a: Action) {
    if (recording !== a) return;
    if (e.key === 'Escape' && !e.ctrlKey) {
      recording = null;
      return;
    }
    const k = eventToKey(e);
    if (!k) return;
    e.preventDefault();
    void setBinding(a, [...bound(a), k].join(' '));
    recording = null;
  }

  // ---------------------------------------------------------------- global shortcuts

  const SPECIAL: Record<string, string> = {
    ',': 'Comma',
    '.': 'Period',
    ' ': 'Space',
    Home: 'Home',
    End: 'End',
    PageUp: 'PageUp',
    PageDown: 'PageDown',
    Insert: 'Insert',
    Delete: 'Delete',
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
  };

  /** Convert a key press to Firefox's commands syntax, e.g. MacCtrl+Shift+M. */
  function toCommandShortcut(e: KeyboardEvent): string | null {
    let key: string | undefined;
    if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
    else if (/^Digit\d$/.test(e.code)) key = e.code.slice(5);
    else if (/^F\d{1,2}$/.test(e.key)) key = e.key;
    else key = SPECIAL[e.key];
    if (!key) return null;
    const mods: string[] = [];
    if (isMac) {
      if (e.metaKey) mods.push('Command');
      if (e.ctrlKey) mods.push('MacCtrl');
    } else if (e.ctrlKey) mods.push('Ctrl');
    if (e.altKey) mods.push('Alt');
    if (e.shiftKey) mods.push('Shift');
    return [...mods, key].join('+');
  }

  function onRecordCommand(e: KeyboardEvent, name: string) {
    if (recordingCmd !== name) return;
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    recordingCmd = null;
    if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.metaKey) return;
    const s = toCommandShortcut(e);
    if (!s) return void (cmdErrors[name] = `unsupported key "${e.key}"`);
    void setCommand(name, s);
  }

  async function setCommand(name: string, shortcut: string) {
    try {
      if (shortcut.trim()) await ext.commands.update({ name, shortcut: shortcut.trim() });
      else await ext.commands.reset(name);
      commands = await ext.commands.getAll();
      delete cmdErrors[name];
      flash(`shortcut saved: ${shortcut.trim() || 'default'}`);
    } catch (e) {
      cmdErrors[name] = `"${shortcut}" was rejected: ${(e as Error).message}`;
      flash(`invalid shortcut "${shortcut}"`, true);
    }
  }

  // ---------------------------------------------------------------- folder names

  async function normalize() {
    try {
      const { entry } = await store.normalizeNames();
      await loadBadTags();
      flash(entry ? entry.label : 'nothing to normalize');
    } catch (e) {
      flash((e as Error).message, true);
    }
  }

  async function mergeFolders() {
    try {
      const { entry } = await store.mergeDuplicateFolders();
      await loadBadTags();
      flash(entry ? entry.label : 'nothing to merge');
    } catch (e) {
      flash((e as Error).message, true);
    }
  }

  async function mergeDuplicates() {
    try {
      const { entry } = await store.mergeDuplicates();
      await loadBadTags();
      flash(entry ? entry.label : 'nothing to merge');
    } catch (e) {
      flash((e as Error).message, true);
    }
  }

  async function setClose(v: 'persist' | 'quit') {
    settings = await saveSettings({ closeBehavior: v });
  }

  async function setAsk(v: boolean) {
    settings = await saveSettings({ askNormalize: v });
  }
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key === 'Escape' && status?.error) status = null;
    else clearLineKey(bindingsOf(settings), e);
  }}
/>

<main>
  <h1><span class="pink">romeli</span> <span class="dim">· settings</span></h1>

  <section class="box">
    <span class="box-title">global shortcuts</span>
    {#if platform.shortcuts.editable}
      <p class="dim">
        Press <i>record</i> and then the key combination, or type it in Firefox syntax ({isMac
          ? 'MacCtrl+Shift+M, Command+Alt+K'
          : 'Ctrl+Shift+M, Alt+Shift+K'}). Empty resets to the default. Also editable at about:addons → ⚙ → Manage
        Extension Shortcuts.
      </p>
      {#each commands as c (c.name)}
        <div class="row">
          <label class="desc" for="cmd-{c.name}">{c.description}</label>
          <input
            id="cmd-{c.name}"
            class="key"
            value={c.shortcut ?? ''}
            spellcheck="false"
            onchange={(e) => setCommand(c.name!, e.currentTarget.value)}
          />
          <button
            class:rec={recordingCmd === c.name}
            onclick={() => (recordingCmd = recordingCmd === c.name ? null : c.name!)}
            onkeydown={(e) => onRecordCommand(e, c.name!)}
          >
            {recordingCmd === c.name ? 'press keys…' : 'record'}
          </button>
          {#if cmdErrors[c.name!]}<span class="error-line">{cmdErrors[c.name!]}</span>{/if}
        </div>
      {/each}
    {:else}
      {@const settingsUrl = platform.shortcuts.settingsUrl}
      <p class="dim">
        {platform.browserName} doesn't let extensions change their own shortcuts. Set them at
        <code>{settingsUrl}</code>.
      </p>
      <!-- Chrome also lists the unnamed toolbar-button command (_execute_action) -->
      {#each commands.filter((c) => c.description) as c (c.name)}
        <div class="row">
          <span class="desc">{c.description}</span>
          <span class="key">{c.shortcut || 'not set'}</span>
        </div>
      {/each}
      <div class="toolbar">
        <button onclick={() => ext.tabs.create({ url: settingsUrl })}>open shortcut settings</button>
      </div>
    {/if}
  </section>

  <section class="box">
    <span class="box-title">browser keys</span>
    <p class="dim">
      Space-separated sequences per action, vim style: <code>j</code> <code>gg</code> <code>&lt;C-u&gt;</code>
      <code>&lt;Space&gt;</code> <code>,a</code>. Or focus <i>record</i>, press Enter, then press the key to add
      (handy for modifiers).
    </p>
    <div class="toolbar">
      <input class="filter" placeholder="filter…" bind:value={filter} spellcheck="false" />
      <button onclick={resetAll}>reset all</button>
    </div>
    <div class="table">
      {#each shown as a (a)}
        {@const keys = bound(a)}
        <div class="row" class:custom={!!settings.bindings[a]}>
          <label class="desc" for="key-{a}"
            ><Commented text={describe(a)} />
            <span class="json-key">{a}</span></label
          >
          <input
            id="key-{a}"
            class="key"
            value={keys.join(' ')}
            spellcheck="false"
            onchange={(e) => setBinding(a, e.currentTarget.value)}
          />
          <button
            class:rec={recording === a}
            onclick={() => (recording = recording === a ? null : a)}
            onkeydown={(e) => onRecordKey(e, a)}
          >
            {recording === a ? 'press key…' : 'record'}
          </button>
          {#each keys.filter((k) => conflicts.has(k)) as k}
            <span class="conflict">{k} also: {conflicts.get(k)!.filter((x) => x !== a).join(', ')}</span>
          {/each}
        </div>
      {/each}
    </div>

    <h2>JSON</h2>
    <p class="dim">
      Every action's keybinds, for sharing or backup. Edit or paste, then apply. Omitted actions
      keep their defaults. Moving between macOS and Windows/Linux: ⌘ keys (<code>&lt;D-…&gt;</code>) become the
      Windows/Super key, and a few Ctrl keys are taken by the browser there; applying warns about those.
    </p>
    <TextIO
      bind:value={keysJson}
      what="keys JSON"
      onApply={importKeys}
      onRevert={() => {
        keysJson = fmtKeys(settings.bindings);
        importNotes = [];
      }}
      {flash}
    />
    {#each importNotes as n}<div class="conflict">{n}</div>{/each}
  </section>

  <section class="box">
    <span class="box-title">tidy up</span>
    <p class="dim">
      Tag lists use <code>,</code> and <code>/</code> as separators, so folder names containing them are ambiguous.
      Normalizing renames <code>,</code> → <code>;</code> and <code>/</code> → <code>|</code>. From here it can't be
      undone; from the prompt in the browser, <code>u</code> undoes it.
    </p>
    {#if badTags.length}
      <div class="bad scroll">
        {#each badTags as t}<div>{t.path} <span class="dim">→</span> {normalizeName(t.name)}</div>{/each}
      </div>
      <div class="toolbar">
        <button onclick={normalize}>normalize {plural(badTags.length, 'folder')}</button>
      </div>
    {:else}
      <p class="ok">all folder names are clean</p>
    {/if}
    <p class="dim">
      The browser lets two folders with the same name sit side by side (importing bookmarks can do that). romeli shows
      them as one tag; merging moves everything into the first and removes the rest. From here it can't be undone;
      from the prompt in the browser, <code>u</code> undoes it.
    </p>
    {#if dupFolders.length}
      <div class="bad scroll">
        {#each dupFolders as d}<div>{d.path} <span class="dim">·</span> {d.n} folders</div>{/each}
      </div>
      <div class="toolbar">
        <button onclick={mergeFolders}>merge {plural(dupFolders.length, 'tag')}</button>
      </div>
    {:else}
      <p class="ok">no same-named folders</p>
    {/if}
    <p class="dim">
      A folder can hold the same bookmark twice; romeli shows it once. Merging removes the extra copies and keeps
      the oldest. From here it can't be undone; from the prompt in the browser, <code>u</code> undoes it.
    </p>
    {#if dups.length}
      <div class="bad scroll">
        {#each dups as d}<div>{d.path} <span class="dim">·</span> {d.title}</div>{/each}
      </div>
      <div class="toolbar">
        <button onclick={mergeDuplicates}>merge {plural(dups.length, 'duplicate')}</button>
      </div>
    {:else}
      <p class="ok">no duplicate bookmarks</p>
    {/if}
    <label class="check">
      <input type="checkbox" checked={settings.askNormalize} onchange={(e) => setAsk(e.currentTarget.checked)} />
      ask when romeli opens and finds either
    </label>
  </section>

  <section class="box">
    <h2>Closing romeli</h2>
    <p class="dim">
      <code>q</code> closes romeli and keeps its tabs and location for next time; <code>Q</code> quits and forgets them. Closing
      the window with the mouse or ⌘W forgets them too. This setting is for keys that open a page and then close romeli (Enter).
    </p>
    <label class="check">
      <select value={settings.closeBehavior} onchange={(e) => setClose(e.currentTarget.value as 'persist' | 'quit')}>
        <option value="persist">keep the session (like q)</option>
        <option value="quit">quit and forget it (like Q)</option>
      </select>
      after opening a page
    </label>
  </section>

  <ViewsIO {flash} />

  <ExportViews {flash} />

  <ThemeEditor {flash} />

  {#if status}
    <button class="status" class:error={status.error} onclick={() => (status = null)}>
      {status.text}{#if status.error}<span class="dim"> · Esc to dismiss</span>{/if}
    </button>
  {/if}
</main>

<style>
  :global(body) {
    overflow: auto;
  }
  main {
    max-width: 900px;
    margin: 0 auto;
    padding: 16px 16px 60px;
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  main :global {
    h1 {
      font-size: 16px;
      margin: 0;
    }
    .pink {
      color: var(--accent);
    }
    section {
      padding-top: 14px;
    }
    p {
      margin: 0 0 8px;
    }
    h2 {
      font-size: inherit;
      font-weight: normal;
      color: var(--accent);
      margin: 14px 0 4px;
    }
    textarea {
      font: inherit;
      color: var(--fg);
      border: 1px solid var(--border);
      width: 100%;
      resize: vertical;
      background: var(--popup-bg);
      padding: 4px 8px;
      caret-color: var(--caret);
    }
    textarea:focus {
      outline: none;
      border-color: var(--accent);
    }
    code {
      color: var(--key);
    }
    .row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 240px 110px;
      gap: 10px;
      align-items: center;
      padding: 1px 0 1px 6px;
      border-left: 2px solid transparent;
      border-bottom: 1px solid var(--row-line);
    }
    .row:focus-within {
      background: var(--focus-bg);
      border-left-color: var(--accent);
    }
    .row:focus-within .desc {
      color: var(--accent);
    }
    .row.custom .desc {
      color: var(--modified);
    }
    .desc .comment {
      color: var(--dim);
    }
    /* The row's key in the JSON below, shown while the row is focused (it wraps rather than overflows). */
    .json-key {
      display: none;
      color: var(--dim);
      overflow-wrap: anywhere;
    }
    .row:focus-within .json-key {
      display: inline;
    }
    .key {
      color: var(--accent);
      border-bottom: 1px solid var(--divider);
      padding: 0 4px;
    }
    .key:focus {
      background: var(--line-bg);
      color: var(--key);
      border-bottom-color: var(--key);
    }
    .toolbar {
      display: flex;
      gap: 10px;
      margin: 6px 0;
    }
    .filter {
      border-bottom: 1px solid var(--border);
    }
    .filter:focus {
      border-bottom-color: var(--accent);
    }
    button {
      white-space: nowrap;
      font: inherit;
      color: var(--fg);
      background: var(--button-bg);
      border: 1px solid var(--border);
      padding: 0 8px;
      cursor: pointer;
    }
    button:focus {
      outline: none;
      border-color: var(--accent);
      color: var(--accent);
    }
    button.rec {
      background: var(--error);
      color: var(--bg);
    }
    .conflict {
      grid-column: 1 / -1;
      color: var(--warn);
      font-size: var(--font-size-sm);
    }
    .error-line {
      grid-column: 1 / -1;
      color: var(--error);
      font-size: var(--font-size-sm);
    }
    .bad {
      max-height: 200px;
      color: var(--tag);
    }
    .ok {
      color: var(--ok);
    }
    .check {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .check input {
      width: auto;
      accent-color: var(--accent);
    }
    .status {
      position: fixed;
      bottom: 12px;
      right: 14px;
      max-width: calc(100vw - 28px);
      white-space: normal;
      text-align: left;
      color: var(--ok);
      background: var(--popup-bg);
      border: 1px solid var(--ok);
      padding: 4px 10px;
    }
    .status.error {
      color: var(--error);
      border-color: var(--error);
    }
  }
</style>

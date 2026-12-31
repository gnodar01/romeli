# romeli

<picture>
    <img alt="romeli" src="public/icons/romeli.svg" height="256px">
</picture>

A keyboard-driven Firefox and Chrome extension that manages your **native browser bookmarks** as
[geekmarks-style hierarchical tags](https://dmitryfrank.com/projects/geekmarks/article), with a
[yazi](https://yazi-rs.github.io/)-like Miller-column interface in the [Dracula](https://draculatheme.com) palette (fully themeable).
No server: the browser's bookmark tree is the source of truth and its sync (Firefox Sync, Chrome sync) carries
it everywhere. (Firefox and Chrome don't share bookmarks with each other.)

## How tags map onto bookmarks

Firefox [standardizes](https://support.mozilla.org/en-US/kb/bookmarks-firefox) a set of special bookmark folders.
The *Bookmarks Menu* folder contains items that appear in the top level of the Bookmarks menu bar.
The *Bookmarks Toolbar* folder contains items that appear in the [toolbar](https://support.mozilla.org/en-US/kb/bookmarks-firefox#w_bookmarks-toolbar), at the top of each Firefox window, when not hidden.
The *Other Bookmarks* folder shows up as a folder on the right-hand side of the toolbar, if it's not empty and not [hidden](https://support.mozilla.org/en-US/kb/remove-other-bookmarks-folder-from-bookmarks-toolbar).
The *Mobile Bookmarks* folder for bookmarks made on mobile devices with firefox, if any.

Chrome has a more limited set of special bookmark folders.
The *Bookmarks Bar* folder contains items that appear in the toolbar, at the top of each Chrome window, if visible.
The *Other Bookmarks* folder contains all other bookmarks. In the bookmarks manager, you explicitly see "Other Bookmarks", and in the bookmarks sidebar you see just its contents at the top level.

romeli treats *Other Bookmarks* as the top level. So a tag like `linux/terminal` actually lives in `Other Bookmarks/linux/terminal` in Firefox and Chrome.
In Firefox *Bookmarks Menu* and *Bookmarks Toolbar* show up at the top level as `menu/` and `toolbar/` with special indicators next to them.
In Chrome *Bookmarks Bar* shows up as `toolbar/` at the top level with a special indicator next to it.

When you save a new url with romeli, you assign it a list of tags, which map to the corresponding location in the native bookmakrs.
Tagging as `linux/terminal/` and `menu/` will create a native bookmark in `Other Bookmarks/linux/terminal/` and a copy in `Bookmarks Menu/`.
The first item in the list is special, and is considered the primary tag, having a star indicator next to it.
The only real relevancy for that is when you search for an item its primary tag location is the one that shows up, with the others filtered out to avoid cluttering the search results.

Untagged items show up directly in *Other Bookmarks*, at the top level, i.e. (`/`).

Some things to note:
* WebExtensions cannot access Firefox's built-in tags, so romeli tags do not map to browser-native tags.
  Instead, romeli tags are just real folder locations in native bookmarks.
* Tag order defaults to copy age (oldest = primary).
  Reorders done in romeli (`e`) are stored in `storage.sync` (only for items whose order differs),
  keyed by URL and tag *path*, so it syncs too.
* Deleting the primary copy makes the next tag primary automatically.
* Redundancy is collapsed geekmarks-style: adding `linux/terminal/` replaces `linux/`; adding `linux/` when
  `linux/terminal/` exists is a no-op with a warning.
* Edits made in the browser's own bookmark manager win: romeli listens to bookmark events and rebuilds.

## Usage

| Shortcut | |
|---|---|
| `Ctrl+Shift+M` (macOS) · `Alt+Shift+M` | Open the browser (also the toolbar button); if the current page is bookmarked, jump to its primary tag |
| `Ctrl+Shift+B` (macOS) · `Alt+Shift+B` | Bookmark the current page (opens edit mode if already bookmarked) |
| `Ctrl+Shift+W` (macOS) · `Alt+Shift+W` | Save this window's tabs as a [session](#sessions) |

The browser picks the macOS or Windows/Linux default automatically on install. In Firefox, change them in romeli's
settings page (press *record*, then the combination) or `about:addons → ⚙ → Manage Extension Shortcuts`. Chrome
doesn't let extensions change their own shortcuts: use `chrome://extensions/shortcuts` (linked from the settings page).

**Bookmark form** (create/edit): `Enter` / `Shift+Enter` cycle name → url → tags, `⌘Enter` (macOS) or
`Ctrl+Enter` saves, `Esc` cancels. In the tags field `Tab` accepts a completion, `↑/↓` or `C-n/C-p` cycle,
`,` starts the next tag, `C-w` deletes back one level (`Tab` and `C-w` are remappable: *complete*, *deleteBack*). Unknown tags are offered as `+ create … [new]`.

### Open in… (`O`)

One flat menu, no dialog after it. `j`/`k` (or the arrows) move, `Space` chooses, `Enter` opens and keeps romeli in front,
`Shift+Enter` opens, focuses the page and closes romeli, `Esc` cancels. The highlighted row is purple and chosen rows are
yellow with the bar on the left, like selections in the browser.

1. **Open in** (choose one): for one item *current tab* / *new tab* (the default) / *new window*; for several (a selection,
   or a tag's items) *current window* (the default, as new tabs) / *new window*.
2. **Tab group** (zero or one): *no group* (the default), a group that already exists in that window, or *new group…*:
   `Space` on it types the name in the row (a tag's name is prefilled), `Enter` or `Esc` leaves the field keeping the text,
   `Space` edits again. `Space` on a chosen group clears it. An empty name opens without a group.
3. **Container** (Firefox only, zero or one): *no container* (the default) or one of your containers. Romeli never creates one.

Choices adjust each other rather than failing: a group or container needs a tab of its own (so *current tab* becomes
*new tab*), and a group belongs to one window (so *new window* drops an existing group and greys them out; a *new group…*
still works). Without a normal browser window left, the pages open in a new one. The old plain "new tab, stay in
romeli" is the `openNew` action, unbound by default.

### Sessions

`Ctrl+Shift+W` (macOS) / `Alt+Shift+W` saves the tabs of the window you were in as bookmarks. Every session lives
under the top-level `sessions/` tag, and `gs` jumps there. The form has a *session* name, prefilled with the date and time
(`2026-12-30-1530`), which becomes `sessions/2026-12-30-1530`; call it `foo` and it's `sessions/foo`, or `work/foo` for
`sessions/work/foo`. A *tags* field adds optional extra tags to every tab. If several tabs are highlighted
(`Cmd`/`Shift`-click) only those are saved. The form shows how many tabs are new, already bookmarked (they keep their
other tags and just gain the session tag) and skipped (`about:`, `chrome:`, extension pages and other non-web
addresses), plus the tab groups and containers it found. `Enter` moves between the fields, `⌘Enter` / `Ctrl+Enter`
saves, `Esc` cancels, `⌥C` / `Alt+C` toggles *close the saved tabs afterwards* (remembered; it asks y/N first and names
the tabs that aren't saved and so stay open). Saving can't be undone from romeli's `u` (it's a separate window); delete
the session tag instead.

A tab in a tab group, or in a Firefox container, is saved under a reserved sub-tag of the session:
`sessions/foo/_group_work`, `sessions/foo/_container_Shopping` (`,` and `/` in names become `;` and `|`; an untitled group is
`_group_untitled`). Plain tabs sit directly in `sessions/foo`. They are ordinary tags, drawn in their own colour.

Anything inside `sessions/` behaves as a session, whatever its name; `sessions/` itself doesn't, and neither does a
`sessions` folder anywhere else. Opening one (`O`, `Shift+Enter`, or `o`/`Enter` on a selection inside it) reopens
everything under it, sub-tags included, **in a fresh window**, in the order the tabs were saved, each group recreated
(tabs sharing a name share one new group) and each container tab back in its container (Firefox; a container that no
longer exists is skipped with a warning). In the `O` menu *new window* is preselected; choosing anything else (the
current window, a group, a container) opens the pages the plain way and ignores the markers. Opening a single item on
its own never uses them. Group colours and collapsed state aren't saved.

Chrome needs the `tabs` permission for this (to read the other tabs' addresses and titles), which adds a "read your
browsing history" line to its install prompt.

### Browser keys (all remappable in settings)

| Keys | Action |
|---|---|
| `h j k l`, arrows | parent / down / up / enter tag or open item (an item opens in the current tab and the page gets focus) |
| `gg` `G` `C-u` `C-d` `C-b` `C-f` | top / bottom / half page / page |
| `H` `L` | back / forward in history |
| `gh` `gb` `gm` `gs` | top level / `toolbar/` / `menu/` (Firefox only) / `sessions/` |
| `g[` `g]` | on an item: go to its previous / next tag (wraps around) |
| `o` | open in current tab, keep focus on romeli (on a tag: enter) |
| `Enter` | open in current tab, focus it and close romeli (on a tag: enter) |
| `O` | the *open in…* menu (below) for the hovered item, the selection, or a tag's items |
| `Shift+Enter` | open in new tab, focus it and close romeli (on a tag: open all its items) |
| *(unbound)* | `openNew`: open in new tab, keep focus on romeli, no pickers (what `O` did before 0.5.0; bind it in settings) |
| `Space` `v` `V` `C-a` `C-i` | toggle select / visual / visual-unset / select all / invert |
| `y` then `p` | add the current tag to the yanked items (on tags: copy the subtree) |
| `x` then `p` | move: replace the tag the item was cut from (on tags: move the folder) |
| `P` | paste into the hovered tag · `Y`/`X` cancel |
| `d` | delete this copy / tag (items losing their last tag become untagged) — confirms |
| `D` | delete the item everywhere — confirms |
| `a` | create (`name/` creates a tag, a url or name opens the bookmark form) |
| `r` `e` | rename / edit an item's url, name and tag list |
| `/` `n` `N` | find in column: all occurrences highlighted, `[n/m]` in the status bar, `Esc` clears |
| `f` | filter column (fuzzy) |
| `z` | fuzzy jump to any tag or item |
| `s` / `S` | search bookmarks (title/url) / tags — `Shift+Enter` opens in a new browser tab / romeli tab |
| (in `z` `s` `S`) | `↑/↓` or `C-n/C-p` move, `Tab` completes the query to the highlighted row, `C-w` deletes back (in `z`, an item's title first, then one tag at a time), `C-u` clears |
| `,a` `,c` `,m` `,n` (+ shift = reverse) `,t` | sort alpha / added / modified / native (browser) order, tags-first toggle |
| `R` | recursive view (include items from subtags) |
| `t` `1`–`9` `[` `]` `{` `}` `C-c` | tabs (`{` `}` move the current tab) |
| `cc` `cn` `ct` | copy url / name / tag path |
| `u` `C-r` | undo / redo |
| `T` `K` | open views (as read-only tabs) / edit views and vars — see *Views* |
| `E` | in a view tab or the `T` dialog: export the view — see *Exporting a view* |
| `?` `F1` | key reference pane (`j/k` scroll, `J/K` half page, `gg/G`, `Esc`) |
| `Esc` | cancel |
| `q` | close romeli, keeping its tabs and location for next time |
| `Q` | quit: close romeli and forget them |

The keymap can be copied out and pasted back in as JSON (Settings → *browser keys* → JSON), separately from the
theme: one line per action, and actions left out keep their defaults. ⌥ keys are written by the physical key
(`<A-k>`, not macOS's `˚`), so they mean the same everywhere. Applying warns about keys unlikely to work on this OS:
⌘ keys (`<D-…>`) off macOS, and Ctrl keys Firefox and Chrome keep for themselves on Windows/Linux (`C-w`, `C-t`…).

### Views

A **view** is a saved filter over your tags, opened as a read-only romeli tab. It's a boolean expression of tags
and **vars**; a var is an expression of tags only, and the only way to group (there are no parentheses):

```
[vars]
linux_news := tech/linux/ & media/articles/tech/
compiled_langs := tech/languages/c/ + tech/languages/rust/

[views]
scripting langs := tech/languages/ & !{compiled_langs}
```

- Operators, tightest first: `!` not, `&` and, `^` xor, `+` or. A tag includes its subtags.
- A view shows its matches only under the tags it references (without `!`), with empty folders pruned. A part of
  the expression with nothing positive in it (`!tech/`) widens that to the whole tree.
- `T` lists the views (`/` `n` `N` `f` `Space` `v` `V` work as in the browser); `Enter` or `o` opens the selected ones
  as tabs. In a view tab everything is read-only (yanking works); `g.` goes to an item's primary tag in a normal tab.
- `K` is the editor: `[` `]` switch between the viewset and varset, `l` `h` between the list and the expression.
  In the list, `a` `r` `d` add / rename / delete, `y`+`p` duplicates, `x`+`p` reorders. In the expression,
  one operand per row: `a` adds a tag (or var) below the cursor, `r` replaces, `d` deletes, `!` toggles not, `~`
  cycles `+ & ^`, `y`/`x`+`p` copy / move rows (also into another entry). Counts show how many items match.
  `u` `C-r` undo and redo editor changes only.
- Renaming or moving a tag in romeli updates the views that use it (and `u` reverts both). A reference to a tag that
  no longer exists stays, matches nothing, and shows as *missing*.
- Views are stored on this device only (`storage.local`, no size limits). Settings → *views* has them as text
  (the format above) for backup and sharing.

### Exporting a view

`E` in a view tab (or in the `T` dialog, on the cursor's view or the selected ones) asks for a format: `Enter`
downloads a file, `Shift+Enter` copies it to the clipboard. Settings → *export a view* does the same. Tags and
bookmarks are ordered like the tab (the sort in settings, tags first or mixed); an item with several tags is listed
under each of them. A view that matches nothing exports nothing.

- **importable bookmarks** (`<view>.bookmarks.html`): *Import from HTML* in Firefox (Bookmarks → Manage → Import and
  Backup) and Chrome (Bookmark manager → ⋮ → Import bookmarks). Tags become folders at their real paths, with no
  wrapper folder, so importing into the profile you exported from duplicates the tags that already exist: the browsers
  don't merge (they put imports under an *Imported* folder, which is easy to delete). `toolbar/` goes to the bookmarks
  toolbar; `menu/` and `mobile/` are plain folders. Firefox's native tags are not written.
- **markdown** (`<view>.md`): GitHub-flavoured, for a README or an "awesome" list: title, count, a contents list,
  then a heading per tag (`##` to `######`; deeper tags become nested bullets) with its bookmarks as links.
- **web page** (`<view>.html`): one file to send, no network, and no JavaScript beyond the *expand all* / *collapse all* buttons (hidden when scripts don't run, so the page works the same without them). Contents, collapsible sections, your
  current theme. Next to each tag are three numbers: sub-tags · direct bookmarks · bookmarks in total (distinct,
  tags not counted). A tag holding nothing but one sub-tag, and so on down, is one heading (`news/tech/linux`). The
  data is embedded (with the real, uncollapsed tags) as `<script type="application/json" id="romeli-export">`.

Only `http(s)` and `ftp` bookmarks are linked on the pages (so no `javascript:` links); the session marker tags
(`_group_…`, `_container_…`) are folded into their session in markdown and the page, and kept in the bookmarks file.

### Theme

Settings → *theme*. The palette (13 colors, Dracula by default) drives about 50 semantic roles (selection, tags,
cursor lines, mode pills, marks, badges…). Point any role at another palette color (`purple`) or at a fixed CSS
color (`#ff0000`, `rgb(…)`). Presets (Dracula, Alucard, Gruvbox, Nord) swap the palette but keep your role
overrides; native controls (scrollbars, dropdowns) go light or dark to match the background. Font family, font size and row height are also there, and the whole theme can be
copied out and pasted back in as JSON. The theme syncs (`storage.sync` key `theme`, differences only) and applies
live to every open romeli window.

## Development

```sh
npm install
npm run build        # → dist/firefox and dist/chrome (build:firefox / build:chrome for one)
npm start            # web-ext run (temporary install in a fresh Firefox profile)
npm run start:chrome # the same in Chrome for Testing (fresh temporary profile; run build:chrome first)
npm test             # vitest: tag semantics on Firefox- and Chrome-shaped trees, ordering, ops + undo, fuzzy/completion
npm run check        # svelte-check (TypeScript)
npm run package:chrome  # Chrome zip into artifacts/ (Load unpacked / Web Store)
npm run release      # verify, sign on AMO, GitHub Release, updates.json; asks before publishing
npm run verify       # everything below, for both browsers
```

**Chrome**: load `dist/chrome` via `chrome://extensions` → Developer mode → *Load unpacked*. Requires Chrome 134+.
Signed in to Chrome without full sync, romeli manages the bookmarks stored in your Google account (the
`syncing` set) rather than the local-only ones. Managed (enterprise) bookmarks are ignored.

**Chrome Web Store checklist**: `npm run package:chrome` and upload the zip; listing text and screenshots; privacy
tab: no data collected, permission justifications for `bookmarks` (the extension's purpose), `storage` (settings,
tag order), `activeTab` (read the current page's URL/title when you bookmark it), `tabs` (read every tab's URL/title when you save a window as a session), `tabGroups` (read and recreate tab groups), `favicon` (show site icons),
`clipboardWrite` (copy URL/title/path).

Source layout: `src/core` holds all semantics (pure, browser-agnostic, tested against an in-memory bookmarks mock
in `tests/mock.ts` that imitates both browsers' trees), `src/platform` holds everything that differs between
Firefox and Chrome (root folders, favicons, shortcuts, manifests), `src/adapter` wraps the WebExtension APIs,
`src/ui` is Svelte (browser, create popup, options), `src/background` handles commands and windows.

**UI harness**: `npm run harness` serves the real UI at `http://localhost:5199/harness/{browser,create,options}.html`
with a mocked `browser` API and a seeded tree (`npm run harness:chrome`: Chrome-shaped, on port 5198).
`npm run e2e [outdir]` drives both in headless Firefox / Chrome for Testing via puppeteer (`harness/drive*.mjs`),
starting the harness servers if needed. `npm run e2e:chrome-real` loads `dist/chrome` into Chrome for Testing and
drives the real extension on real bookmarks (`harness/real-chrome.mjs`); install the browser once with
`npx @puppeteer/browsers install chrome@stable --path ~/.cache/puppeteer`.

## Notes

* Folder names containing `,` or `/` are ambiguous in tag lists. On launch romeli offers to rename them
  (`,` → `;`, `/` → `|`, undoable with `u`); answering no is remembered (synced), and the settings page has
  a *normalize* button and the "ask on launch" toggle. Bookmark titles are never touched — only folder names
  are parsed as tags.
* A folder can hold the same URL twice; romeli shows it once (a tag holds an item once). The same launch prompt
  offers to merge such duplicates, keeping the oldest copy (undoable with `u`); the settings page has a *merge* button.
* The browsers also allow two folders with the same name side by side (importing a bookmarks file into a profile
  that already has those folders does it). romeli shows them as one tag holding both folders' contents, so nothing
  locks up; the same launch prompt offers to merge them into the first folder (subfolders merge in turn, undoable
  with `u`), and the settings page has a *merge* button. Declining only changes how it is stored, not what you see.
* Favicons: Firefox doesn't expose its icon cache, so romeli captures them from your tabs (when you bookmark or
  visit a bookmarked page). Chrome serves its cached icons directly. Nothing is fetched from the network.
* On Linux/Windows `Ctrl+W` is reserved by Firefox and closes the window; use `Ctrl+Backspace` in the tag field there.
* A top-level folder literally named `toolbar`/`menu`/`mobile` in Other Bookmarks is shown as `toolbar~/` etc.
  (On Chrome only `toolbar` and `mobile` are reserved.)

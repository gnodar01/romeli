# romeli Changelog

All notable changes to romeli. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
versions follow [Semantic Versioning](https://semver.org/).

## [0.9.1] - 2027-01-02

### Added

- Save to an existing session (#22). The *session* field of the save-window form completes from the sessions that
  already exist (nested ones like `work/foo` too, fuzzy-matched; `Tab` accepts, `↑`/`↓` cycle). The first suggestion is
  always the prefilled date-time name, so it can be brought back after completing another name and clearing the field.
  Saving into an existing session works as before: tabs already in it are left alone, and the extra tags go to every tab.
- `C-u` clears the whole field in every single-line text field (#23): the bookmark form (name, url, tags), the
  save-window form, the *new group* field of the Open-in menu (`O`) and the settings page. It is the new remappable
  action `clearLine` (shown with *complete* and *deleteBack* under text input), and the browser's own undo brings the
  text back. The JSON boxes in settings keep the native `C-u`.

### Changed

- The export format list (`E`) has no text box any more (#24). It is three rows moved with the dialog keys (`j` / `k`,
  `gg` / `G`, half and full pages), `Enter` downloads, `Shift+Enter` copies, `Esc` or `q` cancels.
- Key names in hints and messages follow your keymap instead of the defaults, using each action's first binding: the
  Open-in menu, export list, views dialog and view editor footers, the find prompt, the bookmark and save-window forms,
  and messages such as "(u undoes)", "p to paste" and "a to create". `S-↵` is now the only spelling of Shift+Enter
  (the Open-in menu used `⇧↵`).

### Fixed

- The text cursor in the Open-in menu's *new group* field was hard to see (pink on the cursor row's purple). The field
  is now an inset box in the normal colors while you type.

## [0.9.0] - 2026-12-31

### Added

- Export views (#6). `E` in a view tab or in the views dialog (`T`, on the cursor's view or the selected ones) opens a
  format picker; `Enter` downloads a file, `Shift+Enter` copies it. Settings → *export a view* does the same.
  - **importable bookmarks** (`<view>.bookmarks.html`): the Netscape format Firefox and Chrome both import
    (*Import from HTML*). Tags are folders at their real paths with no wrapper folder, an item with several tags appears
    in each, and `toolbar/` is marked as the bookmarks toolbar.
  - **markdown** (`<view>.md`): GitHub-flavoured, a contents list and a heading per tag down to `######`, deeper tags as
    nested bullets, each bookmark as a link with its host.
  - **web page** (`<view>.html`): one self-contained file to send to someone. No network, and no JavaScript except a tiny
    script that shows *expand all* / *collapse all* buttons (they stay hidden if scripts don't run): a contents
    list, collapsible sections and your current theme. Each tag shows sub-tags · direct bookmarks · total bookmarks, and
    a chain of tags with nothing but one sub-tag each is a single heading (`news/tech/linux`). The romeli data is embedded as JSON for a future viewer.
  - Ordering follows the view tab's sort (the settings' sort from the dialog and the options page). Session
    `_group_` / `_container_` marker tags are folded away in markdown and the web page.
  - New action `exportView`, bound to `E` by default.

### Fixed

- Two folders with the same name side by side (the browsers allow it, and importing a bookmarks file into a profile that
  already has those folders makes it) no longer freeze romeli. They show as one tag holding both folders' contents, and
  the launch tidy-up prompt (and Settings) offers to merge them into one folder, subfolders included (`u` undoes it).
  Renaming, moving and deleting such a tag act on every folder.

## [0.8.0] - 2026-12-31

### Added

- Reorder tabs (#20): `{` / `}` move the current tab left / right (`tabMoveLeft` / `tabMoveRight`).

### Fixed

- View trap (#19): closing the last normal tab no longer leaves only view tabs (which had no way back to the full tree).
  A fresh normal tab replaces it, and a restored session with only views gets one too.

## [0.7.0] - 2026-12-31

### Added

- Save a window as a session (#11). A new global shortcut, `Ctrl+Shift+W` (macOS) / `Alt+Shift+W`, bookmarks the tabs of
  the current window under `sessions/<name>`, the name prefilled with the date and time (`2026-12-30-1530`). A second
  field adds extra tags to every tab. Highlighted tabs only, if several are. Tabs that are already bookmarked keep their
  tags and gain the session tag; unsaveable pages (`about:`, `chrome:`, extension pages) are skipped and counted.
  `Alt+C` / `⌥C` in the form toggles closing the saved tabs afterwards (asks y/N first).
- `gs` (`goSessions`) goes to `sessions/`.
- Tab groups (both browsers) and containers (Firefox) are saved as reserved sub-tags of the session
  (`sessions/foo/_group_<name>`, `sessions/foo/_container_<name>`), drawn in a new theme role, `tag-marker`.
- Anything inside the top-level `sessions/` folder behaves as a session, whatever its name (`sessions/` itself doesn't).
  Opening one with `O`, `Shift+Enter`, or on a selection inside it reopens it in a fresh window in the saved tab order,
  with groups recreated and container tabs back in their container. The `O` menu starts on "new window"; picking
  anything else opens the plain way. Opening a session tag with `O` includes its sub-tags.

### Changed

- Chrome now requires the `tabs` permission (to read all tabs of a window). Chrome testers have to reload the new zip and
  accept the new "read your browsing history" prompt. Firefox already had it.

## [0.6.0] - 2026-12-30

### Added

- Sessions persist (#15). `q` closes romeli but keeps its tabs, view tabs, locations, cursors, back/forward history and
  filters for the next open; `Q` (`quitClear`) quits and forgets them. The session lives in `storage.session`, so it
  survives closing romeli but not a browser restart, and a restored session is used once (closing the window with the
  mouse or ⌘W forgets it). Yank/cut and undo history aren't kept.
- When romeli opens on a bookmarked page and a session is restored, the page's location opens in one extra tab that
  is never saved, so toggling on and off doesn't pile up tabs.
- Setting "after opening a page" (options → Closing romeli): keys that open a page and close romeli (Enter,
  `Shift+Enter`) either keep the session (default) or quit and forget it.
- Section jumping in the `O` menu (#16): `J` goes to the first row of the next section and `K` to the last row of the
  previous one, both wrapping. They're also what the half-page up/down keys (`Ctrl+U`/`Ctrl+D` by default) do there.
- Choose the window in the `O` menu (#10): with several windows open, a "window" section lists them by title and
  the page opens in the one you pick (tab groups shown are that window's). Long titles stay on one line, wrapping
  only under the cursor. Chrome can't read other windows' titles without the `tabs` permission, so there they're
  listed as "window N".

## [0.5.0] - 2026-12-18

### Added

- `O` is now "open in…", one menu with up to three sections: where (current tab, new tab or new window for one item;
  current window or new window for several), tab group (an existing one in the window, or a new one named in the row)
  and, in Firefox, container. `j`/`k` move, `Space` chooses, `Enter` opens, `Shift+Enter` opens, focuses the page and
  closes romeli. The defaults (new tab, no group, no container) make `O` `Enter` a plain new tab. A group or container
  always means a tab of its own, and a group belongs to one window, so the menu adjusts the other choices instead of
  failing. Containers are Firefox only, and existing ones only.

### Changed

- `O` used to open a plain new tab and keep focus on romeli. That's now the `openNew` action, unbound by default
  (`Shift+Enter`, `openNewClose`, is unchanged). If you had rebound `openNew` yourself, your binding still works.
- New permissions: `tabGroups` (Chrome and Firefox: list and name groups; Firefox doesn't show it in its prompt), plus
  `contextualIdentities` and `cookies` in Firefox (list containers, open tabs in one). Firefox asks to approve them on
  update, and Chrome testers have to reload the new zip. Note that Firefox turns its containers feature on when an
  extension with `contextualIdentities` is installed.

## [0.4.2] - 2026-12-12

### Changed

- Opening has focus variants. `l` opens an item in the current tab and focuses the page; `o` opens it but keeps focus
  on romeli; `Enter` opens it, focuses the page and closes romeli. `O` opens new tabs and keeps focus on romeli;
  `Shift+Enter` opens them, focuses the first and closes romeli. They're the actions `enter`, `open`, `openClose`,
  `openNew` and `openNewClose`. `Enter` and `Shift+Enter` used to be bound to `open` and `openNew`, so a custom keymap
  that rebound those keeps working but `Enter` is now its own action.

### Fixed

- Opening a link when romeli is the only window left (no normal browser window) now opens a new window. Before, the tab
  was created inside romeli's own popup.

## [0.4.1] - 2026-11-04

### Added

- `C-w` in the search boxes (`z`, `s`, `S`, and the view editor's *Add to …*) deletes back like it does in the bookmark
  form's tags field. In `z` it strips the item's title first (even one containing `/`), then one tag at a time; in `S`
  and the view editor a half-typed name goes first, then one tag at a time. In `s` it deletes back to the previous `/`.
- Completing (`Tab`) and deleting back (`C-w`) are remappable in Settings → *browser keys*, as *complete* and
  *deleteBack* under a new "text input" section. Each has one binding shared by every search box and the tags field,
  and both are listed in the `?` key reference.

### Changed

- `Tab` in the search boxes completes the query to the highlighted row, which stays highlighted, the way it completes
  a tag in the bookmark form. It no longer moves to the next row; use `↓` or `C-n` (`↑` or `C-p` to go back).
  `Shift+Tab` no longer does anything there.

## [0.4.0] - 2026-11-01

### Added

- **Views.** A view is a saved boolean filter over your tags. Views can be opened as a read-only romeli tab.
  Views are composed of tags and **vars**, which are named, reusable tag expressions. They are the only means of grouping
  boolean expressions, as grouping by parenthesis is not supported.
  Expressions use the following operators, listed in precedence order: `!` (not), `&` (and), `^` (xor), `+` (or).
  Expressions are evaluated left to right, and tags include their subtags.
  - A view shows only its filtered matches, with empty folders pruned. Note an expression like (`!tech/`) would match the
    whole tree, minus the `tech/` tag.
  - `T` lists existing views. Find, filter, select works as in the main browser. `Enter` / `o` opens the selected ones as tabs.
    View tabs are read-only. Yanking works and `g.` jumps to an item's primary tag in a normal tab.
  - `K` opens the view editor. It contains two tabs, one for editing the viewset (set of views) and one for the varset (set of vars).
    `[` and `]` navigates between them.
  - The varset contains all vars on the lefthand side, and the highlighted var's expression (tagsexpr) on the right side.
    `h` and `l` navigates between them. `a` adds new tags to the expression. `r` renames the highlighted one to a new tag.
    `d` removes it. `x`/`p` cuts and pastes below the cursor location (note that order matters in expressions). `!` will toggle the not operator.
    `~` will cycle between the `&`, `^`, `+` operators.
  - The viewset contains all views on the lefthand side, and the highlighted view's expression (varsexpr) on the right side.
    It operates the same as the varset editor with one addition. Your are able to add `{<varname>}` in addition to tags.
    `<varname>` must match the name of a var in the varset.
  - Renaming or moving a tag updates the views that reference it. References to tags that no longer exist are kept, match nothing, and show as *missing*.
  - Views are stored per device in `storage.local` (browser's local storage). Settings -> *views* shows them as text for backup and sharing.
    The text uses a custom DSL, that is easy to understand. Add a few vars and views and look at the setting text to understand its format.
  - The new keys: `T`, `K`, `g.`, and in the editor `!` and `~` are all remappable. There are new theme roles for the editor's operators, negation,
    and `{var}` references.

### Changed

- `~` no longer opens the key reference pane (it cycles operators in the view editor). Use `?` or `F1`.
- Long box titles end in `…` instead of wrapping over the content, and prompt and picker inputs grow to wrap a long
  query so the whole tag path stays visible.
- Picker labels use the row's full width, and the selected row wraps to show its whole label.
- Settings: focused key and theme rows show their JSON name (action, role, `font`…) in the comment color, instead
  of role rows always showing their `--role` name. Parenthesized notes in labels use the comment color too.

### Fixed

- Closing a tab with `C-c` could freeze romeli.

## [0.3.1] - 2026-10-27

### Fixed

- When pressing `o` to open an item, Firefox fell back to using first created window instead of the last focused one
  due to extension-API limitations (Chrome support is more robust). This has been fixed by adding a listener, and having
  romeli keep track of focused windows itself via `storage.session` state. Now pressing `o` will always place the item
  in the active tab of the last-focused, unminimized, *normal* window, or the last-focused, *normal* window if all are
  minimized.

## [0.3.0] - 2026-10-26

### Added

- **Merge duplicates.** A folder can hold the same URL more than once. The launch "tidy up" prompt (alongside
  folder-name normalization) now offers to merge such duplicates, keeping the oldest copy, and `u` undoes it. The
  settings page has a *merge* button too.
- MIT license added.
- **Firefox auto-update.** The Firefox manifest now has an `update_url` pointing at `updates.json` in this repo, so
  installed copies update themselves. `npm run release:firefox` publishes the signed `.xpi` (and the Chrome zip, if
  built) as a GitHub Release and adds the entry to `updates.json`. Testers on 0.2.0 or older need to install this
  version by hand once.

### Fixed

- Two bookmarks with the same URL in the same folder crashed the browser view. They now show as one entry, and
  deleting that entry removes both copies.

## [0.2.0] - 2026-10-25

### Added

- **Chrome support.** One codebase for both browsers, with browser-specific API differences accounted for.
  The core is now browser-agnostic, and everything browser-specific lives behind a `Platform` interface.
  - Chrome's roots are found by `folderType`, preferring the signed-in account's (`syncing`) bookmarks.
  - Chrome uses `activeTab` instead of `tabs`, so there's no install warning, and gets favicons from `_favicon`.
  - Settings in Chrome can't change its own global keyboard shortcuts, so the options page shows them
    read-only with a link to `chrome://extensions/shortcuts`.
  - There is no `menu/` tag on Chrome.
- **Reveal the current page.** The open-browser shortcut and toolbar button jump to the current page's primary tag
  when it's bookmarked, including when the romeli window is already open.
- **`g[` / `g]`** go to an item's previous / next tag, wrapping around.
- **Keymap JSON import/export** (Settings → *browser keys*), separate from the theme. Actions left out keep their
  defaults. ⌥ keys are written by physical key (`<A-k>`, not `˚`), and applying warns about keys unlikely to work on
  the current OS (⌘ keys off macOS, and the Ctrl keys Firefox and Chrome keep for themselves on Windows/Linux).

### Changed

- **Fewer `storage.sync` writes.** Each bookmark op saves tag-order overrides once at the end (`Store.batched`), even
  when it touches many items or fails part way, and only chunks that actually changed are written. This keeps
  bulk operations under Chrome's limit of 120 sync writes per minute.

### Fixed

- A long tag path in the header pushed the tab list out of place. The path is now truncated with an ellipsis.

## [0.1.0] - 2026-10-24

First release, Firefox only.

### Added

- Native Firefox bookmarks managed as [geekmarks](https://geekmarks.dmitryfrank.com/)-style hierarchical tags.
- A keyboard-only, yazi-like Miller-column browser: navigation, history, tabs, visual selection, yank/cut/paste of
  items and tag subtrees, create/rename/edit, delete one copy (`d`) or every copy (`D`), find, fuzzy filter, fuzzy
  jump (`z`), search, sorting, recursive view, copy URL/name/path, and undo/redo for every op. Every key remappable.
- A create/edit popup with tag-list completion
- Global shortcuts to open romeli and to bookmark the current page.
- Tag order per item (oldest copy is primary), with reorders stored in `storage.sync` so they sync.
- Favicons captured from open tabs; nothing is fetched.
- **Customizable theme.** 13 palette colors (Dracula by default) drive about 50 semantic roles. Each role can point
  at another palette slot or a fixed CSS color. Presets (Dracula, Alucard, Gruvbox, Nord), font family, font size
  and row height, JSON copy/paste, and live sync across every open window. Native scrollbars and dropdowns go light
  or dark to match the background.
- **Folder-name normalization.** Folder names containing `,` or `/` (which separate tags) can be renamed on launch
  (`,`→`;`, `/`→`|`) in one undoable step, or from settings. Renames reject both characters.
- Find (`/`) highlights every match and shows `[n/m]` in the status bar; `n`/`N` step through them.
- A grouped, scrollable key-reference pane on `?`, `~` or `F1`.
- `s` searches bookmarks and `S` searches tags; Shift+Enter opens the result in a new browser tab or romeli tab.
- Bookmark form: Enter cycles name → url → tags (Shift+Enter goes back), and ⌘↵ / Ctrl+↵ saves.
- Settings: record global shortcuts by pressing them, separate macOS defaults (`MacCtrl+Shift+M` /
  `MacCtrl+Shift+B`), and errors that stay until dismissed.
- Scripts to bump the version, build, and sign an unlisted `.xpi` through AMO.

[Unreleased]: https://github.com/gnodar01/romeli/compare/v0.9.1...HEAD
[0.9.1]: https://github.com/gnodar01/romeli/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/gnodar01/romeli/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/gnodar01/romeli/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/gnodar01/romeli/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/gnodar01/romeli/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/gnodar01/romeli/compare/v0.4.2...v0.5.0
[0.4.2]: https://github.com/gnodar01/romeli/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/gnodar01/romeli/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/gnodar01/romeli/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/gnodar01/romeli/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/gnodar01/romeli/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/gnodar01/romeli/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/gnodar01/romeli/commits/v0.1.0

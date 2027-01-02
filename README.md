# romeli

<picture>
    <img alt="romeli" src="public/icons/romeli.svg" height="256px">
</picture>

Romeli is a keyboard-driven Firefox and Chrome extension that manages your **native browser bookmarks**.

## Overview

Romeli is essentially an alternative frontend interface for the bookmark manager that is native to Firefox or Chrome.
It has no server and uses no external API.
Since everything done in romeli is reflected in the browser's native bookmark manager, cross-device syncing is done through Firefox and Chrome's native sync mechanisms.
Romeli is not however simply the native bookmark manager with a few extra keybindings for navigation. It introduces a number of additional features:
* [hierarchical tag system](#hierarchical-tags) - a more robust tag system than commonly available
* 100% [keyboard-driven](#keyboard-driven) [interface](#interface) - fully customizable, allowing operations much quicker than with the mouse, including [bulk operations](#modal)
* [multiple customizable color themes](#color-themes) - with several popular defaults (e.g. Dracula, Alucard, Gruvbox, Nord)
* [**romeli tabs**](#romeli-tabs) - tabs within romeli itself (not browser tabs), where each represents a different location in the bookmark tree
* [**romeli views**](#romeli-views) - filtered views, which are subsets of the full bookmark tree created via custom expressions using `AND`, `OR`, `XOR`, `NOT` operators
* [multiple export formats for views](#view-exports) - export a **romeli view** in a variety of formats such as plain bookmarks importable into other browsers, a rich html matching the custom color scheme, GitHub-flavored markdown file
* [robust search and filter](#search) - search and filter by item name, tag name, and jump to location
* [**session** management](#session-management) - save and restore all browser tabs, including their assigned groups and tab containers

It's worth taking some time understanding each of the features above in more detail.
Although romeli is "just" a frontend for the browser's existing bookmark manager,
it is able to utilize existing browser functionality to introduce entirely new features for viewing, browsing, and managing bookmarks.

## Hierarchical Tags

There are typically two levels of organization that bookmark managers provide.
The first is simply the location of the bookmark item in the folder tree.
For example `"media/tech/news"` contains bookmarks for media (things to watch, read or listen to),
that are specifically related to technology, and that describe new developments.
The second is the ability to associate an arbitrary number of tags to a bookmark item.
For example tagging an item with *programming*, *tutorial*, *python*.

One of the standout features of Romeli is a somewhat unique take on tags.
While Chrome does not have a feature to place tags on bookmarks, Firefox does allow simple tags.
However Firefox does not provide an API giving browser extensions access for viewing, creating, or editing tags.
Further Firefox tags are a bit too simple, and you cannot search for combinations of tags via logical expressions.
For this reason romeli uses its own tag system.
Romeli could, in theory, be very aggressive in the permissions it requests
(e.g. use the `"unlimitedStorage"` permission with `storage.local`),
and with it maintain a large list of custom tags, along with a map of them to their associated bookmarks.
Instead however, it forgoes simple tags altogether, and implements hierarchical tags,
by taking advantage of the simple fact that the native bookmark manager can have multiple copies of the same bookmark.

The inspiration for hierarchical tags is heavily inspired by [geekmarks](https://dmitryfrank.com/projects/geekmarks/article).
That link explains the rationale well.
The short version is that if you have the same url bookmarked in multiple different spots in the bookmark tree,
each path in the tree to the bookmark acts a tag for it,
and further each sub-folder along a given path forms a hierarchy for that tag.

For example a you may want to create a bookmark for a tutorial on python programming.
Rather than tagging an item with *programming*, *tutorials* and *python*,
you simply place that in the *programming/python/* sub-folder, and the *tutorials/* sub-folder.
At a tag level, this makes sense.
Having a tag of *python* typically implies *programming*.
Having a tag of *programming* does not imply *python*.
If you have a bookmark item about the actual animal, you may then place that under *snakes/python/*.

While the browser's native bookmark manager does allow for duplicate items,
it does provide a good way to view different paths to the same item.
Romeli does, and allows you to jump between them.

<picture>
    <img alt="multiple tags" src="public/images/multi_tags.png">
</picture>

The picture above, on the right hand side has a list of tags.
Each of them is both a location in the bookmark tree, and a hierarchical tag.
Jumping between them (`g]` and `g[` by default) will place the view in the respective location in the bookmark tree.

The first tag has a star next to it denoting it as the **primary tag**.
There is not much that's special about this.
It is only the default location when you search for an item by name.

## Interface

Romeli uses a [Miller-column](https://en.wikipedia.org/wiki/Miller_columns) layout.
Both the interface and default keybindings are heavily inspired by the terminal user interface (TUI) for file navigation called [yazi](https://yazi-rs.github.io/).
Yazi itself utilizes vim-like keybindings.
You do not have to be a terminal user, or have any familiarity with yazi or vim, to use romeli.
They are just inspirations for the default keybindings and for UI/UX.

The below screenshots showcase a subset of features of the romeli interface.

<picture>
    <img alt="main view" src="public/images/interfaces1.png">
</picture>

In the screenshot above, the typical three column layout can be seen.
The middle column is the current location in the bookmark tree hierarchy.
The highlighted item is the current selection.
The term *cursor* is used to denote both the level of the hierarchy and the selected item.
The left hand side of the top row is the location of the *cursor*.
The right hand side of the top row are the currently opened tabs (explained in detail below).
The left column is the parent level and its items.
The right column is information on the currently selected item including its name, URL, tags, and info such as date added.
At the bottom, a small dialog can be seen with multiple sorting options.
This dialog only appears when `,` is pressed (by default), but before the subsequent operation is pressed (e.g. `a` for "alphabetically" or `m` for "date modified").
This is explained more in key sequences below.
The very bottom row has `"NOR"` for **normal** mode (explained below), followed by the url of the current item.
On the right hand side of the bottom row, is `"/lobst"` which is a search term that has been used for items matching that phrase (at the current level),
followed by `[2/7]` which means the second item of the seven found by the search is selected.
To the right of that is an `"R"`, which is short for the toggleable **recursive view**.
This can be seen in the middle column, where all bookmark items at the current level and below in sub-folders can be seen.
When **recursive view** is off, you have to actually enter the folders down to where the item is to see it.
The next item is `"alpha"` which means the current sort option is **alphabetical**.
Finally `"10/23"` means the tenth item, of a total of twenty three displayed items, is selected.

### Search

<picture>
    <img alt="search view" src="public/images/interfaces2.png">
</picture>

In the screenshot above, a search interface is shown.
There are three global searches that can be performed.
No matter the location of the *cursor* these search interfaces let you jump to any item matching the search phrase anywhere in the full bookmark tree.
Searching by bookmark lets you fuzzy match against the titles of bookmarked items.
Searching by tags lets you fuzzy match against hierarchical tags (folder paths).
Searching by **jump**, as in the screenshot, lets you fuzzy match against either.
Pressing the `<Enter>` key will jump the *cursor* to the location of the matched item.

### Help

<picture>
    <img alt="keys help" src="public/images/interfaces4.png">
</picture>

In the screenshot above, the "keys" dialog is shown.
By pressing `?` (by default) in the **main view**, the list of assigned keybindings can be seen.

### Open In...

<picture>
    <img alt="advanced open dialog" src="public/images/adv_open.png">
</picture>

In the screenshot above, the *open in...* dialog is shown.
Normally selected bookmark items can be opened directly in the current tab.
However by pressing `O` (by default), a more advance *open in...* dialog is shown.
From there multiple options can be configured to open the selected items.
In the screenshot the *new tab* option is selected.
Rather than overwriting any active tabs, it will open a new tab for each of the selected items.
There are two tabs open, other than romeli itself.
The name of window selected to open the new tabs in is "WebGPU Samples".
A new group is selected, given the name "graphics research".
This will create a new tab group (a feature native to Firefox and Chrome to group related tabs), and associate new tabs with it.
An existing tab container named "Work" is selected.
This will open the tab group in the "Work" tab container (a feature native to Firefox only to isolate tab history, cookies, etc).

### Create Bookmarks

<picture>
    <img alt="create bookmark dialog" src="public/images/create_bookmark.png">
</picture>

In the screenshot above, the *new bookmark* dialog is shown.
When navigating in the browser the *Bookmark current page* global shortcut can be triggered (whether romeli is open or closed).
This will open up the dialog shown above to create a new bookmark.
The default name is the name of the website, but can be edited.
The default url is the current url, but can be edited.
The *tags* section allow you to place multiple hierarchical tags (locations in the bookmark tree).
Fuzzy finding tags, and tab-completion can be utilized to quickly enter as many tags as desired.
Tags are comma separated.
If the bookmark already exists, the currently assigned tags will be prefilled, and can be removed or added to.

### Edit Bookmarks

<picture>
    <img alt="edit bookmark" src="public/images/interfaces3.png">
</picture>

In the screenshot above, the edit dialog for a bookmark item is shown.
By default this is accessed with `e` on an item.
This is where the name, url, or tags for a bookmarked item can be edited.

### Keyboard Driven

Everything in romeli is done via keyboard.
There are no mouse operations (with the exception of the extension settings page).
Actions can be mapped to single key presses, or key sequences (pressing one key followed by another).
Actions may have multiple keybindings mapped to them.
All actions can have custom keybindings, configurable in the settings page.

<picture>
    <img alt="settings keybindings" src="public/images/keybindings.png">
</picture>

For example *Open in current tab* simply requires pressing `o` on a bookmark item.

*Go to top-level tags* has `gh` next to it.
When pressing `g`, a small dialog appears with a variety of subsequent key presses.

<picture>
    <img alt="go-to dialog" src="public/images/g_dialog.png">
</picture>

Pressing `h` will jump to the top-level tags (root of the bookmark tree).
However pressing `]` will jump to a bookmark's next tag.

The *Go to parent tag* has keybindings of `h <Left> <BS>`.
The spaces between mean these are three different bindings for the same operation.
You can simply press the `h` key, or the left arrow key, or the backspace key.
They all do the same thing.

Keybindings is stored in a JSON format, and can be imported/exported in the settings.

<picture>
    <img alt="keybindings json" src="public/images/keybindings_json.png">
</picture>

### Modal

Romeli is modal.
This means that it has multiple modes (like vim, if you are familiar).
The default mode is **normal**.
Most operations occur in **normal** mode - navigation, search, filter, jump, etc.

There is a **visual** mode, `v` by default, for selecting multiple items.
In this mode when you navigate up and down, items along the way are highlighted.
When the escape key is pressed it leaves **visual** mode for **normal** or **select** mode.

The **select** mode is just **normal** mode but when there are more than one items that have been selected
via **visual** mode or by pressing the select key (`<space>` by default) on an item.

There are operations in romeli that will let you perform actions on the currently selected item (**normal** mode)
or on all selected items (**select** mode), in bulk.
These includes yank (i.e. copy), cut, and paste, allowing quick and easy moving and deleting of items.

Operations can be undone/redone, so long as you don't quit romeli.

## Color Themes

All colors used throughout romeli can be customized in the settings.
The font family, size, and row height are customizable as well.
More than one font family can be provided, and the first one found for the given browser will be used.

There are a few popular preset color palettes.

The default color theme is based on the [dracula theme](https://draculatheme.com/), and is a dark theme.
Alucard is a preset which the light variant of dracula.
[Gruvbox](https://gruvbox.org/) and [Nord](https://www.nordtheme.com/) are also provided as presets.

<picture>
    <img alt="theme switching" src="public/images/theme_switch.gif">
</picture>

You are not limited to the presets, and can devise your own color palette.
A handy visualization is provided in the settings which reflects and shows each of the palette color choices for visual feedback.

The *palette* defines the base set of colors to use throughout the UI.
Every visual element in romeli is given a *role*.
Examples of roles are *background*, *text*, *URLs*, *row separator*, etc.
There are many more roles than there are colors in the palette.
By default each role uses one of the palette colors.
You are not limited to this.
You can assign a role a different palette color, or assign it a completely custom color.

<picture>
    <img alt="palette" src="public/images/palette.png">
</picture>

<picture>
    <img alt="roles" src="public/images/roles.png">
</picture>

The theme definition is stored in a JSON format, and can be imported/exported in the settings.

<picture>
    <img alt="theme json" src="public/images/theme_json.png">
</picture>

## Romeli Tabs

When navigating bookmarks, you may want to keep your *cursor* (the currently highlighted item within the current location of the bookmark tree) on an item,
while also navigating to another part of the bookmark tree.
Romeli lets you create an arbitrary number of **romeli tabs**.
These are tabs within the romeli UI itself, and have nothing to do with tabs in your browser window.

The screenshots below show three **romeli tabs** open at different locations of the bookmark tree.

<picture>
    <img alt="romeli tabs 1" src="public/images/tab1.png">
</picture>

<picture>
    <img alt="romeli tabs 2" src="public/images/tab2.png">
</picture>

<picture>
    <img alt="romeli tabs 3" src="public/images/tab3.png">
</picture>

By default, tabs can be navigated by pressing `]` to go right, `[` to go left.
By default, tabs can be moved by pressing `}` to move a tab right, and `{` to move it left.

## Romeli Views

Romeli allows arbitrary **views** on the full bookmark tree.

Typically in tag systems you are able to retrieve all items with a given tag.
That's sort of the whole point of tags.

The screenshot below shows filtering for the *graphics* tag using Firefox's native bookmark manager.

<picture>
    <img alt="firefox native tags" src="public/images/native_tags.png">
</picture>

Firefox is quite limited in retrieving items by tags, even compared to other simple (non-hierarchical) tag systems.
In other tag systems you can typically filter by some *logical combination* of tags.

For instance you may want all tags matching the following logical expression:

```
"programming" AND ("graphics" OR "gaming") AND NOT "art"
```

What the expression above says is to retrieve all items tagged with both *programming* and *graphics*,
along with items tagged with both *programming* and *gaming*,
with any items tagged with *art* filtered out.

In romeli, this can be achieved using the **view** editor, which is entered by pressing `k` (by default) in the **main view**.
The **view** editor has two tabs, the **varset** (set of **variables**), and the **viewset** (set of **views**).
The difference between **variables** and **view** is explained briefly.
Each tab in the **view editor** has two columns.
The left column is the list of **variables** or **views**.
The right column is the list of tags and the logical operators being performed on them, for the currently selected **variable** or **view** on the left.

<picture>
    <img alt="varset view" src="public/images/varset.png">
</picture>

When entering the **varset** tab, the left hand column is focused.
The left hand column are the **vars** (**variables**).
By default `a` can be used to create a new **variable**.
The **variable** is given a name, which moves focus to the right hand side column, which is the **tagsexpr** (tags expression), for that **variable**.

The navigation keys for left and right can be used to move between the left and right columns.
The navigation keys for up and down can be used to select one of the **vars** when the left column is focused,
and tags of the **tagsexpr** (for the selected **variable**) when the right column is focused.

The tags expression consists simply of a list of hierarchical tabs.
Pressing the key for *add* will add new ones by bringing up a fuzzy search menu.
To the immediate left of each tag is an optional `!` symbol, which by default is toggled on and off by pressing `!` (`<Shift>-1`).
To the far left of the second and subsequently added tags is one of three symbols: `+`, `&`, `^`, which can be cycled through by pressing `~`, by default.

Each symbol stands for a logical operator:


| Symbol | Logical Operator |
|---|---|
| `!` | "NOT" |
| `+` | "OR" |
| `&` | "AND" |
| `^` | "XOR" |

Where "XOR" means "exclusive or".

In the screenshot above, the **variable** *game_graphics_programming* is selected, and its **tags expression** is `programming/graphics + programming/gaming`.
That expression will cause romeli to match for bookmarks appearing in either or both of `programming/graphics` and `programming/gaming` (i.e. the union of them).
If instead the `&` operator was used, only items appearing in exactly both of `programming/graphics` and `programming/gaming` would be returned (i.e. the intersection).
If instead the `^` operator was used, items appearing exclusively in only `programming/graphics` or `programming/gaming`, but not both, would be returned.

<picture>
    <img alt="viewset view" src="public/images/viewset.png">
</picture>

The screenshot above shows the **viewset** tab.
The **viewset** tab is nearly identical to the **varset** tab.
The left hand column is the **views** column, i.e. the list of views.
The right hand column is the **varsexpr** (vars expressions).

In the **views** column, the **view** *game_programming* is selected, and its associated **varsepxr** is shown on the right.
The **varsexpr** consists of the tag *media/art*.
Note the presence of the `!` symbol immediately to the left of it.
This will match all bookmark items in the entire tree that are **not** in *media/art*.
Below that is not a tag, but rather the name of the **variable** from the **varset** screenshot previously discussed, *game_graphics_programming*.
The **varsexpr** consists of tags, and **variables**. Variables are denoted with a special color and surrounded by curly braces: `{...}`.

So in summary the difference between **viewset** and **varset** is that **variables** are defined in the **varset** and used in the **viewset**.
Otherwise, the **viewset** and **varset** are fairly identical.
They use the same operators and keybindings.

There are two reasons for the existence of **variables**.
The first is that **variables** defined in the **varset** can be reused in any amount of **views**.
The second is that the use of **variables** acts as the grouping mechanism.

Using the example expression previously:

```
"programming" AND ("graphics" OR "gaming") AND NOT "art"
```

The parenthesis act as the grouping mechanism. Without parenthesis the expression becomes:

```
"programming" AND "graphics" OR "gaming" AND NOT "art"
```

That is an entirely different set of results, and depends on whether "AND" binds tighter or equivalently to "OR", and the evaluation order (e.g. left-to-right).

In romeli, there are no parenthesis, so to achieve the same result, the stuff that would normally be in `(...)` is instead put in a **variable**:

```
[vars]

game_graphics_programming :=
    programming/graphics/
  + programming/gaming/

[views]

game_programming :=
    !media/art/
  & {game_graphics_programming}
```

The above is the Domain Specific Language (DSL) that romeli uses to represent **varsets** and **viewsets**.
It's fairly straight forward and looks similar to how it appears in the UI.
All **variables** and their **tagsexpr** go under `[vars]`.
All **views** and their **varsexpr** go under `[views]`.

The above DSL is the same as this logical expression:

```
NOT "media/art" AND ("programming/graphics" OR "programming/gaming")
```

What this results in is any bookmark that appears in either *programming/graphics* or *programming/gaming* or both, so long as they are not also in *media/art*.

All **views** and **variables**, along with their expressions, made in the UI are available for import/export in the settings, in the DSL mentioned above.
They can also be edited in the settings, and the UI will reflect it (so long as the syntax is valid).

<picture>
    <img alt="views DSL" src="public/images/views_dsl.png">
</picture>

All **views** defined in the **view** editor are available in the main **view** to select.
By default pressing `T` will show the list of **views** defined.

<picture>
    <img alt="views selection dialog" src="public/images/views_tab_select.png">
</picture>

Selecting one and pressing `<Enter>` will evaluate the logical expression, and open a new **romeli tab** with only the subtree matching the expression.

<picture>
    <img alt="view display" src="public/images/views_tab_display.png">
</picture>

### View Exports

Views are exportable.
In either the view selection menu, or in a view tab, pressing `E` (by default) will show an export dialog.
The dialog shows different export formats to choose from.

<picture>
    <img alt="views export dialog" src="public/images/views_export_dialog.png">
</picture>

The *importable bookmarks* option is a very simple (unstyled) `.html` file.
The reason this is "importable" is because both Firefox and Chrome have an option to *Import Bookmarks from HTML...*.
Selecting this file will import the bookmarks, whether romeli is present or not.
Note that in Firefox, this is different than the *Restore* option, which expects a json, and replaces any bookmarks you already have.

The *markdown* option results in a `.md` file that uses GitHub-flavored markdown.
The reason for use GitHub-flavored markdown is it allows for a table of contents at the top.

The *web page* option results in a single `.html` file.
The single file consists of html, a romeli-formatted `json` embedded within which enumerates all bookmark folders, items, and color settings, and a small amount of javascript.
The javascript is only to toggle between a collapsed view and expanded view when the html is rendered.
The javascript is a progressive enhancement, so if using the html file with javascript disabled (e.g. in an email) the buttons will not render, but the contents will in expanded form.
Since the colors are included in the `json` embedded in the `.html` file, the rendered file will match your custom color scheme.
Simply drag and drop the `.html` file in a browser or other application capable of rendering simple html.

The screenshot below is the *game_programming* **view** from above, exported as a *web page*, with the default dracula theme set.

<picture>
    <img alt="web page export" src="public/images/web_page_export.png">
</picture>

Only **views** can be exported, however there is nothing stopping you from creating a **view** that includes all of your bookmarks.

### Session Management

On top of bookmarking the current site, romeli allows for bookmarking *all browser tabs* in the currently active browser window.
This is called a **session**.
By default the **session** name is a time stamp in `YYYY-MM-DD-HHmm` format, however it can be edited to be whatever so long as its unique.
Extra tags can be provided if desired.
Any items already bookmarked elsewhere will simply be given the extra **session** and optional extra tags.

<picture>
    <img alt="create session dialog" src="public/images/create_session.png">
</picture>

Sessions are special in romeli.
Firstly, they are placed in a top level *sessions/* folder at the top level of the bookmark tree.
Each **session** is *sessions/<session_name>*.
Secondly, not only are the browser tabs in the active window captured, but also their associated tab groups and, if using Firefox, tab containers.
Inside the created *session** folder are sub folders named: `_container_<container_name>` and `_group_<group_name>`.
Items in a window that are not associated with a tab container or group are just placed in the *session** folder.
Items associated with a group and/or container are placed within the respective `_group` and/or `_container` sub-folder.

<picture>
    <img alt="session view" src="public/images/sessions.png">
</picture>

Opening a *session** is also special.
When navigating to `sessions/<session_name>` in romeli, and selecting a **session** folder, `O` (by default) can be pressed to show the *open in...* dialog.
If the default selections are used, the **session** will be completely restored to its original state.
A new browser window will be created, each item in the **session** will be assigned a new browser tab, and that browser tab will be put under its respective group and/or container.
If other options are chosen, it will override the default function.
For instance all tabs in the **session** can be assigned to a new group or existing container.

<picture>
    <img alt="open session dialog" src="public/images/open_session.png">
</picture>

Sessions can be created and edited manually in romeli itself, rather than the assigned *save session* global hotkey.

## Extra

### How tags map onto bookmarks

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

When you save a new url with romeli, you assign it a list of tags, which map to the corresponding location in the native bookmarks.
Tagging as `linux/terminal/` and `menu/` will create a native bookmark in `Other Bookmarks/linux/terminal/` and a copy in `Bookmarks Menu/`.
The first item in the list is special, and is considered the primary tag, having a star indicator next to it.
The only real relevancy for that is when you search for an item its primary tag location is the one that shows up, with the others filtered out to avoid cluttering the search results.

Untagged items show up directly in *Other Bookmarks*, at the top level, i.e. (`/`).

### Detailed Usage

The following are the defaults, but note all actions are remappable in settings.

The following are Global shortcuts. They can be used whether romeli is open or not.

| Shortcut | |
|---|---|
| `Ctrl+Shift+M` (macOS) · `Alt+Shift+M` | Open romeli; if the current page is bookmarked, jump to its primary tag |
| `Ctrl+Shift+B` (macOS) · `Alt+Shift+B` | Bookmark the current page (opens edit mode if already bookmarked) |
| `Ctrl+Shift+W` (macOS) · `Alt+Shift+W` | Save this window's tabs as a session |

In Firefox, change them in romeli's settings page (press *record*, then the combination) or `about:addons → ⚙ → Manage Extension Shortcuts`.
Chrome doesn't let extensions change their own shortcuts: use `chrome://extensions/shortcuts` (linked from the settings page).

The rest of the keybindings are configurable within romeli settings, and used withing the romeli interface.

**Bookmark form** (create/edit): `Enter` / `Shift+Enter` cycle name → url → tags, `⌘Enter` (macOS) or
`Ctrl+Enter` saves, `Esc` cancels. In the tags field `Tab` accepts a completion, `↑/↓` or `C-n/C-p` cycle,
`,` starts the next tag, `C-w` deletes back one level, and `C-u` clears the field (`C-u` clears every text field;
`Tab`, `C-w` and `C-u` are remappable: *complete*, *deleteBack*, *clearLine*).
Unknown tags are offered as `+ create … [new]`.

#### Open in… (`O`)

`j`/`k` (or the arrows) move, `Space` chooses, `Enter` opens and keeps romeli in front,
`Shift+Enter` opens, focuses the page and closes romeli, `Esc` cancels.

1. **Open in** (choose one): for one item *current tab* / *new tab* (the default) / *new window*; for several (a selection,
   or a tag's items) *current window* (the default, as new tabs) / *new window*.
2. **Tab group** (zero or one): *no group* (the default), a group that already exists in that window, or *new group…*:
   `Space` on it types the name in the row (a tag's name is prefilled), `Enter` or `Esc` leaves the field keeping the text,
   `Space` edits again. `Space` on a chosen group clears it. An empty name opens without a group.
3. **Container** (Firefox only, zero or one): *no container* (the default) or one of your containers. Romeli never creates one.

Choices adjust each other when contradictory: a group or container needs a tab of its own (so *current tab* becomes
*new tab*), and a group belongs to one window (so *new window* drops an existing group and greys them out; a *new group…*
still works). Without a normal browser window left, the pages open in a new one.

#### Sessions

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
`_group_untitled`). Plain tabs sit directly in `sessions/foo`. They are ordinary tags, drawn in their own color.

Anything inside `sessions/` behaves as a session, whatever its name; `sessions/` itself doesn't, and neither does a
`sessions` folder anywhere else. Opening one (`O`, `Shift+Enter`, or `o`/`Enter` on a selection inside it) reopens
everything under it, sub-tags included, **in a fresh window**, in the order the tabs were saved, each group recreated
(tabs sharing a name share one new group) and each container tab back in its container (Firefox; a container that no
longer exists is skipped with a warning). In the `O` menu *new window* is preselected; choosing anything else (the
current window, a group, a container) opens the pages the plain way and ignores the markers. Opening a single item on
its own never uses them. Group colors and collapsed state aren't saved.

Chrome needs the `tabs` permission for this (to read the other tabs' addresses and titles), which adds a "read your
browsing history" line to its install prompt.

#### Browser keys (all remappable in settings)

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
| (in `z` `s` `S`) | `↑/↓` or `C-n/C-p` move, `Tab` completes the query to the highlighted row, `C-w` deletes back (in `z`, an item's title first, then one tag at a time), `C-u` clears (as in every text field) |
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

#### Views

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

#### Exporting a view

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

#### Theme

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
  locks up; the same launch prompt offers to merge them into the first folder (sub-folders merge in turn, undoable
  with `u`), and the settings page has a *merge* button. Declining only changes how it is stored, not what you see.
* Favicons: Firefox doesn't expose its icon cache, so romeli captures them from your tabs (when you bookmark or
  visit a bookmarked page). Chrome serves its cached icons directly. Nothing is fetched from the network.
* On Linux/Windows `Ctrl+W` is reserved by Firefox and closes the window; use `Ctrl+Backspace` in the tag field there.
* A top-level folder literally named `toolbar`/`menu`/`mobile` in Other Bookmarks is shown as `toolbar~/` etc.
  (On Chrome only `toolbar` and `mobile` are reserved.)

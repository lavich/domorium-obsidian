## Why

A change to a GEDCOM file can be made outside Source mode — in the record card, and soon by moving cards in the graph — but it can be taken back only by switching the tab to Source and pressing undo there. In Graph, Timeline and List modes and in the record card, Ctrl+Z does nothing, though the card tells the reader who removes a field «You can undo it». Moving cards like in Figma (`graph-manual-arrangement`) makes this worse: a move the reader regrets is one keystroke away from being taken back only if undo works where the move was made.

## What Changes

The user's decisions, in their words and by date:

- 2026-12-08, asked whether undo and redo are missing: «а еще нам не хватает функционала undo/redo, да?»
- 2026-12-08: «Отдельное изменение, до раскладки» — its own change, archived before `graph-manual-arrangement`; and buttons on the screen «Везде» — on every device, not only on a phone.

The proposed scope:

- **Undo** and **Redo** take back and replay the changes of the tab's file in every mode of a GEDCOM tab and from its record card, through the one history the tab already keeps for its text: a change made in the card, typed in Source or, later, made by moving a card, is undone the same way wherever the reader is.
- **Keys.** Mod+Z undoes and Mod+Shift+Z redoes, and Ctrl+Y redoes on Windows and Linux, in Graph, Timeline and List modes and in the record card, except while the focus is in a text field holding something typed and not yet written, where the keys keep their usual meaning for the field. In Source mode the editor handles them as it does now.
- **Buttons.** Two header actions, **Undo** and **Redo**, stand at the left of the mode control in the header of every GEDCOM tab, on desktop and on a phone, in every mode, disabled while there is nothing to undo or redo.
- **Commands.** **Undo the last change to the file** and **Redo the last change to the file**, available while the active GEDCOM tab, or the tab whose record card has the focus, has something to undo or redo, with no hotkey assigned by default.
- After an undo or a redo the graph, timeline, list and card show the file as it now reads at once, and assistive technology is told what happened.
- **Only the reader's changes are undone.** A change taken from disk — saved by another tab, synced, edited elsewhere — and the paths rewritten after a medium is renamed are no longer steps of the history; today an undo in Source after a reload brings the old text back over the outside change. Changing a setting no longer empties the history.

**This repository or upstream.** This repository: the tab's editor and its history, the header, the card and the commands are here. `@codemirror/commands`, which provides the history, is already a dependency and is shared with `@domorium/codemirror` at runtime. Nothing upstream changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `genealogy-view`: a new requirement, *Undo and redo in every mode*, covers the keys, the header actions, the commands, the record card, a text field, what is undone and what is not, and what is shown after an undo; *Nothing a reader does in a tab or the card writes to the file* gains its exceptions, the card's edits and an undo or redo.
- `genealogy-record-edit`: *Every change is one step of the file's history* takes back a change by one undo in any mode, not only in Source.

## Non-goals

- A history of view changes: scope, zoom, direction, selection or the mode are not undone.
- A history shared between two tabs of one file. Each tab keeps its own, as it does now.
- Undo after the tab is closed or the plugin reloads.
- Describing what an undo took back ("Undone: surname of Marie Curie"). The reader sees it in the graph or the card.
- The CHANGELOG entry, which the release PR adds.
- Raising `minAppVersion`.

## Impact

- `src/editor/history.ts` (new): the history helpers, the smallest change of a reload, and the routing of a key.
- `src/GedcomView.ts`: `undo()`, `redo()`, `canUndo()`, `canRedo()`; two header actions kept in step with the history; one keyboard scope while the tab is active, parent of the search scope; reloads and `followMove` kept out of the history; the history kept across `refresh()`.
- `src/editor/searchScope.ts`: the search scope's parent.
- `src/desk/DeskViews.ts`: the record card routes the keys to the tab it follows.
- `src/commands.ts`, `src/main.ts`: the two commands.
- `src/i18n/en.json`, `src/i18n/ru.json`: the actions, the commands and the announcements.
- `harness/`, `tests/`: the header actions and an undo from Graph mode in the browser specs.
- `docs/usage.md`: undo and redo outside Source.

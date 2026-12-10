## Context

See proposal.md for why. What the code offers today:

- Every mode of a GEDCOM tab writes through the tab's one `EditorView` (`src/GedcomView.ts:210-213`): the record card's edits go through `applyWorkspaceEdit` on it (`GedcomView.ts:663-666`), so its history already holds them. The history comes from `@codemirror/commands`, which `@domorium/codemirror` installs with `history()` and `historyKeymap` and which esbuild leaves external (`esbuild.config.mjs:14-19`), so the plugin's own import of `undo`, `redo`, `undoDepth` and `redoDepth` reads the same history field.
- The keymap answers only while the editor has the focus, which it has in Source mode alone; in the other modes the editor is hidden and Mod+Z reaches nothing.
- Header actions are added with `addAction`, each new one standing to the left of the last: the mode buttons are added in reverse (`src/desk/deskState.ts:128`, `GedcomView.ts:214-222`).
- An `EditorView.updateListener` already reacts to every change of the document (`GedcomView.ts:986-991`).
- Card writes dispatch with `userEvent: "input.gedcom"`, which CodeMirror's joining rule `/^(input\.type|delete)($|\.)/` does not match (`node_modules/@codemirror/commands/dist/index.js:471,485`), so each write is already its own undo step.
- `refresh()` (`GedcomView.ts:383-389`, called by every setting that refreshes the editor, including the in-view "always allow remote images", `settingsData.ts:117-121`, `main.ts:461-464`) and `clear()` replace the editor's state, which empties the history without firing the update listener (`:384`).
- `setViewData(data, false)` — a reload of the same file from disk, after another tab saved it, a sync or another program — replaces the whole text in one ordinary transaction (`GedcomView.ts:250-261`). That transaction is a history step: today, undo in Source after such a reload brings back the old text and saves it over the outside change.
- After a medium is renamed or moved in the vault, `followMove` rewrites its paths through `applyWorkspaceEdit` (`GedcomView.ts:570-583`, `main.ts:95-108`), which is also a history step.
- A card write settles at once through `wrote()`/`settle()` (`GedcomView.ts:801-807,848`); any other change waits for the 300 ms `announceEdit` debounce (`:154,990`).
- The tab pushes an Obsidian `Scope` for the search keys while it is active (`GedcomView.ts:676-686`).
- The record card is a view of its own in the sidebar and reaches its tab through `host.followed()` (`src/desk/DeskViews.ts:13,60`).

## Goals / Non-Goals

**Goals:**

- One history per tab, used by every way of undoing: the keys, the header actions and the commands.
- No second undo stack of the plugin's own.

**Non-Goals:**

- Keeping the history across a different file loaded into the tab (`setViewData(data, true)`) or `clear()`: that is another document.

## Decisions

### The tab's editor history is the only history

A new `src/editor/history.ts` holds the parts that need no Obsidian: `undoIn(view)`, `redoIn(view)`, `canUndo(state)`, `canRedo(state)` and `isTextTarget(target)`. `GedcomView` gains `undo()`, `redo()`, `canUndo()` and `canRedo()` over them, calling `undo(this.editor)`, `redo(this.editor)`, `undoDepth(this.editor.state) > 0` and `redoDepth(...) > 0`. After an undo or a redo the existing update listener counts the revision, saves and announces the edit, so the graph, timeline, list and card redraw as after any other change.

*Alternative:* a stack of the plugin's own, recording each `WorkspaceEdit`. Rejected: it would not see text typed in Source, and two stacks over one text would disagree.

### Only the reader's changes enter the history

- **A reload from disk** is written as the smallest change between the old and the new text (common prefix and suffix, the middle replaced) with `Transaction.addToHistory.of(false)`. CodeMirror then maps the earlier steps through it, so the reader's own steps outside the changed span still undo, and the outside change itself is never undone. A whole-text replace with that flag would leave no earlier step usable, which is why the change is the smallest one.
- **A medium's paths rewritten by `followMove`** are dispatched with `addToHistory.of(false)` too.
- **`refresh()` keeps the history**: it serialises the state with `state.toJSON({ history: historyField })` and restores it with `EditorState.fromJSON(json, config, { history: historyField })`, so a setting no longer empties it.

### The keys come from one tab scope

The tab owns one `Scope` (parent `app.scope`), pushed while the tab is the active view, whatever its mode; it holds Mod+Z, Mod+Shift+Z (matching `event.key` `"z"` and `"Z"`) and, off macOS, Ctrl+Y (`Platform.isMacOS`). A handler returns `true` — lets the key through — in Source mode, so the editor's own keymap answers there, and when the event's target is a text field holding something typed and not yet written (`isTextTarget` plus the card's own "dirty" mark); otherwise it undoes or redoes. The search scope's parent becomes the tab scope, so an open search panel does not hide the undo keys.

The record card's view registers the same keys on its own `scope` (an Obsidian `View` property since 1.5.7) and routes them to `host.followed()`, with the same exception. Which tab a key goes to is a pure function in `src/editor/history.ts`, so it is testable without Obsidian.

*Alternative:* a `keydown` listener on the tab's content. Rejected: the card lives in another leaf, and a scope is how Obsidian gives keys to a view without stealing them from other views.

### The header actions follow the history

After the mode buttons, the tab adds **Redo** and then **Undo**, so that they stand at the left of the mode control in that order. They are always shown, whatever the **Genealogy interface** setting. The update listener sets their `aria-disabled` and a disabled class from `canUndo()`/`canRedo()` on every update, and the tab sets them again after every `editor.setState`, which fires no update. The callback checks `canUndo()`/`canRedo()` itself, so a disabled action does nothing. Icons: Obsidian's `undo-2` and `redo-2`.

### An undo settles at once

`undo()` and `redo()` call `settle()` after dispatching, as a card write does, so the graph, list and card redraw at once and a card edit right after an undo is not refused as stale. Where the undo removed the element that had the focus, the focus moves to the tab's content.

### Commands

`undo-gedcom-change` and `redo-gedcom-change` in `src/commands.ts`, each with `checkCallback` returning `canUndo()`/`canRedo()` of the active GEDCOM tab, or, while the record card is the active view, of the tab it follows; no default hotkey.

### The announcement

The tab has no live region of its own today (the record card, the list and the search each have one). It gains one polite, visually hidden region in its content, which after an undo or a redo says *Change undone* or *Change redone* in the reader's language.

## Risks / Trade-offs

- [The `undo-2`/`redo-2` icons may not exist in the Lucide set of Obsidian 1.8.7] → check in the demo vault on 1.8.7 and fall back to `undo`/`redo`.
- [A scope's Mod+Z could shadow a hotkey the reader bound to Mod+Z in another plugin] → the scope is pushed only while a GEDCOM tab outside Source is active, which is where Mod+Z means nothing today.
- [The smallest diff of a reload can still cover one of the reader's steps, which then cannot be undone] → CodeMirror drops a step its mapping cannot carry; the reader's other steps still undo. Stated in the spec as "where that change left them in place".
- [Six header actions and Obsidian's own may overflow a narrow phone header] → checked at phone width in 6.1.

## Migration Plan

None. Rolling back removes the actions and keys; the history itself is unchanged.

## Implementation

- The tab's key scope is pushed and popped by `pushSearchScope`, the helper the search bar already uses to follow the active leaf; the tab scope is created once and is the search scope's parent.
- "A text field holding something typed and not yet written" is read as: a field of the record card while it is marked changed (`.gedcom-field.is-changed`), and any other editable text field — a search or the list's filter — always, since those never write to the file and their own undo is the only one they can mean. A read-only field of the card does not keep the keys.
- A reload from disk is the smallest change computed over the text with `\n` breaks, inserted as a slice of the new `Text`, so a file with `\r\n` breaks keeps its offsets and its separator.
- `followMove` calls `applyWorkspaceEdit` on a wrapper of the editor whose `dispatch` adds `addToHistory.of(false)`; `@domorium/codemirror` takes any `{ state, dispatch }` target, so nothing changes upstream.
- The tab's content gets `tabindex="-1"` so that the focus can move to it when an undo removed the focused element.
- The harness tab is `harness/editorTab.ts`, an `EditorState` with `history()` and no view; its `dispatch` is an arrow, because CodeMirror's `undo` calls the target's `dispatch` unbound (`EditorView` binds its own). A capture `keydown` listener in `harness/desk.ts` routes the keys through `historyKeyTab`, standing in for the two scopes.
- 5.2 is left for the manual check in Obsidian 1.8.7.

### After the code review

- A change kept out of the history that rewrites text one of the reader's steps wrote — a reload from disk, or `followMove` rewriting a path the reader just set — makes CodeMirror map that step into a fragment whose undo glues old and new text together (`/Curie/` → `/Sklodowska/`, then `/Dluska/` from disk, then undo gave `/DluCurie/`). A `readerSteps` state field keeps where the reader's steps changed the text, mapped through every change; such a reload or rewrite drops the history (the state is rebuilt with the same text, selection and separator) instead of mapping it. Steps the outside change did not touch still undo, as before.
- `refresh()` and the drop keep the state's own line separator: picking it again from the text could rebuild an LF state that took in one CRLF line with a different length, and undo then threw.
- A reload that differs only in its line breaks, which a diff over the state's text cannot see, replaces the state.
- In Source mode the keys are left to the editor only when the event comes from the editor; from the header or the tab's content they undo the file.
- The header actions, the announcement and the focus fallback live in `src/editor/historyControls.ts`, which the browser harness uses as the tab does; the actions get `role="button"`, and the announcement is cleared and set again so a second "Change undone" is read out. A key from the card hands the card's own body as the focus fallback.
- Known trade-off: Obsidian's `Scope` answers a key with the first handler that matches it and does not consult the parent, so while a GEDCOM tab or the card is active a hotkey the reader assigned to Mod+Z, Mod+Shift+Z or Ctrl+Y in Obsidian does not run. Obsidian binds none of them by default.

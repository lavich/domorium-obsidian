## Context

See proposal.md for why. What the code offers today:

- Every mode of a GEDCOM tab writes through the tab's one `EditorView` (`src/GedcomView.ts:210-213`): the record card's edits go through `applyWorkspaceEdit` on it (`GedcomView.ts:663-666`), so its history already holds them. The history comes from `@codemirror/commands`, which `@domorium/codemirror` installs with `history()` and `historyKeymap` and which esbuild leaves external (`esbuild.config.mjs:14-19`), so the plugin's own import of `undo`, `redo`, `undoDepth` and `redoDepth` reads the same history field.
- The keymap answers only while the editor has the focus, which it has in Source mode alone; in the other modes the editor is hidden and Mod+Z reaches nothing.
- Header actions are added with `addAction`, each new one standing to the left of the last: the mode buttons are added in reverse (`src/desk/deskState.ts:128`, `GedcomView.ts:214-222`).
- An `EditorView.updateListener` already reacts to every change of the document (`GedcomView.ts:986-991`).
- `refresh()` and `setViewData` replace the editor's state (`GedcomView.ts:248,278,388`), which empties the history: after a settings change or a reload from disk there is nothing to undo. This is today's behaviour in Source too.
- The tab pushes an Obsidian `Scope` for the search keys while it is active (`GedcomView.ts:676-686`).
- The record card is a view of its own in the sidebar and reaches its tab through `host.followed()` (`src/desk/DeskViews.ts:13,60`).

## Goals / Non-Goals

**Goals:**

- One history per tab, used by every way of undoing: the keys, the header actions and the commands.
- No second undo stack of the plugin's own.

**Non-Goals:**

- Keeping the history across `refresh()` and `setViewData`. It is emptied there today, in Source as well; a settings change that empties it is rare and visible as disabled actions.

## Decisions

### The tab's editor history is the only history

A new `src/editor/history.ts` holds the parts that need no Obsidian: `undoIn(view)`, `redoIn(view)`, `canUndo(state)`, `canRedo(state)` and `isTextTarget(target)`. `GedcomView` gains `undo()`, `redo()`, `canUndo()` and `canRedo()` over them, calling `undo(this.editor)`, `redo(this.editor)`, `undoDepth(this.editor.state) > 0` and `redoDepth(...) > 0`. After an undo or a redo the existing update listener counts the revision, saves and announces the edit, so the graph, timeline, list and card redraw as after any other change.

*Alternative:* a stack of the plugin's own, recording each `WorkspaceEdit`. Rejected: it would not see text typed in Source, and two stacks over one text would disagree.

### The keys come from a scope while the tab is active outside Source

While the tab is the active view and its mode is not Source, it pushes a `Scope` holding Mod+Z, Mod+Shift+Z and, off macOS, Ctrl+Y (`Platform.isMacOS`), with the same push and pop helpers as the search scope. A handler does nothing, and lets the key through, when the event's target is an `input`, a `textarea` or an editable element, so a text field keeps its own undo. In Source mode no scope is pushed and the editor's own keymap answers, as now.

The record card's view registers the same three keys on its own scope and routes them to `host.followed()`, with the same exception for text fields.

*Alternative:* a `keydown` listener on the tab's content. Rejected: the card lives in another leaf, and a scope is how Obsidian gives keys to a view without stealing them from other views.

### The header actions follow the history

After the mode buttons, the tab adds **Redo** and then **Undo**, so that they stand at the left of the mode control in that order. They are always shown, whatever the **Genealogy interface** setting. The update listener sets their `aria-disabled` and a disabled class from `canUndo()`/`canRedo()` on every update, and after `setState`. Icons: Obsidian's `undo-2` and `redo-2`.

### Commands

`undo-gedcom-change` and `redo-gedcom-change` in `src/commands.ts`, each with `checkCallback` returning `canUndo()`/`canRedo()` of the active GEDCOM tab, no default hotkey.

### The announcement

The tab has no live region of its own today (the record card, the list and the search each have one). It gains one polite, visually hidden region in its content, which after an undo or a redo says *Change undone* or *Change redone* in the reader's language.

## Risks / Trade-offs

- [The `undo-2`/`redo-2` icons may not exist in the Lucide set of Obsidian 1.8.7] → check in the demo vault on 1.8.7 and fall back to `undo`/`redo`.
- [A scope's Mod+Z could shadow a hotkey the reader bound to Mod+Z in another plugin] → the scope is pushed only while a GEDCOM tab outside Source is active, which is where Mod+Z means nothing today.
- [The history is emptied by a settings change] → stated above; unchanged behaviour.

## Migration Plan

None. Rolling back removes the actions and keys; the history itself is unchanged.

This change archives before `graph-manual-arrangement`, which relies on undo outside Source.

## 1. The history

- [x] 1.1 Create `src/editor/history.ts` with `undoIn`, `redoIn`, `canUndo`, `canRedo` (over `undo`, `redo`, `undoDepth`, `redoDepth` from `@codemirror/commands`) and `isTextTarget`, and add `undo()`, `redo()`, `canUndo()`, `canRedo()` to `GedcomView` over them. Create `src/editor/history.test.ts`: an edit applied to an `EditorState` with `history()` through a `{ state, dispatch }` target is undone and redone, `canUndo` is false on a fresh state, and `isTextTarget` is true for an `input`, a `textarea` and an editable element and false for a button. Verify with `npm run test`

- [x] 1.2 Write a reload of the same file as the smallest change with `addToHistory.of(false)` in `setViewData`, dispatch `followMove`'s rewrite with `addToHistory.of(false)`, and keep the history across `refresh()` with `toJSON`/`fromJSON` and `historyField`. Put the smallest-change computation in `src/editor/history.ts` and, in `src/editor/history.test.ts`, expect a reader's step outside an outside change to undo while the outside change stays, a whole-text change of the same text to keep the step, and the history to survive a round trip through JSON. Verify with `npm run test`

## 2. The header actions

- [x] 2.1 After the mode buttons, add **Redo** and **Undo** header actions (`undo-2`, `redo-2`), always shown, kept in step with `canUndo()`/`canRedo()` by the update listener and after every `editor.setState`, disabled with `aria-disabled` and a class, the callback checking `canUndo()`/`canRedo()` itself; call `settle()` after an undo or a redo, and move the focus to the tab's content when the undo removed its element. Add the labels to `src/i18n/en.json` and `src/i18n/ru.json`. Verify with `npm run typecheck && npm run test`, and in the harness check the order Undo, Redo, Graph, Timeline, List, Source

## 3. The keys

- [x] 3.1 Give the tab one `Scope`, pushed while it is active, with Mod+Z, Mod+Shift+Z (`"z"` and `"Z"`) and, off macOS, Ctrl+Y, letting the key through in Source mode and from a text field holding something typed and not yet written; make it the parent of the search scope. Register the same keys on the record card's `scope` in `src/desk/DeskViews.ts`, routed to `host.followed()`. Put the decision — which tab, pass through or not — in a pure function in `src/editor/history.ts` and cover Source, a dirty field, a clean field and the card in `src/editor/history.test.ts`. Verify with `npm run test`, and by the browser spec in 5.1
- [x] 3.2 Add a polite, visually hidden live region to the tab's content that announces *Change undone* and *Change redone*; add the strings to both languages. Verify with `npm run test`, and by the browser spec in 5.1 reading the region

## 4. The commands

- [x] 4.1 Add `undo-gedcom-change` and `redo-gedcom-change` to `src/commands.ts` and `src/main.ts`, available while the active GEDCOM tab, or the tab the active record card follows, can undo or redo, no default hotkey, named **Undo the last change to the file** and **Redo the last change to the file** in both languages. In `src/commands.test.ts`, expect them offered only when the stub can undo or redo, and each calling the tab. Verify with `npm run test`

## 5. Browser specs and documentation

- [x] 5.0 Give the harness a tab backed by an `EditorView` with `history()` instead of `TextTab` where the card writes (`harness/desk.ts`), a header holding the two actions, and a stand-in keymap that routes Mod+Z and Mod+Shift+Z as the tab scope does. Verify with `npm run typecheck`
- [x] 5.1 In the harness, show the two header actions, and in `tests/desk.spec.ts` or `tests/fileViews.spec.ts`, change a value in the card, undo it from Graph mode with Mod+Z and with the Undo action, redo it with Mod+Shift+Z, check a dirty text field's own Mod+Z leaves the file unchanged and a clean one's undoes the file, and that a disabled action does nothing. List the real Obsidian key path, a search panel left open in Source, a reload from another tab and a renamed image among the PR's manual checks. Verify with `npm run test:browser`
- [ ] 5.2 In the demo vault on Obsidian 1.8.7, check that `undo-2` and `redo-2` exist, falling back to `undo` and `redo` if not. Verify by recording the result in the PR's test plan
- [x] 5.3 Describe undo and redo outside Source in `docs/usage.md`, including that a change from outside, a renamed medium and a copied media file are not undone. Verify by reading it against the spec

## 6. Gate

- [x] 6.1 Run `npm run openspec:validate`, `npm run check` and `npm run test:browser`; check the header at desktop and phone width from a temporary Playwright script, then delete it. Name in the PR what still needs a look in Obsidian and on a phone. Verify by all three commands exiting 0

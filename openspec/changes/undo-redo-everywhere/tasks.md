This change archives before `graph-manual-arrangement`, which relies on undo outside Source.

## 1. The history

- [ ] 1.1 Create `src/editor/history.ts` with `undoIn`, `redoIn`, `canUndo`, `canRedo` (over `undo`, `redo`, `undoDepth`, `redoDepth` from `@codemirror/commands`) and `isTextTarget`, and add `undo()`, `redo()`, `canUndo()`, `canRedo()` to `GedcomView` over them. Create `src/editor/history.test.ts` (happy-dom): an edit applied through `applyWorkspaceEdit` to an `EditorView` with the `@domorium/codemirror` extensions is undone and redone, `canUndo` is false on a fresh state, and `isTextTarget` is true for an `input`, a `textarea` and an editable element and false for a button. Verify with `npm run test`

## 2. The header actions

- [ ] 2.1 After the mode buttons, add **Redo** and **Undo** header actions (`undo-2`, `redo-2`), always shown, kept in step with `canUndo()`/`canRedo()` by the update listener and after every `setState`, disabled with `aria-disabled` and a class. Add the labels to `src/i18n/en.json` and `src/i18n/ru.json`. Verify with `npm run typecheck && npm run test`, and in the harness check the order Undo, Redo, Graph, Timeline, List, Source

## 3. The keys

- [ ] 3.1 Push a `Scope` with Mod+Z, Mod+Shift+Z and, off macOS, Ctrl+Y while the tab is active outside Source mode, ignoring an event whose target is an `input`, a `textarea` or an editable element; register the same keys on the record card's scope in `src/desk/DeskViews.ts`, routed to `host.followed()`. Cover the routing decision — which tab, and a text field passing through — in `src/editor/history.test.ts`. Verify with `npm run test`, and by the browser spec in 5.1
- [ ] 3.2 Add a polite, visually hidden live region to the tab's content that announces *Change undone* and *Change redone*; add the strings to both languages. Verify with `npm run test`, and by the browser spec in 5.1 reading the region

## 4. The commands

- [ ] 4.1 Add `undo-gedcom-change` and `redo-gedcom-change` to `src/commands.ts` and `src/main.ts`, available while the active GEDCOM tab can undo or redo, no default hotkey, named **Undo the last change to the file** and **Redo the last change to the file** in both languages. In `src/commands.test.ts`, expect them offered only when the stub can undo or redo, and each calling the tab. Verify with `npm run test`

## 5. Browser specs and documentation

- [ ] 5.1 In the harness, show the two header actions, and in `tests/desk.spec.ts` or `tests/fileViews.spec.ts`, change a value in the card, undo it from Graph mode with Mod+Z and with the Undo action, redo it with Mod+Shift+Z, and check a text field's own Mod+Z leaves the file unchanged. Verify with `npm run test:browser`
- [ ] 5.2 In the demo vault on Obsidian 1.8.7, check that `undo-2` and `redo-2` exist, falling back to `undo` and `redo` if not. Verify by recording the result in the PR's test plan
- [ ] 5.3 Describe undo and redo outside Source in `docs/usage.md`. Verify by reading it against the spec

## 6. Gate

- [ ] 6.1 Run `npm run openspec:validate`, `npm run check` and `npm run test:browser`; check the header at desktop and phone width from a temporary Playwright script, then delete it. Name in the PR what still needs a look in Obsidian and on a phone. Verify by all three commands exiting 0

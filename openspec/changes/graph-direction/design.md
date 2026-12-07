## Context

See proposal.md for the why.

- **The layout already turns.** `runLayout` takes `direction: "TB" | "BT" | "LR" | "RL"`. `geometryOf` swaps the card's width and height before the layout for `LR` and `RL` (`familyLayout/types.ts:273-276`), and `orient` swaps them back while turning the coordinates (`direction.ts:21-25`). A card comes out 124 × 58 in every direction (`engine.test.ts`, *the four directions*). Nodes, joins and line points are turned by the same mapping, and the card order of each generation is kept. Search order and keyboard order follow that card order, and so does the fallback "first card", `layout.cards[0]`.
- **The renderer is generic but assumes the default size.** It reads `CARD.width` where `GraphCard.width` is meant: `sceneItems.ts:40`, `graphCanvas.ts:529,579,591,604`, `cardRender.ts:7,87,126,132,154,157`. `openNear` (`graphCanvas.ts:594-604`) also measures closeness horizontally only. No production caller passes `near` today, so this is latent.
- **The graph asks for `TB` only.** `layoutGraph` calls `runLayout(input, {}, clock)` (`fileGraph.ts:62-64`). `fileGraphOf` keeps four layouts keyed by focus alone (`:66-78`).
- **Settings reach views bluntly.** `updateSettings` and `onExternalSettingsChange` call `view.applySettings` on every view (`main.ts:463-482`). `applySettings` always calls `refresh()` (`GedcomView.ts:349-354`), which replaces the editor's state (`:365-371`, `:933`). That throws away undo history, previews and the search panel. Nothing in `applySettings` redraws the graph: it is drawn only by `drawViews` → `views.show` (`GedcomView.ts:719-724`).
- **The graph's host chain.** GedcomView → `FileViewsHost` (`desk/fileViews.ts:19-27`) → `FileGraphHost` (`fileGraphView.ts:29-36`) → `GraphCanvasOptions` (`graphCanvas.ts:79-82`). `setIcon` travels down this chain. `DeskViews.ts:79-84` (`chooseValues`) already builds an Obsidian `Menu` with `setChecked` and `showAtPosition`, the model to follow. The harness mounts the board in `harness/fileGraph.ts:67-83` and `harness/fileViews.ts:132`, and draws icons from `harness/icons.ts`; an unknown icon draws as an empty svg.
- **The floating box.** `zoomControls` (`dom.ts:115-135`) makes the zoom out, zoom in and Fit buttons. `.gedcom-fg-controls button` sizes every button in it (`styles.css:1425`, `:1665`), and the phone rule that hides the controls while the search is open hides the whole group (`styles.css:1507`).
- **Motion.** `GraphCanvas.show(scene, opening)` runs `beginMotion` and `runMotion` for a `{ centre }` opening (`graphCanvas.ts:216`, `:245-247`). Cards move from their old graph coordinates to their new ones (`graphMotion.ts:110-111`), while the view glides only within `GLIDE_REACH` = 2.5 canvas sizes and jumps beyond (`graphCanvas.ts:15`, `:629-635`).
- **Tab state.** `FileViews` keeps `GraphState { scope, view? }` per tab and restores it through `openingMemory` and `readGraphState` (`deskState.ts`, `fileGraphView.ts:40-49`). The board itself survives mode switches (`fileViews.ts:174`). A selection waiting for the graph is applied after `showGraph` (`fileViews.ts:60-72`), and `showGraph` receives it as `around` (`:179`).
- **The minimum app version is not touched.** `Menu.showAtPosition` is 1.1.0, `MenuItem.setChecked` and `setIcon` are 0.16.2, and `getIcon` has no `@since`.

## Goals / Non-Goals

**Goals:**

- One source of truth for the direction, in the plugin's settings, changed without disturbing anything else in any tab.
- The renderer reads a card's size from the layout, so nothing outside the engine knows the direction.
- A turn on screen keeps the reader's eye on one card.

**Non-Goals:**

- Changes to how `src/desk/familyLayout/` orders, places or routes anything. Only the wording of its spec changes, to say what the code already does.
- Turning the person's tree in the record detail.
- Narrowing `applySettings` for settings other than the direction. Every other setting still refreshes the editor as today.

## Decisions

### D1. One setting, `graphDirection`, applied on a narrow path

`settingsData.ts` gains `GRAPH_DIRECTIONS = ["TB", "BT", "LR", "RL"] as const` and `GedcomSettings.graphDirection`, defaulting to `"TB"` and parsed like `lastMode`. Defining the values here, as `DESK_MODES` is defined, keeps the settings free of `desk/familyLayout` imports. The type is the same union as the layout's `Direction`, and the typechecker holds the two together. The settings tab shows it as a `dropdown` in `settingDefinitions.ts`. Its description says it applies to the graph of the genealogy interface, the same workaround `openPanelsOnSelect` uses for `visible` (1.13).

`GedcomView.applySettings` compares the old settings with the new. When `graphDirection` is the only change, it skips `refresh()` and calls `views.setDirection(direction)` instead. When other settings change as well, it refreshes as today and also passes the direction. Whatever the source — the settings tab, a sync through `onExternalSettingsChange`, the button or a command — the direction alone never touches the editor.

The button and the commands call `host.directionChosen(direction)`, the plugin's `updateSettings({ graphDirection })`, which saves at once. It does nothing for the current value.

*Alternatives.*
- A per-tab value with the setting as a default: declined by the user («одно общее значение»).
- A separate save path that skips `applySettings`: it would still leave the settings tab and a sync from another device on the blunt path. Narrowing `applySettings` fixes all three at once.

### D2. The direction goes into the layout and its cache

`layoutGraph(input, clock, direction = "TB")` and `layoutFileGraph(model, scope, clock, direction = "TB")` take the direction last, so the existing calls that pass a clock keep working. `fileGraphOf(model, scope, direction)` keys its cache on `${direction}:${focus}`. Turning back to a direction already held returns the very same layout object, and `FileGraphBoard.relayout` keeps its `this.shown === layout` shortcut.

### D3. Two ways a graph meets a new direction

**Where the direction comes from.** `FileViewsHost` gains `graphDirection()`, which GedcomView answers from its current settings. `showGraph` reads it every time it builds `GraphSettings`. A tab opened after a restart, or later in the session, starts in the saved direction, not in `"TB"`. `FileViews.setDirection()` only decides whether something on screen must turn.

**Not shown.** `FileViews.setDirection` calls `board.setDirection` only when the graph is the shown, displayed mode, and does nothing otherwise. When the graph is next shown, the direction arrives in `GraphSettings`. `FileGraphBoard.show` compares it with the direction of the layout it holds and, if they differ, opens with the rule for a graph never shown: `{ open: around }`, where `around` is the tab's current selection that `FileViews` already passes. A saved state is opened the same way (D4).

**Shown.** `FileGraphBoard.setDirection(direction)` lays out again and calls `GraphCanvas.turn(scene, anchor)`. The anchor is the first that the new layout holds:

1. the canvas's selected person, through a new `selectedId()` getter;
2. the scope's focus;
3. `nearestToCentre()` on the old layout.

The scope, the selection and the search's query are kept. `find.refresh()` runs as after a change of scope, so the step position starts over.

### D4. A saved view remembers its direction

`GraphState` gains `direction?: Direction`, written beside `view` whenever the view is saved. `readGraphState` and `openingMemory` pass it through. A missing `direction` reads as `"TB"`, the only direction there was, so every existing workspace still opens where it was left. A saved `view` whose direction differs from the current one is dropped before the board sees it. The board then opens with `{ open: around }`: fitted where the scope can then be read, otherwise around the selection, the focus or the first card. This matches the modified *Moving about the graph* requirement.

### D5. A turn swings the cards around the anchor

The scope-change motion cannot be reused as it is. Turning swaps x and y, so a card at (6000, 500) goes to about (500, 6000). The view would jump beyond `GLIDE_REACH`, and every card drawn before would fly across the canvas from off screen.

`GraphCanvas.turn(scene, anchor)` therefore:

1. Keeps the zoom `k`. It computes the new translation so that the anchor's new card centre lands on the screen point where its old centre was, if that point was inside the canvas, and on the canvas centre otherwise. It applies the translation at once, without a glide.
2. Calls `beginMotion` and `runMotion` with each old position shifted by the anchor's displacement, `from' = from − anchorOld + anchorNew`. On screen, every card then starts where it was and turns to its place around the still anchor. `graphMotion.ts` gains an optional `offset` for this. Reduced motion and the 400-card limit stay where they are, inside `graphMotion.ts`.

A turn removes no one from the layout, so `beginMotion` would find no card to fade out, and `show()` drops every old element outside the new drawn window at once (`graphCanvas.ts:231-236`). `turn` therefore keeps each card drawn before but not after as a moving element, gliding to its new place and removed when the motion ends. Cards new to the drawn window fade in, as in a change of scope.

Where the anchor was out of view, no card's old screen place can be kept, so `turn` centres on the anchor and shows the turned graph at once, without motion.

The board updates its own direction before it calls `turn`. `apply()` reports the view synchronously (`graphCanvas.ts:621-624`), so the first view saved after a turn carries the new direction.

### D6. The Direction button and its menu

`zoomControls` takes an optional `direction` action and makes a `gedcom-fg-direction` button after Fit, with the same classes. The existing CSS sizes it and hides it on a phone with the search open; no new CSS is needed. `GraphCanvas.setDirection(direction)` sets its icon and `aria-label` (`overview.direction`, e.g. «Direction: Top to bottom»).

The menu travels down the existing host chain. `FileViewsHost`, `FileGraphHost` and `GraphCanvasOptions` each gain `menu(items, at)` and `directionChosen(direction)`, next to `setIcon`. GedcomView implements `menu` with Obsidian's `Menu`, as `chooseValues` does: `setChecked`, then `showAtPosition` at the button's bottom-left with `button.ownerDocument`, so the menu opens in a popout window too. The harness implements `menu` as a plain list of buttons. Its `directionChosen` calls `board.setDirection` in `harness/fileGraph.ts` and `views.setDirection` in `harness/fileViews.ts`, the same path as the plugin, so the Playwright specs exercise the anchored turn and not the opening rule. The harness also takes a `direction` mount option. `harness/icons.ts` gains the four arrows.

The icons are Lucide's `arrow-down-from-line`, `arrow-up-from-line`, `arrow-right-from-line` and `arrow-left-from-line`. Each shows the line the oldest generation stands on and the way the generations run.

*Alternatives.*
- A button that cycles through four states: each press is a surprise.
- A two-state ↓/→ toggle: it drops two directions the engine already guarantees.

### D7. Commands

`commands.ts` gains four `GedcomCommand`s, `turn-gedcom-graph-tb`, `-bt`, `-lr` and `-rl`, with `menu: false`, available when the view's mode is `graph`. `CommandHost` gains `directionChosen`. `main.ts` `commandHost()` implements it, and the `host()` stub in `commands.test.ts` grows with it.

### D8. The renderer reads `GraphCard.width`

Every `CARD.width` listed in Context becomes the card's own width. `NAME_WIDTH` becomes a function of it. `nameMeasure`'s fallback, which has no card in reach, keeps `CARD.width` as the default size. `openNear` measures closeness along both axes, so a turned layout with a `near` list behaves as an upright one.

## Risks / Trade-offs

- [The Lucide icons named in D6 are missing from the Lucide bundled with Obsidian 1.8.7] → Check each with `getIcon()` in the demo vault before shipping. Fall back to `arrow-down`, `arrow-up`, `arrow-right` and `arrow-left`.
- [The optimisation's clock can stop at different points in different directions, so a large file might order a generation differently after a turn] → The spec promises the same order within the same work cap. Unit tests compare the four directions with the clock off, and `curie.ged` in all four through `fileGraph.test.ts`.
- [Turning a large file whole costs a new layout, up to the half-second budget] → Laid out once per direction and cached (D2).
- [A sync reports the saved direction back through `onExternalSettingsChange`] → `applySettings` sees no change and does nothing.
- [Wording elsewhere in the spec carries an implicit rotation] → The added requirement lists the words and how they turn. Requirements whose meaning changes are modified explicitly.
- [`main.ts` and GedcomView have no unit tests] → The narrow path is tested through `FileViews` and the board. A manual check in the demo vault, listed in the PR's test plan, covers the undo history, two tabs, a restart and the settings tab.

## Migration Plan

No migration. A missing `graphDirection` reads as `"TB"`, and a saved view without a `direction` as one taken from top to bottom. Rolling back drops the setting, which the older `parseSettings` ignores.

After the change is archived, the Purpose of `openspec/specs/genealogy-file-graph/spec.md` reads "generations in the direction the reader chooses" instead of "generations from top to bottom". That is part of the archive PR, not of this one.

## Implementation

- **The board needs to know whether it is in sight.** `FileGraphBoard.setDirection(direction, inSight)` takes the answer from `FileViews.displayed()`. A graph that is the shown mode but out of sight, behind another tab, is laid out at once with `{ open: selected }` and applied when it next has a size, rather than waiting for the next `show()`, which a tab brought to the front does not always call.
- **The direction icons live in `desk/dom.ts`** (`DIRECTION_ICONS`), beside the signs the buttons fall back on, so the canvas and the commands share one table. The four values come from `GRAPH_DIRECTIONS` in `settingsData.ts` everywhere; the canvas has no list of its own.
- **`FileViews.showGraph` records its memory before it shows the board.** The opening of a turned graph reports its view synchronously, and recording afterwards overwrote that report with a memory without a direction.
- **The harness** gained `harness/menu.ts`, a stand-in for Obsidian's `Menu`, and `window.tab.turn()`, which applies a direction as the plugin does after a change of settings.
- **Task 4.5 was checked in Obsidian 1.15.1**, not 1.8.7: the four `arrow-*-from-line` icons draw in the button and the menu of the demo vault. Lucide has had them since well before the Lucide Obsidian 1.8.7 bundles, so the plain-arrow fallback was not needed.

## Context

See proposal.md for the why.

- **The layout already turns.** `runLayout` takes `direction: "TB" | "BT" | "LR" | "RL"`. `geometryOf` swaps the card's width and height before the layout for `LR` and `RL`, and `orient` swaps them back while turning the coordinates. A card therefore comes out 124 × 58 in every direction (`engine.test.ts`, *the four directions*). Nodes, joins and line points are turned by the same mapping, and the order in each generation is kept.
- **The renderer is generic but assumes the default size.** `graphCanvas.ts`, `cardRender.ts` and `sceneItems.ts` draw polylines and circles from the layout's coordinates. Nothing in them depends on the direction except their use of `CARD.width` where `GraphCard.width` is meant: culling (`sceneItems.ts:40`), centring on a card (`graphCanvas.ts:529`, `579`, `591`, `604`) and the card's own rectangle and text (`cardRender.ts:7`, `126`, `132`, `154`, `157`). The two agree today and keep agreeing after the turn, since a card keeps its size. The archived `family-cluster-layout` design recorded this as the gap still to close.
- **The graph asks for `TB` only.** `layoutGraph` calls `runLayout(input, {}, clock)`. `fileGraphOf` caches the last four layouts of a model by scope key alone.
- **Settings.** `GedcomSettings` in `settingsData.ts` is parsed by `parseSettings`. `main.ts` passes it to every `GedcomView` through `applySettings`, both after `updateSettings` and after `onExternalSettingsChange`. `lastMode` is a value a view writes back (`modeChosen`), saved with a debounce (`saveLastMode`) and never shown in the settings tab. `graphDirection` is both: the reader chooses it in the tab, and a view writes it back.
- **The floating box.** `zoomControls` in `dom.ts` builds the zoom out, zoom in and Fit buttons inside the dock that `floatingDock` makes. The search is in the same dock.
- **Motion.** `GraphCanvas.show(scene, opening)` runs `beginMotion` and `runMotion` whenever the opening is `{ centre }`, matching cards by id between the old layout and the new one. A change of scope uses this.
- **Tab state.** `FileViews` keeps `GraphState { scope, view? }` per tab and hands it back when the tab returns to Graph mode or the workspace is restored.

## Goals / Non-Goals

**Goals:**

- One source of truth for the direction, in the plugin's settings.
- Turning the graph reuses the scope-change path (`{ centre }` and its motion) rather than a path of its own.
- The renderer reads a card's size from the layout, so that nothing outside the engine knows the direction.

**Non-Goals:**

- Any change to `src/desk/familyLayout/`. Its four-direction guarantees and tests stand as they are.
- Turning the person's tree in the record detail, which has its own layout path.

## Decisions

### D1. One setting, `graphDirection`, written by the settings tab, the button and the commands

`GedcomSettings` gains `graphDirection: Direction`, defaulting to `"TB"`. `parseSettings` accepts the four values and falls back to the default for anything else. The settings tab shows it as a `dropdown` definition in `settingDefinitions.ts`, which carries it to both `getSettingDefinitions` and the deprecated `display()`.

The button and the commands call a host method, `directionChosen(direction)`, which calls `updateSettings({ graphDirection })`. That saves the setting at once and applies it to every view, the same path as a change in the tab. A direction changes rarely, so the debounce `lastMode` needs buys nothing here.

*Alternatives.* A per-tab value in `GraphState` with the setting as a default: declined by the user («одно общее значение»), and it would make the button and the setting disagree. Saving through the `lastMode` debounce: no gain, and it leaves the settings tab stale for a second.

### D2. The direction goes into the layout and its cache

`layoutGraph(input, direction, clock)` passes `{ direction }` to `runLayout`. `fileGraphOf(model, scope, direction)` keys its cache on `${direction}:${focus}`, so going back and forth between two directions costs nothing within the four layouts held. Turning back to a direction already held returns the very same layout object, and `FileGraphBoard.relayout` keeps its `this.shown === layout` shortcut.

### D3. `FileGraphBoard` turns with a `centre` opening

`GraphSettings` gains `direction`. In `show()`, a direction different from the board's is a third reason to lay out again, beside the first showing and a change of scope. The opening is `{ centre: person }`, where `person` is the first of:

1. the selected person, if the new layout has their card;
2. the scope's focus;
3. the person whose card is nearest the centre of the current view, found in the *old* layout by a new `GraphCanvas.nearestToCentre()`.

`{ centre }` already glides the view and moves the cards (`beginMotion`), with reduced motion and the 400-card limit applied inside `graphMotion.ts`. Turning needs no motion code of its own.

*Alternative.* Fitting the turned graph: it loses the reader's place in a large file, and the spec asks to keep it.

### D4. A saved view remembers its direction

`GraphState` gains `direction?: Direction`, written beside `view` whenever the view is saved (`stateChanged`). `readGraphState` reads it. When a tab is shown, a saved `view` taken in another direction, or with no direction at all, is not used as `{ saved }`. The board opens with `{ centre }` around the tab's remembered person instead: the selection it is brought to the graph with, else the scope's focus. This covers both a tab in another mode while the direction changed and a workspace restored after a direction change made elsewhere, for example on another device through sync.

A view saved before this change has no `direction`. It is read as `"TB"`, the only direction there was, so every existing workspace still opens where it was left.

### D5. The Direction button and its menu

`zoomControls` takes an optional fourth action, `direction: (button: HTMLElement) => void`, and makes the button after Fit with the same classes (`clickable-icon`, `gedcom-fg-direction`). They give it the square size of its neighbours, 44 px on a phone included, and the existing CSS that hides the zoom while the search is open on a phone hides it as well. `GraphCanvas` owns the button and updates its icon and `aria-label` through a `setDirection(direction)` the board calls.

Pressing it opens an Obsidian `Menu` at the button (`menu.showAtPosition` from its bounding box) with four items, each with an icon and `setChecked(direction === current)`. The canvas does not import `Menu`. As with `setIcon`, the host provides a `menu(items, at)` adapter, so `graphCanvas.ts` stays testable under happy-dom and the harness. The harness gives a plain list for the Playwright specs.

The icons are Lucide's `arrow-down-from-line`, `arrow-up-from-line`, `arrow-right-from-line` and `arrow-left-from-line`, so each shows the start line the oldest generation stands on and the way the generations run. The menu is named by its items, not by an extra title.

*Alternatives.* A button that cycles through four states: each press is a surprise and *Bottom to top* takes three presses to reach. A two-state ↓/→ toggle: drops two directions the engine already guarantees.

### D6. Commands

`commands.ts` gains four `GedcomCommand`s, `turn-gedcom-graph-tb`, `-bt`, `-lr` and `-rl`, named by the direction, available when the view's mode is `graph`. They are left out of the tab's own menu (`menu: false`), where the button already serves. They run `host.directionChosen(...)`.

### D7. The renderer reads `GraphCard.width`

`CARD.width` is replaced by `placed.width` or `card.width` at every use listed in Context. `NAME_WIDTH` becomes a function of the card's width. The text and label positions follow from it. The scene behaves the same in all four directions because the size does not change. The point is that no module outside the engine assumes the size, so a later change to card sizes per direction cannot silently break culling or centring.

## Risks / Trade-offs

- [The Lucide icons named in D5 are missing from the Lucide bundled with Obsidian 1.8.7] → Check each with `getIcon()` in the demo vault on the floor version before shipping. Fall back to `arrow-down`, `arrow-up`, `arrow-right` and `arrow-left`, which every version has.
- [Turning a large file whole costs a new layout, up to the half-second budget] → It is laid out once per direction and cached (D2). The spec allows the same budget as opening the file.
- [Saving the setting from a button press writes `data.json` at once, and a sync may then report it back through `onExternalSettingsChange`] → That path re-applies the same value. `FileGraphBoard.show` sees no change of direction and does nothing.
- [Wording in the existing spec (left, right, rows, above) now carries an implicit rotation] → The new requirement states the reading once, and the renamed requirement points to it. Rewording every requirement for four directions would be churn with no behaviour behind it.
- [The person nearest the centre in a sparse view may be far off screen] → Acceptable. The view then centres on a real card in the turned layout rather than on empty space.

## Migration Plan

No migration. A missing `graphDirection` reads as `"TB"`. A saved view without a `direction` reads as one taken from top to bottom (D4). Rolling back drops the setting, which the older `parseSettings` ignores.

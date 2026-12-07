## 1. Layout and renderer

- [x] 1.1 Give `layoutGraph` and `layoutFileGraph` in `src/desk/fileGraph.ts` a last `direction = "TB"` argument passed to `runLayout`, and `fileGraphOf` a `direction` with the cache keyed on direction and focus. In `src/desk/fileGraph.test.ts`, expect `curie.ged` in each of the four directions to have the same people in the same order per generation, every card 124 × 58, eleven lines and no crossing, the oldest generation leftmost for `"LR"`, the same object returned for the same direction and scope, and a different one for another direction. Verify with `npm run test`
- [x] 1.2 Replace `CARD.width` with the card's own width in `src/desk/sceneItems.ts`, `src/desk/cardRender.ts` and `src/desk/graphCanvas.ts`, keeping `CARD.width` only as `nameMeasure`'s fallback size, and make `openNear` measure along both axes. Verify that `grep -n "CARD\." src/desk/sceneItems.ts src/desk/graphCanvas.ts` finds nothing and `npm run test` passes

## 2. The setting

- [x] 2.1 Add `GRAPH_DIRECTIONS` and `graphDirection` (default `"TB"`) to `src/settingsData.ts`, parsed by `parseSettings` and accepted by `changedSetting`. In `src/settings.test.ts`, expect `"TB"` in the defaults, `"TB"` for a file without the key or with `"diagonal"`, and each of the four kept. Verify with `npm run test`
- [x] 2.2 Add the **Graph direction** dropdown to `src/settingDefinitions.ts`, with `graphDirectionOptions()`. Add the keys `setting.graphDirection.name|desc`, `graphDirection.tb|bt|lr|rl`, `overview.direction` and `command.turnGraphTb|Bt|Lr|Rl` to `src/i18n/en.json` and `src/i18n/ru.json`. Extend `src/settings.test.ts` for the definition; `src/i18n/i18n.test.ts` keeps the two languages in step. Verify with `npm run test`

## 3. The board and the canvas

- [x] 3.1 Add `offset` to `beginMotion`/`runMotion` in `src/desk/graphMotion.ts`, shifting every old position by the anchor's displacement. In `src/desk/graphMotion.test.ts`, add a case where every card moves and expect the anchor's card not to animate and the others to start at their shifted places. Verify with `npm run test`
- [x] 3.2 In `src/desk/graphCanvas.ts`, add `selectedId()`, `nearestToCentre()` and `turn(scene, anchor)` as design D5 describes: same zoom, the anchor kept on its screen point or brought to the centre, no glide, motion with the offset. Keep each card drawn before but not after as a moving element removed when the motion ends; with the anchor out of view, centre on it and show the turned graph at once. Add `setDirection` for the button's icon and label, and `menu` and `directionChosen` to `GraphCanvasOptions`, optional until 4.4. Cover them in `src/desk/fileGraphView.test.ts`. Verify with `npm run test`
- [x] 3.3 Give `FileGraphBoard` in `src/desk/fileGraphView.ts` a direction: in `GraphSettings`, as an optional field until task 3.5, and in `setDirection(direction)`. A shown board turns around the selected person, else the focus, else the person nearest the centre, keeping the scope, selection and query and refreshing the search. Update the board's direction before calling `turn`. A `show()` whose direction differs from the held layout's opens with `{ open: around }`. In `src/desk/fileGraphView.test.ts`, expect the anchor in each case, the scope and query kept, no new layout for an unchanged direction, and the first view reported after a turn carrying the new direction. Verify with `npm run test`
- [x] 3.4 Write `direction` beside `view` in `GraphState` and read it in `readGraphState`, a missing one as `"TB"`, passing it through `openingMemory` in `src/desk/deskState.ts`. Drop a saved view whose direction differs from the current one. Extend `src/desk/fileGraphView.test.ts`, `src/desk/deskState.test.ts` and `src/desk/fileViews.test.ts` for a saved view without a direction, one with the same direction and one with another. Verify with `npm run test`
- [x] 3.5 Add `graphDirection()` to `FileViewsHost`, read by `showGraph` into `GraphSettings`, and `setDirection` to `FileViews` in `src/desk/fileViews.ts`, calling `board.setDirection` only when the graph is the shown, displayed mode. Pass `menu` and `directionChosen` through `FileViewsHost` and `FileGraphHost`, optional until 4.4. In `src/desk/fileViews.test.ts`, expect a first show in `"LR"` when the host answers `"LR"`, a shown graph turned at once, and a graph in another mode opened in the new direction when next shown. Verify with `npm run typecheck && npm run test`

## 4. The plugin's edges

- [x] 4.1 In `src/GedcomView.ts`, make `applySettings` skip `refresh()` when only `graphDirection` changed and pass the direction to `views.setDirection` in every case. Implement `menu` with Obsidian's `Menu` (`setChecked`, `showAtPosition` with the button's `ownerDocument`), as `chooseValues` does in `src/desk/DeskViews.ts`. Answer `graphDirection()` from the view's settings. Add `directionChosen` to the plugin in `src/main.ts`, calling `updateSettings({ graphDirection })` and nothing for the current value. Verify with `npm run typecheck`, and by the manual undo-history check in the test plan
- [x] 4.2 Add the Direction button to `zoomControls` in `src/desk/dom.ts` after Fit, with the class `gedcom-fg-direction`. Update the button list expected in `src/desk/fileGraphView.test.ts` (now Zoom out, Zoom in, Fit, Direction). Verify with `npm run test`
- [x] 4.3 Add the four commands `turn-gedcom-graph-tb|bt|lr|rl` to `src/commands.ts`, with `menu: false`, available only in Graph mode and running `host.directionChosen`. Add `directionChosen` to `CommandHost`, to `commandHost()` in `src/main.ts` and to the `host()` stub in `src/commands.test.ts`, and expect the commands offered in Graph mode only, each choosing its direction. Verify with `npm run test`
- [x] 4.4 In `harness/fileGraph.ts` and `harness/fileViews.ts`, take a `direction` mount option, implement `menu` as a list of buttons, and turn from `directionChosen` with `board.setDirection` and `views.setDirection`. Add the four arrow icons to `harness/icons.ts`. Make `GraphSettings.direction`, `menu`, `directionChosen` and `graphDirection` required. Verify with `npm run typecheck`
- [x] 4.5 In the demo vault on Obsidian 1.8.7, check that `getIcon("arrow-down-from-line")` and the other three exist, falling back to the plain arrows if not. Verify by recording the result in the PR's test plan

## 5. Browser specs and documentation

- [x] 5.1 Extend `tests/fileGraph.spec.ts`. Cover:
  - the Direction button after Fit, its label naming *Top to bottom* by default;
  - the menu with the current direction checked;
  - *Left to right*: Eugène's card left of Pierre's, Pierre's above Marie's, cards the same size;
  - eleven lines and no crossing in each direction;
  - a selected Marie's card staying on its screen point through a turn;
  - a graph turned while its tab was in Timeline mode, opened with every card in view;
  - the query kept with «4 matches»;
  - `.gedcom-fg-direction` in the size check of the box's buttons, and hidden on a phone with the search open.

  Verify with `npm run test:browser`
- [x] 5.2 Describe the Direction button, its menu and the **Graph direction** setting in `docs/usage.md`, and mention them in the overview in `README.md`. Verify by reading both

## 6. Verification

- [x] 6.1 Run `npm run openspec:validate`, `npm run check` and `npm run test:browser`, each exiting 0

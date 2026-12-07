## 1. The setting

- [ ] 1.1 Add `graphDirection: Direction` to `GedcomSettings` in `src/settingsData.ts`, default `"TB"`, parsed by `parseSettings` with the default for a missing or unknown value and accepted by `changedSetting`. In `src/settings.test.ts`, expect `"TB"` in the defaults, `"TB"` for a file without the key or with `"diagonal"`, and each of the four kept. Verify with `npm run test`
- [ ] 1.2 Add the **Graph direction** dropdown to `settingDefinitions()` in `src/settingDefinitions.ts`, with a `graphDirectionOptions()` of four labels, and the keys `setting.graphDirection.*` and `graphDirection.tb|bt|lr|rl` in `src/i18n/en.json` and `src/i18n/ru.json`. Extend `src/settings.test.ts` for the definition and rely on `src/i18n/i18n.test.ts` for the parity of the two languages. Verify with `npm run test`
- [ ] 1.3 Add `directionChosen(direction)` to the plugin in `src/main.ts`, calling `updateSettings({ graphDirection })` and doing nothing for the current value, and pass `settings.graphDirection` through `GedcomView.applySettings` to `FileViews` and on to `FileGraphBoard`. Verify with `npm run typecheck`

## 2. Layout in the chosen direction

- [ ] 2.1 Give `layoutGraph`, `layoutFileGraph` and `fileGraphOf` in `src/desk/fileGraph.ts` a `direction` argument passed to `runLayout`, and key the cache on direction and focus. In `src/desk/fileGraph.test.ts`, expect `curie.ged`'s oldest generation in the leftmost column for `"LR"`, the same layout object returned for the same direction and scope, and a different one for another direction. Verify with `npm run test`
- [ ] 2.2 Replace `CARD.width` with the card's own width in `src/desk/sceneItems.ts`, `src/desk/cardRender.ts` (rectangle, name room, text and label positions) and `src/desk/graphCanvas.ts` (centring, nearest card, span). Verify that `grep -n "CARD\." src/desk/sceneItems.ts src/desk/cardRender.ts src/desk/graphCanvas.ts` finds nothing and `npm run test` passes

## 3. Turning the board

- [ ] 3.1 Add `GraphCanvas.nearestToCentre()` in `src/desk/graphCanvas.ts`, returning the id of the drawn card nearest the centre of the view, or `undefined` with none. Cover it in `src/desk/fileGraphView.test.ts`. Verify with `npm run test`
- [ ] 3.2 Add `direction` to `GraphSettings` in `src/desk/fileGraphView.ts`. In `FileGraphBoard.show`, lay out again on a change of direction with the opening `{ centre }` of the selected person, else the scope's focus, else `nearestToCentre()`. Keep the scope, the selection and the open search. In `src/desk/fileGraphView.test.ts`, expect the centre on the selected person, then on the focus with no selection, and no new layout when the direction is unchanged. Verify with `npm run test`
- [ ] 3.3 Write `direction` beside `view` in `GraphState`, and read it in `readGraphState`, a missing one as `"TB"`. Open with `{ saved }` only when it matches the current direction, and otherwise with `{ centre }` around the tab's selection or focus. Extend `src/desk/fileGraphView.test.ts` and `src/desk/fileViews.test.ts` for a saved view without a direction, one with the same direction and one with another. Verify with `npm run test`

## 4. The button, the menu and the commands

- [ ] 4.1 Give `zoomControls` in `src/desk/dom.ts` an optional `direction` action that makes a `gedcom-fg-direction` button after Fit. Have `GraphCanvas` set its icon and `aria-label` from the current direction through `setDirection`, and open a menu of four checked items through a host `menu(items, at)` adapter. Implement the adapter with Obsidian's `Menu` where `setIcon` is provided today (`src/GedcomView.ts`, `src/desk/DeskViews.ts`), and as a plain list in `harness/fileGraph.ts` and `harness/fileViews.ts`. Cover the label and the items in `src/desk/fileGraphView.test.ts`. Verify with `npm run test`
- [ ] 4.2 Size and hide the new button with its neighbours in `styles.css`: one square size, 44 px on a phone, hidden while the search is open on a phone. Verify in `tests/fileGraph.spec.ts` (task 5.1)
- [ ] 4.3 Check in the demo vault on Obsidian 1.8.7 that `getIcon("arrow-down-from-line")` and the other three exist, and fall back to the plain arrows if they do not, as design D5 records. Verify by recording the result in the PR description
- [ ] 4.4 Add the four commands `turn-gedcom-graph-tb|bt|lr|rl` to `src/commands.ts`, with `menu: false`, available only in Graph mode and running `host.directionChosen`, plus their `command.turnGraph*` names in both i18n files. In `src/commands.test.ts`, expect them offered in Graph mode only and each to choose its direction. Verify with `npm run test`

## 5. Browser specs and documentation

- [ ] 5.1 Extend `tests/fileGraph.spec.ts`: the button after Fit, its label naming *Top to bottom* by default; choosing *Left to right* puts Eugène's card left of Pierre's and Pierre's above Marie's at the same card size; eleven lines and no crossing in each direction; a selected Marie centred after a turn; the button's size and its hiding on a phone with the search open. Verify with `npm run test:browser`
- [ ] 5.2 Mention the Direction button and the **Graph direction** setting in `README.md` and in `demo-vault/Start here.md`. Verify by reading both
- [ ] 5.3 On archive, edit the Purpose of `openspec/specs/genealogy-file-graph/spec.md` from "generations from top to bottom" to "generations in the direction the reader chooses". Verify with `npm run openspec:validate`

## 6. Verification

- [ ] 6.1 Run `npm run openspec:validate`, `npm run check` and `npm run test:browser`, each exiting 0

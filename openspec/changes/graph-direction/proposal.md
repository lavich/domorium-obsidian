## Why

The graph of a file always runs its generations from top to bottom. A wide family with few generations fits a screen better turned on its side, a reader of a right-to-left language reads a line of descent the other way, and some readers simply expect ancestors at the bottom, as a tree grows. The family layout has laid a file out in any of four directions since `family-cluster-layout`, but only the API can ask for that, and the graph always asks for top to bottom.

## What Changes

The user's decisions, in their words and by date:

- 2026-12-07, asked how the direction might be changed: «какую-нибудь кнопку или настройку? или может быть кнопка и настройка связаны будут?»
- 2026-12-07: «меню из четырёх направлений, одно общее значение» — a button opens a menu of all four directions, and the button and the setting change one shared value.

The proposed scope:

- A **Direction** button in the graph's floating box, after **Fit**. Its icon shows the current direction. Pressing it opens a menu of four directions — *Top to bottom*, *Bottom to top*, *Left to right*, *Right to left* — with the current one checked.
- A **Graph direction** dropdown in the plugin's settings with the same four choices, defaulting to *Top to bottom*. The button and the dropdown read and write one value, `graphDirection`, saved in the plugin's data. A change from either turns every open graph.
- Four commands in the palette, one for each direction, available while a GEDCOM tab shows its graph. Each can be bound to a hotkey.
- Turning the graph lays it out again in the new direction and keeps the reader's place. The view centres, at a readable size, on the selected person, else on the person whose branch is shown, else on whatever stood at the centre of the view. The cards glide to their new places, as they do when the scope changes, and under the same limits: none for reduced motion, none above 400 cards.
- Everything the graph already does reads along the turned axes. A husband stands before his wife along the generation. Lines turn at right angles between generations. The search steps through matches by generation and then along it.

**This repository or upstream.** This repository: the layout engine, the renderer, the setting and the button are all here. Nothing in the parser or the language service changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `genealogy-file-graph`: a new requirement, *The reader turns the graph*, covers the button and its menu, the setting, the commands, keeping the reader's place and the motion. *Generations run from top to bottom, and couples stand together* becomes *Generations run in the chosen direction, and couples stand together*: top to bottom by default, and its words for up, down, left and right describe that default and read along the turned axes otherwise. *Moving about the graph* adds the Direction button to the floating box. The purpose drops "from top to bottom".

## Non-goals

- A direction per tab or per file. One value serves every graph; a per-tab override can follow later if it is missed.
- Turning the person's tree in the record detail (`genealogy-record-tree`), the timeline or the list.
- Changing how the layout orders, places or routes anything. The family layout already guarantees the same order, crossings and overlaps in all four directions.
- Turning the text on a card. Cards stay upright and the same size in every direction.
- Choosing a default from the app's language, for example right to left for Arabic or Hebrew. The default is top to bottom for everyone.
- The CHANGELOG entry, which the release PR adds.
- Raising `minAppVersion`.

## Impact

- `src/settingsData.ts`: `graphDirection` and its parsing. `src/settingDefinitions.ts`: the dropdown. `src/i18n/en.json`, `src/i18n/ru.json`: the setting, the menu, the button and the commands.
- `src/main.ts`: saving the direction a button or command chose, and passing it to every view.
- `src/GedcomView.ts`, `src/desk/fileViews.ts`, `src/desk/fileGraphView.ts`: passing the direction to the graph, and turning it while keeping the reader's place.
- `src/desk/fileGraph.ts`: the layout asked for in the chosen direction, and cached by direction as well as by scope.
- `src/desk/graphCanvas.ts`, `src/desk/dom.ts`: the Direction button and its menu in the floating box. `src/desk/graphCanvas.ts`, `src/desk/cardRender.ts`, `src/desk/sceneItems.ts`: a card's size taken from `GraphCard`, not from `CARD`.
- `src/commands.ts`: the four commands.
- Tests: `src/settings.test.ts`, `src/desk/fileGraph.test.ts`, `src/desk/fileGraphView.test.ts`, `src/commands.test.ts`, `tests/fileGraph.spec.ts`.

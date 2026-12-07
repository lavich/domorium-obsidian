## Why

The graph of a file always runs its generations from top to bottom. A wide family with few generations fits a screen better turned on its side, a reader of a right-to-left language reads a line of descent the other way, and some readers simply expect ancestors at the bottom, as a tree grows. The family layout has laid a file out in any of four directions since `family-cluster-layout`, but only a caller of the layout engine can ask for that, and the graph always asks for top to bottom.

## What Changes

The user's decisions, in their words and by date:

- 2026-12-07, asked how the direction might be changed: «какую-нибудь кнопку или настройку? или может быть кнопка и настройка связаны будут?»
- 2026-12-07: «меню из четырёх направлений, одно общее значение» — a button opens a menu of all four directions, and the button and the setting change one shared value.

The proposed scope:

- A **Direction** button in the graph's floating box, after **Fit**. Its icon shows the current direction. Pressing it opens a menu of four directions — *Top to bottom*, *Bottom to top*, *Left to right*, *Right to left* — with the current one checked.
- A **Graph direction** dropdown in the plugin's settings with the same four choices, defaulting to *Top to bottom*. The button and the dropdown read and write one value, `graphDirection`, saved in the plugin's data. A change from either turns every open graph.
- Four commands in the palette, one for each direction, available while a GEDCOM tab shows its graph. Each can be bound to a hotkey.
- Turning a graph on screen lays it out again in the new direction and keeps the reader's place. One person anchors the turn: the selected person, else the person whose branch is shown, else whoever stood nearest the centre of the view. The anchor's card stays where it was on the screen, at the same zoom, and the other cards turn around it. The limits are those of a change of scope: no motion for reduced motion, none above 400 cards.
- A graph not on screen at the time — in a tab in another mode, or saved with the workspace — opens in the new direction by the rule for a graph never shown.
- Choosing a direction disturbs nothing else: a tab in Source mode keeps its text, cursor and undo history.
- Everything the graph already does reads along the turned axes. A husband stands before his wife along the generation. Lines turn at right angles between generations. The search steps through matches by generation and then along it.

**This repository or upstream.** This repository: the layout engine, the renderer, the setting and the button are all here. Nothing in the parser or the language service changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `genealogy-file-graph`:
  - A new requirement, *The reader turns the graph*, covers the button and its menu, the setting, the commands, how the spec's words read along turned axes, the anchored turn, and a graph not on screen.
  - *Generations run from top to bottom, and couples stand together* is renamed *Generations run in the chosen direction, and couples stand together*.
  - *Moving about the graph* adds the Direction button to the box, and opens a graph whose direction changed as one never shown.
  - *The graph is a mode of the file's tab* and *A person's card is marked as selected* keep position and zoom only within one direction.
  - *A change of scope moves the cards* refers turning to its own requirement.
  - *Finding a person* steps by generation instead of by rows from top to bottom.
  - The Purpose drops "from top to bottom" when the change is archived.
- `genealogy-view`: *The graph, the timeline and the list draw the tab's own reading of the file* keeps the graph's position and zoom across modes only within one direction.
- `family-cluster-layout`: *The four directions* states what the engine already does: a card comes out of the layout the same size in all four, and the order is the same within the same work cap.

## Non-goals

- A direction per tab or per file. One value serves every graph; a per-tab override can follow later if it is missed.
- Turning the person's tree in the record detail (`genealogy-record-tree`), the timeline or the list.
- Changing how the layout orders, places or routes anything. The family layout already guarantees the same order, crossings and overlaps in all four directions within the same work cap.
- Turning the text on a card. Cards stay upright and the same size in every direction.
- Choosing a default from the app's language, for example right to left for Arabic or Hebrew. The default is top to bottom for everyone.
- The CHANGELOG entry, which the release PR adds.
- Raising `minAppVersion`.

## Impact

- `src/settingsData.ts`: `graphDirection` and its parsing. `src/settingDefinitions.ts`: the dropdown. `src/i18n/en.json`, `src/i18n/ru.json`: the setting, the menu, the button and the commands.
- `src/main.ts`: saving the direction a button or command chose, and `directionChosen` on the command host.
- `src/GedcomView.ts`: `applySettings` stops refreshing the editor when only the direction changed, and an Obsidian `Menu` adapter.
- `src/desk/fileViews.ts`, `src/desk/fileGraphView.ts`, `src/desk/deskState.ts`, `src/desk/graphMotion.ts`: passing the direction down, the anchored turn, and the saved view's direction.
- `src/desk/fileGraph.ts`: the layout asked for in the chosen direction, and cached by direction as well as by scope.
- `src/desk/graphCanvas.ts`, `src/desk/dom.ts`: the Direction button and its menu in the floating box. `src/desk/graphCanvas.ts`, `src/desk/cardRender.ts`, `src/desk/sceneItems.ts`: a card's size taken from `GraphCard`, not from `CARD`.
- `src/commands.ts`: the four commands.
- `harness/fileGraph.ts`, `harness/fileViews.ts`, `harness/icons.ts`: a direction option, a menu and the four icons.
- `docs/usage.md`, `README.md`.
- Tests: `src/settings.test.ts`, `src/desk/fileGraph.test.ts`, `src/desk/graphMotion.test.ts`, `src/desk/fileGraphView.test.ts`, `src/desk/deskState.test.ts`, `src/desk/fileViews.test.ts`, `src/commands.test.ts`, `tests/fileGraph.spec.ts`.

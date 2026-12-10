## Why

The graph of a file is laid out by the family layout alone. A reader who knows the family better than the engine — who wants a brother beside the sister he grew up with, one line of the family kept apart from another, or a person the file does not yet tie to anyone placed where they probably belong — cannot move a card. Whatever arrangement a reader made would have to live somewhere, and the GEDCOM file is the only place the plugin keeps a reader's data about a file; kept there in plain units, another program can draw the same arrangement.

## What Changes

The user's decisions, in their words and by date:

- 2026-12-08, asked how the graph might let a reader place and move cards: «чтобы пользователь сам мог расставлять и двигать ноды», working together with the automatic layout, the turned graph, the branch, and «моим желанием хранить данные только в gedcom файле».
- 2026-12-08: «да, оформи OpenSpec-изменение на первые два этапа» — moving cards, then keeping the arrangement in the file.
- 2026-12-08: «если у человека нет еще связи с деревом, то он может быть в любом поколении - поэтому я хочу отключить все правила которые ограничивают перемещение карточек из-за поколений» — a card is moved freely, into any generation or between generations.
- 2026-12-08: «было бы удобно хранить координаты относительные, в условных единицах, а потом вычислять абсолютные по размерам карточек - и тогда в другой программе это будет доступно» — places in units of card slots and generation steps from a fixed origin.
- 2026-12-08, on the units: «не надо мне шаг поколений учитывать и по горизонтали и вертикали относительные абстрактные координаты, а не шаги поколений пусть будет» — one abstract unit on both axes, with no generation step; a program scales both by one coefficient from its card size.
- 2026-12-08, choosing what the file holds and its form: «Все карточки всегда»; «_POS x y + _VERS».
- 2026-12-08: «можно сделать так, чтобы не было отдельного режима для редактирования? управление как в фигме сделать» — no Arrange mode; with it: on a touch screen «Как в Фигме на iPad» (one finger on a card moves it, on the background moves the graph, two fingers always move the graph); the wheel keeps zooming («Оставить зум»); in a branch a drag on a card moves the graph («Двигает граф»).
- 2026-12-08, after the plan's review: «Стоят на месте, как в Фигме» — moving one card moves no other; and for the rename gap upstream, «Issue upstream + временно в плагине».
- 2026-12-08, on the family node: «может просто узел только двигается без людей?» — a node is dragged on its own; on selecting several cards: a marquee with Shift held on the background («Shift + тянуть фон»), in the next change («Следующим изменением»).
- 2026-12-10, restating the rule: «если у карточки нет координаты, то применять к ней алгоритм и помогать поставить, после чего сохранить координаты, а иначе по выделенным координатам располагать»; asked when the places the algorithm chose are written, «При первом движении»; asked again where they live, «Отдельная запись (как в плане)».

- 2026-12-10, after the format page's review: «По URI, иначе по тегу» — the record is found by the URI its tag is mapped to in `HEAD.SCHMA`, else by the tag `_DMR_LAYOUT`; the plugin writes `_DMR_LAYOUT` for a new record and rewrites an existing one under its own tag.
- 2026-12-10, on the format's address: «да, добавляй /v1» — the URI is `https://domorium.com/gedcom/layout/v1`; a form that changes what an existing line means takes `/v2` and `_VERS 2`, a form that only adds tags keeps both. On more tags now: no — tags are added with the feature that writes them.
- 2026-12-10, on selecting several cards: «групповое выделение надо делать в первой же версии»; «нужна не только рамка, но и при удерживании клавиши модификатора выделить несколько карточек кликом»; on a phone «пока нет» («на мобилке групповое выделение можно не реализовывать если это сейчас сложно»); family nodes follow their spouses; the record card keeps showing the record last chosen.
- 2026-12-10, after trying it: «при повороте Left to Right карточки слишком близко оказываются друг от друга»; asked how to widen them, «Растянуть только по поколениям» — in a graph turned sideways the plugin draws the generation axis with a card's width plus the automatic layout's gap between generations (208 px) and the row axis as before (160 px); the record does not change.
- 2026-12-10, on the numbers: «пусть будут дробные и по умолчанию в каждое целое число может уместиться карточка и еще должно остаться место между карточками … Двигать их можно на 0.1» — a unit is a card and the gap to its neighbour, places are written to a tenth, and a card moves in tenths; the goal, «взять эти универсальные координаты и с помощью коэффициентов использовать в другом просмотрщике».

The proposed scope:

- **Moving a card.** In the graph of the whole file, a drag that begins on a person's card — mouse, pen or one finger — moves that card freely, into any generation or between them. Only that card moves; its family's node and lines follow it. Escape puts it back. A press that does not move is a click or a tap, as now.
- **Selecting several cards and moving them together.** With a mouse or a pen in the graph of the whole file: Shift or Mod and a click adds a card to the selection or takes it out; a drag with Shift held that begins on the background draws a marquee whose cards join the selection; Escape, a plain click or a click on the background clears it. A drag on a selected card moves them all by one offset, a whole number of tenths, so their distances are kept; the arrow keys move them all; a family node with a place of its own moves with them when all its spouses (or its lone parent) are in the selection. One group move is one change of the file and one undo step. Not on a touch screen in this version.
- **Moving a family node.** A drag on a family's node moves the node alone; its place is written. Its menu puts it back between the spouses.
- **Moving the graph.** A drag on the background, two fingers anywhere, the middle mouse button or Space held anywhere, and in a branch a drag on a card. The wheel and the trackpad behave as now.
- **The keyboard.** Arrow keys move a focused card a tenth of a unit, Shift a whole one, written as one move after 700 ms without a key.
- **Reset.** A secondary click or a long press on the canvas opens the graph's menu with **Reset arrangement**, also a command.
- **The record.** The first move writes the place of every card as the graph shows it, so nothing else moves, into one record of the plugin's own:
  ```
  0 @DMR_LAYOUT@ _DMR_LAYOUT
  1 _VERS 1
  1 _CARD @I12@
  2 _POS 3.3 -1.5
  1 _FAM @F3@
  2 _POS 1.5 0.5
  ```
  `x` runs along the generations and `y` across them, both in one abstract unit so the picture keeps its proportions — this plugin takes a card's width and the gap to its neighbour as 1, so cards at `1 1`, `2 1` and `3 1` stand side by side with a gap between them — and to a tenth of it, from an origin the first write puts at the centre of the card the graph is laid out around and no later move shifts; the direction is not written. A `_FAM` is written only for a node the reader moved. Another program draws the same arrangement by multiplying both by one coefficient from its own card size. In a 7.0 file the tag is declared in `HEAD.SCHMA`.
- **An arranged file is drawn from its places.** Each written card stands at its `_POS`, wherever that is, and nothing moves it — not an edit, a branch or turning the graph. A person added since stands beside a placed spouse or near their parents, clear of the others, and the next write records them where they stand. A card keeps its point on the screen across a move, a write and an edit. Family nodes stand at their place or between their spouses, and lines run at right angles from a family to each child wherever the cards stand. A branch shows its cards at their places.
- **Writes.** Each move, keyboard burst and reset is one change of the text with its own undo step. A card whose place did not change keeps its lines, so a move changes one line. A write against a changed text is composed again; one still refused keeps the arrangement for the session with a notice. A rename rewrites `_CARD` and `_FAM` in the same change, until lavich/domorium#594 is fixed.
- **Hidden from the reader.** The record is not offered as a record: not in the list, *Go to record*, link suggestions, copy-link commands, embeds or previews, and the cursor on its lines selects nothing.

**This repository or upstream.** This repository: the graph, its drawing of an arranged file, the read model and the edit path are all here, and the plugin writes its own record as text. The automatic layout (`family-cluster-layout`) does not change. Upstream, filed with the user's permission: [lavich/domorium#594](https://github.com/lavich/domorium/issues/594), references and rename skip a pointer inside an extension structure, worked around here until it ships; [#595](https://github.com/lavich/domorium/issues/595), `addStructure` adds under the trailer, which this change avoids by writing the record as text.

## Capabilities

### New Capabilities

- `genealogy-graph-arrangement`: the layout record — its form, the places as another program reads them, where and how it is written, the first move, drawing an arranged file and placing people added since, nodes (placed or between spouses) and lines of an arranged file, a branch, undo, rename, a refused write, reset, and keeping the record from the reader.

### Modified Capabilities

- `genealogy-file-graph`: a new requirement, *The reader moves the cards*, nodes included; *Moving about the graph* points to it for which drags move the graph, and opens an arranged file at its first card by place; *The graph is a mode of the file's tab* lets the graph write a move; *The graph on a phone* gives one finger on a card or node of the whole file to moving it; *A branch scope shows one person's ancestors and descendants* shows an arranged branch at its places, gaps included; *Finding a person* steps through an arranged file by place; *A change of scope moves the cards*, *Generations run in the chosen direction, and couples stand together* and *Lines run from a family to each child, crossing as little as possible* give way to the arrangement in an arranged file; *A card or a node selects a record* orders an arranged file's cards by place, and activates with Space only when the graph was not dragged while it was held.
- `genealogy-view`: *Nothing a reader does in a tab or the card writes to the file* gains its exceptions: what the record card writes, as `genealogy-record-edit` says, and a card the reader moves.
- `genealogy-read-model`: *The media, notes, repositories and other records a document declares* leaves the layout record out.
- `genealogy-list`: *Other records* leaves the layout record out.

## Non-goals

- Selecting several cards on a touch screen, and selecting by kinship (ancestors, descendants). Alignment guides and a grid.
- Several named arrangements of one file, or an arrangement per branch.
- Reordering children or marriages by dragging, which would be an edit of the records.
- Arranging the person's tree in the record detail, the timeline or the list.
- Tidying an arranged file automatically. **Reset arrangement** returns it to the automatic layout.
- The page at `https://domorium.com/gedcom/layout/v1` that describes the form for other programs. It belongs to the site in lavich/domorium and is its own PR there, published before the release that writes the record.
- The positions of family nodes and lines in the record. A reading program routes its own lines between the cards.
- The CHANGELOG entry, which the release PR adds.
- Raising `minAppVersion`.

## Impact

- `src/desk/graphInput.ts`, `src/desk/graphCanvas.ts`: a card drag with its own pointer capture beside the pan; the middle button and Space; Escape; the arrow keys; the menu on a secondary click or long press; Space activating a card only when the graph was not dragged.
- A new `src/desk/arrangement.ts`: reading the record, converting places to and from pixels in each direction, composing the edits that write and reset it, and the rename edits.
- A new `src/desk/arrangedLayout.ts`: an arranged file's layout — cards at their places, people added since placed beside their relatives, nodes between spouses and lines at right angles — producing the same `FileGraphLayout` the renderer draws.
- `src/desk/fileGraph.ts`, `src/desk/fileGraphView.ts`, `src/desk/fileViews.ts`: the arrangement reaching the board from the index, the write leaving it through the hosts, the cache keyed by it, the drawn layout kept across the write.
- `src/genealogy/build.ts`, `src/genealogy/types.ts`: the record read in `buildIndex`, exposed on the index, and left out of `declared` and the other records.
- `src/GedcomView.ts`, `src/commands.ts`, `src/main.ts`, `src/notes/`: the write through the tab's editor in its own history step, recomposed once against a changed text, the notice, the rename wrapper, the **Reset arrangement** command, and the record left out of `records()` (*Go to record*, the record at the cursor, copy-link commands), link suggestions, embeds and previews.
- `src/i18n/en.json`, `src/i18n/ru.json`: the menu item, the command, the notice and the announcement of a move.
- `harness/`, `tests/fileGraph.spec.ts`: a text tab the harness writes to; the specs that expect a drag on a card to move the graph.
- `docs/design/upstream-issue-drafts.md`: the two issues, filed.

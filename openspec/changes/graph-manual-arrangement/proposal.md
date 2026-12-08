## Why

The graph of a file is laid out by the family layout alone. A reader who knows the family better than the engine — who wants a brother beside the sister he grew up with, or one line of the family kept apart from another — cannot move a card. The engine has taken pinned cards and the positions of an earlier layout since `family-cluster-layout`, but nothing in the graph asks for either. And whatever arrangement a reader made would have to live somewhere: the GEDCOM file is the only place the plugin keeps a reader's data about a file.

## What Changes

The user's decisions, in their words and by date:

- 2026-12-08, asked how the graph might let a reader place and move cards: «чтобы пользователь сам мог расставлять и двигать ноды», working together with the automatic layout, the turned graph, the branch, and «моим желанием хранить данные только в gedcom файле».
- 2026-12-08: «да, оформи OpenSpec-изменение на первые два этапа» — moving and pinning cards, then keeping the arrangement in the file.
- 2026-12-08: «Режим „Расстановка“» — a card is moved only in an Arrange mode the reader turns on; outside it a drag moves the graph, as now.
- 2026-12-08: «если у человека нет еще связи с деревом, то он может быть в любом поколении - поэтому я хочу отключить все правила которые ограничивают перемещение карточек из-за поколений» — a card is moved freely, into any generation or between generations.
- 2026-12-08: «было бы удобно хранить координаты относительные, в условных единицах, а потом вычислять абсолютные по размерам карточек - и тогда в другой программе это будет доступно» — the places are kept in units of card slots and generation steps from the root's card, so that another program computes its own from its card sizes.
- 2026-12-08, choosing between the pinned cards alone and every card: «Все карточки всегда»; and for the form: «_POS x y + _VERS».

The proposed scope:

- An **Arrange** button in the graph's floating box, after **Direction**, turns Arrange mode on and off. In Arrange mode a card is dragged freely, into any generation or between generations; the background still moves the graph. Outside Arrange mode nothing changes.
- A card is pinned where it is dropped, the spouses it stands beside with it, and the rest of the graph is laid out again around the pinned cards, keeping the order of generations for every card not pinned; a line still joins a card moved out of its generation to its family, moving with the motion a change of scope uses. A pinned card shows a pin mark in Arrange mode; pressing the mark unpins it. **Reset arrangement**, in the Arrange button's menu and as a command, unpins every card.
- In Arrange mode a card with the keyboard focus is moved with the four arrow keys, so arranging is reachable without a pointer.
- The arrangement is written into the GEDCOM file as one record of the plugin's own, `0 @DMR_LAYOUT@ _DMR_LAYOUT`: the version of its form (`_VERS 1`), the person the whole file is laid out around (`_ROOT`), and a `_CARD` for every person the graph shows, with the centre of the card (`_POS x y`) and `_PIN Y` where the reader pinned it. `x` runs along a generation in card slots and `y` across the generations in generation steps, from the centre of the root's card; the direction is not written. Another program draws the same arrangement by multiplying by its own card sizes, without this plugin's layout. In a GEDCOM 7 file the tag is declared in `HEAD.SCHMA`; a 5.5.1 file needs no declaration.
- The record is written on each drop and unpin, and on nothing else; a card whose place did not change keeps its lines, so a drop changes only the lines of the cards that moved. The unpinned places pull the next layout softly, so the graph opens as it was written.
- Each drop, unpin or reset is one change of the tab's text, undone by one undo in Source. A pin of a person no longer in the file is skipped when read and left out of the next write. Where the tab cannot write, the arrangement holds for the session and the reader is told it was not saved.
- The whole file is laid out around the record's root while the record names a person of the file. A branch is laid out as now, pulled softly toward the positions of the whole file; dragging is not offered in a branch.
- Moving a card never changes the order of `CHIL`, `FAMS` or any other line of a record.
- The layout record is not listed among the file's other records, and nothing offers it as a record to select.

**This repository or upstream.** This repository: the layout engine — which gains pins at a position of the caller's own, exempt from the order of generations, and lines that reach a card off its generation — the graph, the read model and the edit path are all here. The plugin writes its own record and the `SCHMA` line as text; nothing in the parser or the language service changes. The validator already accepts an extension record declared in `HEAD.SCHMA` without a warning, and leaves its subtree unvalidated (ADR 0008 in lavich/domorium).

## Capabilities

### New Capabilities

- `genealogy-graph-arrangement`: the layout record — its form, the places as another program reads them, where and how it is written, how it is read and applied to the whole file and to a branch, a stale pin, a file that cannot be written, undo, and reset.

### Modified Capabilities

- `family-cluster-layout`: a card pinned at a position of the caller's own stands there whatever its generation, exempt from the order of generations (*The layout is optimised by weighted terms*, *The layout is deterministic and stable*), and a line still reaches it (*The lines keep what the file says*).
- `genealogy-file-graph`:
  - A new requirement, *The reader arranges the cards*, covers Arrange mode, the button, the drag along a generation, the pin mark, unpinning, reset, the keyboard, a branch, and the motion.
  - *Moving about the graph* keeps a drag that begins on a card moving the graph outside Arrange mode, and adds the Arrange button to the box.
- `genealogy-view`: *Nothing a reader does in a tab or the card writes to the file* gains its exceptions: what the record card writes, as `genealogy-record-edit` says, and the layout record arranging the graph writes.
- `genealogy-list`: a new requirement, *The layout record is not a record of the file's own to the reader*, keeps it out of the Other kind and out of everything that offers a record to select.

## Non-goals

- Moving a whole family, several cards at once, alignment guides or a grid.
- Several named arrangements of one file, or an arrangement per branch.
- Choosing the person the whole file is laid out around from the graph. The root is the one the graph already uses when the first card is pinned.
- Reordering children or marriages by dragging, which would be an edit of the records rather than of the arrangement.
- Arranging the person's tree in the record detail, the timeline or the list.
- The page at the extension's URI, `https://domorium.com/gedcom/layout`, that describes the form for other programs. It belongs to the site in lavich/domorium and is its own PR there, to be published before the release that writes the record.
- The positions of family nodes and lines. A reading program routes its own lines between the cards.
- The CHANGELOG entry, which the release PR adds.
- Raising `minAppVersion`.

## Impact

- `src/desk/graphCanvas.ts`, `src/desk/graphInput.ts`, `src/desk/dom.ts`: the Arrange button and its menu, dragging a card, the pin mark, the arrow keys.
- `src/desk/familyLayout/engine.ts`, `macro.ts`, `routing.ts`, `types.ts`: pins at a position along and across the generations, kept clear of the other cards, and lines routed to a card off its generation.
- `src/desk/fileGraph.ts`, `src/desk/fileGraphView.ts`: the layout asked for with the root, the pinned cards and their positions; the branch pulled toward the whole file; the cache keyed by the arrangement.
- `src/desk/graphMotion.ts`: the cards moving after a drop, an unpin or a reset.
- A new `src/desk/arrangement.ts`: reading the layout record from the text, converting offsets to and from positions in each direction, and composing the edit that writes it.
- `src/genealogy/build.ts`: the layout record left out of the other records.
- `src/GedcomView.ts`, `src/commands.ts`, `src/main.ts`: the write through the tab's edit target, the notice where it fails, the **Reset arrangement** command.
- `src/i18n/en.json`, `src/i18n/ru.json`: the button, the menu, the mark, the command and the notice.

## Context

See proposal.md for why. What the code offers today:

- The whole file is laid out by the family layout around `model.rows[0]` (`src/desk/familyLayout/rootAnalysis.ts:190`), and `rows` starts with the oldest generation (`src/desk/fileTimeline.ts:290-320`): in `curie.ged` an ancestor, not Marie. `graphInputOf` (`src/desk/fileGraph.ts:28`) uses `focus` both to choose the root and to cut the input to a branch. `fileGraphOf` (`src/desk/fileGraph.ts:76-84`) caches four layouts per model, keyed by direction and branch.
- The renderer draws a `FileGraphLayout` and reads only its `cards`, `card`, `nodes`, `lines`, `width`, `height` and `focus` (`src/desk/familyLayout/types.ts:46-250`); the rest (`bands`, `rows`, `lanes`, `layerOf`, `energy`) can be filled trivially. It assumes cards lie between `0` and `width`/`height`: `fit` centres on that box (`src/desk/graphCanvas.ts:620-646`) and `orient` flips with `along - y` (`src/desk/familyLayout/direction.ts:13-19`). The search steps in `layout.cards` order (`graphCanvas.ts:566`), and a graph opens around the first card of the top row (`graphCanvas.ts:705`).
- The geometry's `pitch` is a card's extent along a row plus `nodeSpacing`: 160 pixels from top to bottom (`src/desk/familyLayout/types.ts:273-292`). The record's unit is that top-to-bottom `pitch`, on both axes and in every direction.
- The board receives only a `FileTimeline` (`src/desk/fileGraphView.ts:92`), built by `fileTimelineOf(index)` in `src/desk/fileViews.ts:195,212,265`; neither has the text or a way to write.
- `GraphInput` (`src/desk/graphInput.ts`) captures the pointer on the canvas and pans; `pressed()` ignores every button but the primary (`graphInput.ts:79`). Space and Enter activate a focused card on keydown (`src/desk/graphCanvas.ts:934-943`). On touch a card is armed by a first tap and activated by a second (`graphCanvas.ts:991-1003`).
- The view writes a `WorkspaceEdit` through `applyWorkspaceEdit` of `@domorium/codemirror` (`src/GedcomView.ts:663-666`), which dispatches with `userEvent: "input.gedcom"`; CodeMirror joins only `input.type` and `delete` events (`node_modules/@codemirror/commands/dist/index.js:471,485`), so each such dispatch is already its own undo step. Undo outside Source comes from `undo-redo-everywhere`, which archives first. The package exports `toCodeMirrorChanges` (`node_modules/@domorium/codemirror/dist/service.d.ts:18`), so the plugin can dispatch the changes itself. `renameReference` is called from `GedcomView.ts:659`.
- The lockfile pins `@domorium/language-service` 2.4.0 and `@domorium/validator` 2.3.0 (`package-lock.json:241-252`); the validator is not a direct dependency. Probed on 2.4.0/2.3.0 and on 2.4.1/2.4.0: a 7.0 file with the record and its `SCHMA` declaration has no diagnostic, and without the declaration gets `VAL008`; a 5.5.1 file with the record has none, and with a `SCHMA` gets `VAL001`; a file with no version is read as 7.0 with `VAL012` and gets no `VAL008`. `getReferences` and `rename` skip pointers under an extension tag (lavich/domorium#594).
- The read model lists every record with an identifier that is not `INDI`, `FAM`, `SOUR` or `TRLR` among the other records (`src/genealogy/build.ts:51,126`), and puts every identifier in `declared` (`build.ts:121-123`). *Go to record*, the record at the cursor and the copy-link commands read `view.records()`, which is `recordEntries` over the language service's document symbols, not the index (`src/GedcomView.ts:400-412`, `src/commands.ts:99-110,139-158`). The notes' index, suggestions, embeds and previews (`src/notes/`) reach records by identifier.

## Goals / Non-Goals

**Goals:**

- One representation of an arrangement — places in one abstract unit on both axes from a fixed origin — used by the drag, the drawing and the record alike, converted to pixels only at the edges, per direction.
- An arranged file is drawn without the family layout's optimiser: deterministic, the same on every device, cheap at size.
- A move is one change of the text, in its own undo step, whose diff is the lines of the cards that moved.

**Non-Goals:**

- Changing the family layout. It keeps laying out a file with no record, and the whole file at the first move.
- A general GEDCOM writer. The plugin writes only its own record and one `SCHMA` line.

## Decisions

### Moving one card moves nothing else; the origin never moves

The user chose the Figma model after the review: moving a card leaves every other card where it is. So an arranged file is not laid out by the engine at all; the record is the layout. The alternative — every written place a soft pull and the engine reflowing around pinned cards — cannot hold places still: the pull is weak (`types.ts:132`), the optimiser stops on a clock, and two devices would write different places, rewriting hundreds of lines per move and conflicting in sync.

The places share an origin that the first write puts at the centre of the card the whole file is laid out around and that nothing moves afterwards. A `_ROOT` was dropped: tying the origin to a card would make moving that card, or deleting that person, shift or lose every place.

### An arranged file has a layout of its own

`src/desk/arrangedLayout.ts` builds a `FileGraphLayout` from the model, the record and a direction, without `runLayout`:

1. **Cards with a place** stand at `x × U`, `y × U` from the origin, in the top-to-bottom frame, where `U` is the top-to-bottom `pitch`, 160 pixels, in every direction: turning is then a pure turn of the picture. The whole layout is then shifted so that every card lies between `0` and `width`/`height`, as the renderer and `orient` (`familyLayout/direction.ts:9`) expect, and the layout reports where the origin landed (`origin: Point`) after `orient`.
2. **Cards without a place**, in the file's order, always among the whole file's cards, so a branch places them where the whole file does: beside a placed spouse, on the side away from their other spouses; else level with the nearest placed card of their generation, at the point nearest the midpoint of their parents' cards; else nearest their children; else after the last card of their generation. A candidate is moved along the row by whole units, alternating sides, until it overlaps no card. Deterministic by construction.
3. **Nodes** stand at their `_FAM` place where they have one, else halfway between the facing edges of the two spouses' cards; joins are one or two right-angled stretches to each. All nodes get `kind: "pair"`; the engine's `below` and `across` do not apply.
4. **Lines** from a node (or a lone parent's card) to each child: leave the node toward the child's side, run along a channel halfway between the node and the child, and enter the child's facing edge. Children on the same side share the trunk up to the channel. Among the L and Z shapes that do this, choose the one that crosses fewest cards, tested against the cards' boxes. Each line keeps its family, child and kind, so the renderer's styles apply unchanged.

The automatic layout's guarantees — generations in rows, lanes, no overlap — are not claimed for an arranged file; the graph spec's requirements say so. `layout.cards` is sorted by place, across the generations then along them, so the search, keyboard order and opening follow places with no change to the canvas.

*Alternative:* feed every place to the engine as a hard pin. Rejected: the engine orders and resolves collisions per row (`engine.ts:134-147`, `micro.ts:179-190`) before cards are placed, so pins at free positions would need it rebuilt, for no gain once nothing reflows.

### The first move freezes the picture the reader sees

On the first drop in a file with no record, the board takes the whole file's current layout, converts every card's centre to a place relative to the centre of the root's card (`rows[0]`, the root the layout used), sets the dropped card's or node's place, and writes them all. Each card snaps to its place rounded to a tenth, at most 8 pixels away, and no other moves; the lines and nodes switch to the arranged drawing. The whole-file layout is already held when the graph shows the whole file; in a branch no card can be moved, so a first move never needs a layout the board does not have.

Every later write also writes each card the arranged layout placed itself, at its drawn place, so a move cannot shift a card the reader did not touch by changing which spots are free.

### Places are converted at the edges

`src/desk/arrangement.ts` exports `placeOf(point, geometry, direction)` and `pointOf(place, geometry, direction)`: the inverse of `orient` then a division by `U` on both axes, and back. A drop converts the card's centre on release and snaps the card to the place rounded to a tenth at once, so the write never moves it; drawing converts each place.

### Reading and writing the record

`src/desk/arrangement.ts`, pure and without DOM:

- `readArrangement(text, symbols)` finds the first `_DMR_LAYOUT` record among the document's top-level symbols and reads its lines: `_VERS` (a record of another version is returned as foreign and never written), each `_CARD` and `_FAM` with its `_POS`, and the line ranges of each, keeping unknown lines: those of the record with the record, and those under a `_CARD` or `_FAM` with that element, so that an edit rewrites only a `_POS` line, inserts a new element with no extra lines, and removes an element together with whatever stands under it.
- `arrangementEdit(text, current, next, eol)` composes a `WorkspaceEdit`: for an existing record, one text edit per card whose `_POS` text changed, one insertion per new card at its place in the file's order of people, and removals for cards of people gone; for a new record, one insertion before `0 TRLR` or at the end, and in a file whose `GEDC.VERS` starts with `7`, a `2 TAG` line at the end of `HEAD.SCHMA` or `1 SCHMA` with it at the end of `HEAD`. Numbers have at most one decimal and never `-0`. The line terminator is the document's.
- `resetEdit(text, current)` removes the record, its declaration where no other layout record remains, and an emptied `SCHMA`.
- `renameEdits(current, from, to)` returns the edits that rewrite the `_CARD` or `_FAM` naming `from`.

The check that a write adds no diagnostic is a test against the plugin's own `GedcomLanguageService` (a dependency), not a runtime step: the record is fixed text, and a runtime check would cost a second parse per move.

### The arrangement travels with the index

`buildIndex` (`src/genealogy/build.ts`) reads the record during its pass over top-level symbols and puts it on the index as `arrangement`, and leaves the record out of `declared`, the other records and the counts of who points at whom. `fileTimelineOf` carries it to the model the board receives. `FileGraphHost` and `FileViewsHost` gain `arrange(next, previous)` and `resetArrangement()`, implemented by the view; the board calls them and is told whether the write was applied.

### Writes are their own history step

The view writes an arrangement edit by converting it with `toCodeMirrorChanges` and dispatching it itself with `userEvent: "input.gedcom"`, which CodeMirror never joins, so each move and each reset is one undo step however soon it follows another. When the version is stale, the board's intended places are composed again against the current text — the edit rewrites lines by person, so it does not depend on the old text — and applied once more; only a second refusal falls back to the session arrangement, which is then kept until the layout record itself changes or the tab closes.

### Cards keep their screen point across relayouts

A write, an edit or a move past the current bounds makes a new arranged layout whose shift to non-negative coordinates may differ from the last. The board compares the new layout's `origin` with the old one's and moves the view by the difference, in the same frame, so every card keeps its point on the screen. Lines and nodes are recomputed; with the card already snapped to its rounded place, nothing visibly moves.

During a drag, the board recomputes the joins and lines of the families the dragged card or node belongs to on each frame, from `arrangedLayout`'s node and line functions, and redraws those elements only.

### A branch uses the places directly

A branch of an arranged file is drawn by `arrangedLayout` from the record, restricted to the branch's people, with the people who have no place placed among the whole file's cards. The family layout is never run for it, which keeps the 500-person rule of opening on a branch (`fileTimeline.ts:77,547-553`) cheap.

### The pointer and the keyboard

`GraphInput` asks its host `grab(event)` on a press. The canvas answers with a person's id when the press is with the primary button, pen or a single touch on a card, the graph shows the whole file, and Space is not held. A grab captures the pointer on the card's element, moves the card's element by a transform while dragging, and calls `drop(id, centre)` or, on Escape, `cancel(id)`. Below the existing `DRAG` threshold a grab ends as the click or the tap it was, the two-tap model on touch included. The middle button (with `preventDefault` against autoscroll) and Space held start a pan wherever they press; Space is tracked by a keydown and keyup listener on the canvas's window while the pointer is over the canvas, so it works without the canvas having the focus. A second touch during a grab cancels it and turns into the pinch. A secondary click and a long press without movement open the graph's menu through the host's `menu` — on a node, its own menu with **Put the node back between the spouses**. A press on a node grabs it the way a press on a card does.

Space activates a focused card on keyup, and only if no drag happened while it was held; it is ignored when the target is the search field. Arrow keys on a focused person's card move it by a tenth of a unit, a whole one with Shift, and the board writes one move 700 ms after the last key; an `aria-live` region announces the move.

### The record hidden from the reader

Left out in `buildIndex`, it disappears from the list and from the cursor's selection in Genealogy modes. `recordEntries` in `GedcomView` skips `_DMR_LAYOUT`, which takes it out of `view.records()` — *Go to record*, the record at the cursor and the copy-link commands. `src/notes/recordIndex.ts` skips the tag, which keeps it out of link suggestions, embeds and previews. `src/api.ts` `parse`/`read` return the language service's own reading and still show the record: that is the file as it is, and is left so.

### Rename keeps the places

The view's `renameReference` (`GedcomView.ts:659`) asks the language service for the rename edit, appends those `renameEdits` whose range the service's edit does not already cover, and dispatches both as one change. `toCodeMirrorChanges` returns `null` on overlapping ranges, so the filter is what keeps the rename working once lavich/domorium#594 ships; the wrapper is removed after that upgrade.

### Selecting several cards

The selection lives in the board, apart from the selected record (`TabModes`), and is cleared by a plain click, Escape, a turn, a branch, a mode or file change. `GraphInput` reports Shift and Mod on a press: Shift or Mod with a click toggles a card; Shift on the background starts a marquee instead of a pan, drawn as a rectangle in screen space and resolved against the cards' boxes on release. A grab on a selected card grabs the whole selection: the drag offset is snapped to tenths once and applied to every member, so their distances are kept exactly; nodes with a `_FAM` place move along when every spouse (or the lone parent) is selected; the preview reroutes the families of all members. The drop calls `arrange` once with every member's new place, so the edit — composed per card as before — is one change and one undo step. A touch press never selects.

## Risks / Trade-offs

- [One finger on a card moves it on a phone, where cards fill the screen, so a pan aimed badly writes the file] → the user chose this; the threshold, one undo per move, and two fingers always panning limit the harm. Revisit if it bites on the demo vault on a phone.
- [Screen-reader focus modes pass arrow keys through, so a reader can move a card without meaning to] → the 700 ms batch makes it one undo, and the live region says it happened.
- [In a graph turned sideways a card lies across the generations, so one unit on both axes left 36 px between generations] → the user's decision, 2026-12-10: turned sideways, the plugin draws `y` with a unit of a card's width plus the automatic layout's row gap (124 + 84 = 208 px) and `x` with the top-to-bottom unit (160 px); `placeOf`/`pointOf` take the unit per axis from the direction, and the record is unchanged. Cards placed close in one direction can still overlap in another where the row axis is the short one; the reader arranges in the direction they use.
- [Another program with relatively taller cards can overlap rows when it scales by its card width] → the program chooses its coefficient; the spec fixes only that both axes share it.
- [Two lines per person makes the record long: 20 000 lines for 10 000 people] → a move writes one line; reading is one pass with the index; check the time on the generated large file.
- [Another program may strip the record on import and export] → nothing in the file depends on it; the graph falls back to the automatic layout.
- [Lines in an arranged file can cross cards the reader packed tightly] → the router picks the shape with fewest crossings; the spec promises no more.
- [The rename workaround duplicates the edit once #594 ships, and overlapping ranges make `toCodeMirrorChanges` return `null`] → the wrapper drops its own edits whose ranges the service's edit covers; a test simulates the fixed service.
- [Unplaced cards in a branch are placed among the whole file's cards, which costs reading every person's place] → no family layout runs; reading the places is one pass over the record.

## Migration Plan

Nothing to migrate: a file with no `_DMR_LAYOUT` record behaves as today, except that a drag on a card in the whole file now moves it. Rolling back the plugin leaves the record in the file, listed among the other records by the older version and otherwise inert. **Reset arrangement** removes it.

## Open Questions

- The text of the page at `https://domorium.com/gedcom/layout/v1`, in lavich/domorium. The spec fixes what it must say; it is a separate PR there.

## Implementation

Deviations from the design, and what was measured while implementing.

- **Measurements (3.4).** `arrangedLayout` on the generated file (`tests/generated.ts`), with the places taken from the automatic layout, drawn from top to bottom, on an M-series laptop: 1 000 people 24 ms all placed and 19 ms with a tenth unplaced; 5 000 people 98 ms and 89 ms; 10 000 people 243 ms and 228 ms. The automatic layout of the same 10 000 people takes some 4 s. The bounds in `src/desk/arrangedLayout.test.ts` are 500 ms and 2 000 ms.
- **The reader and the writers.** `readArrangement(symbols)` takes only the symbols and keeps line numbers; the writers take the text and the version: `arrangementEdit(text, version, current, next)`, `resetEdit(text, version, current)`, `renameEdits(text, current, from, to)`. They compose edits with `\n`, and `toCodeMirrorChanges` turns them to the document's own line terminator, so there is no `eol` parameter. `placeOf` and `pointOf` take the layout's `origin` and the direction rather than a geometry.
- **A record of a version not known.** It is read as `foreign` with no places and the graph draws the file as one with no record; a record with no `_VERS` is foreign too. Nothing writes to it.
- **Lines.** Besides the L and Z shapes of the design, a line whose shapes all pass through a card is routed round the cards by a search over the lines through their edges (`detour` in `src/desk/arrangedRoutes.ts`), as long as fewer than 60 cards stand near it; its trunk is then not shared with its siblings. A family's spouses count as cards a line must avoid, so a line never leaves a node sideways through a spouse.
- **The host.** `FileGraphHost.arrange(next)` and `resetArrangement()` take no `previous`: the view composes the edit against the text as it stands when it writes (`GedcomView.arrange`), so the recomposition after a changed text the design describes happens on the first attempt, and a refusal is final. The board keeps the places it draws from in `local`: a keyboard burst not yet written, the places just written until the model catches up, and, after a refused write, the session arrangement, dropped when the file's record changes.
- **Dragging.** While a card or node is dragged the board lays the whole file out again with `arrangedLayout` on each pointer move and redraws only the nodes and lines of the families concerned, translated by the difference of the origins; files of more than 3 000 people get no preview, and their lines follow on the drop.
- **Escape and the menu.** Escape is read on the window while a card is held. The graph's menu opens at the pointer, so the host's `menu` takes a point as well as an element.
- **A record of another version.** The graph moves nothing in such a file: the drag, the arrow keys and the menu are off.
- **Undo.** The writes dispatch with `userEvent: "input.gedcom"` through `applyWorkspaceEdit`; `src/editor/history.test.ts` checks two writes in a row undo one at a time.
- **Not exercised here.** The cursor on the layout record in Source (`sourceRecordAtCursor`) and the rename wrapper in the view have no test beyond the pure parts; they want a look in Obsidian.
- **Measurements after the review.** Turned to run sideways, 3 000 people take 36 ms all placed (before the channel of a line between rows was taken from the parents' lower edge, most lines of a turned graph fell to the search for a way round and took 0.8 s). Ten thousand people of whom one has a place take about 2 s, most of it in routing lines round the cards a pile of unplaced people makes; a layout makes at most 150 such searches, each over fewer than 30 cards, and the lines past that keep their shape. During a drag only the families of the grabbed card or node are routed, once a frame.
- **Placement of a person added since** reads each generation from a sorted index and keeps a step hint per spot, so it no longer copies a row for each person; its clearance is measured with the card's top-to-bottom size in every direction, so the same file gives the same places in all four.
- **The record is found by its URI** (2026-12-10): `layoutTags(symbols)` gives the tags `HEAD.SCHMA` maps to `https://domorium.com/gedcom/layout/v1`, else `_DMR_LAYOUT`; `readArrangement` takes the first record with an identifier under one of them and keeps its tag, writes rewrite it under that tag, a new record is written as `_DMR_LAYOUT`, reset removes the declaration of the record's tag, and the list, the counts, *Go to record*, the cursor and the previews leave out every record under those tags. A 7.0 record under `_DMR_LAYOUT` whose declaration is missing gets it at the next write.
- **The long-press menu** opens after the click that follows the lifted finger (or 400 ms after the lift where none comes), because that click lands under the finger, where the menu is, and chose its first item. A press is asked first whether it has a menu, so a press with none keeps panning or dragging. A native `contextmenu` while a touch is down is held to the lift as well.
- **Undo and the places the board holds.** A model that arrives after a write (not a refused one) replaces the places the board drew from, so an undo within the tab's debounce shows the text it brought back; a burst of arrow keys is written before an undo, a redo or the closing of the file. The harness delivers the model of a write 300 ms later and has its own undo and redo, as the tab does.
- **Drawing again.** A scene that draws the same picture as the one shown changes nothing in the DOM; a changed scene keeps the element of each card whose content and size are unchanged and moves it, so its classes and the light on the rest carry over, and the card elements are removed with `refocusing` set so the light is not dropped through the focus leaving.
- **Duplicates and the rest.** A later `_CARD` or `_FAM` for the same person or family is removed by the next write. A record of another version gets the plain rename. Reset has a notice of its own. The preview of a drag is made once a frame.
- **Selecting several cards.** The canvas owns the set and draws its marks, count and marquee, and tells the board (`grouped`) which cards it holds; the board reads it when a selected card is grabbed or nudged. Escape clears it while the pointer is over the graph and nothing is being dragged, so it reaches the graph without a focused card. A Shift or Mod press on a card selects by click only: dragged, it does nothing. The offset of a group drop is the grabbed card's snapped move (its new place minus its place before), added to every member and to each node with a place whose spouses are all members; the preview routes the families of every member once a frame. A group drop announces "N cards moved" and a burst of arrow keys over a group does too, once.
- **The format's address** is `https://domorium.com/gedcom/layout/v1`; a tag mapped to the address without `/v1` is not taken for the layout record.
- **After the review of the selection.** A marquee captures the pointer when it starts to move, so releasing outside the graph ends it there. Mod is Command on macOS and Control elsewhere (the platform is read from `navigator.platform`). Escape is the graph's when the pointer is over the graph or the focus is in it, and not when its target is a text field or a menu, a dialog or the family popover is open; it is prevented when it clears. A Shift or Mod press on a selected card drags the group (a click without movement still toggles it); on a card that is not selected it selects by click only. Dragging an unselected card with others selected moves it alone and keeps the selection. The count and its clearing go to the live region; a burst of arrow keys announces once, when written.
- **Ten thousand people of whom one has a place** (the case CI measured at 4.3 s against a 3 s bound). Profiled locally by marks in the code: 1.95 s in all, of which 0.6–0.8 s went to placing the people who have no place, whose search for a free spot walked the same packed run each (2.9–4.2 million probes, a tenth of the people needing over 800 steps each), and 1.1–1.3 s to testing the lines against the cards, whose index walked every cell along a long line (the placement packs a row 5 500 units long, so a line along it is thousands of cells), 14 000 calls at about 80 µs. The search for a way round took 5 ms: lines of people placed clear of the others rarely need one. Now each row keeps the stretches where a card would overlap one, merged, and a spot inside a stretch is passed over to the first past it, and the cards are indexed by band, sorted along it, with the crossings counted to four at most and each candidate tested once. Locally the case takes about 100 ms (82–109 ms over three runs); the bound is 1 000 ms, which the old code, at about 2 s locally and 4.3 s on the CI runner, fails by a wide margin, and which is a quarter of what the automatic layout of the same file is allowed (4 000 ms). On CI, which runs about twice as slow as this machine, it should take 0.2–0.3 s; that is an estimate, not a measurement, and the CI run of this fix is the first.
- **Turned sideways** (2026-12-10): `rowUnit(direction)` is `UNIT` (160 px) from top to bottom and from bottom to top, and the geometry's `long` (a card's width plus the row gap, 124 + 84 = 208 px) from left to right and right to left; `x` is always `UNIT`. `pointOf` and `placeOf`, the arranged layout (a card's centre and a node's place) and the arrow keys (`screenUnits`: a tenth of 208 px along the screen's horizontal and of 160 px along its vertical in a sideways graph) use it; the origin shift, the preview and the freeze work in pixels and follow. The record is untouched by the direction. Rounding a place to a tenth moves a card up to 10.4 px along the generations in a sideways graph (8 px otherwise), so the first move keeps every other card within that, not 8 px, there. Newcomers are still placed with the top-to-bottom card size, so the same file gives the same places in every direction.


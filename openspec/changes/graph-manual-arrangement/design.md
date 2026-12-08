## Context

See proposal.md for why. What the code offers today:

- The whole file is laid out by the family layout around `model.rows[0]` (`src/desk/familyLayout/rootAnalysis.ts:190`), and `rows` starts with the oldest generation (`src/desk/fileTimeline.ts:290-320`): in `curie.ged` an ancestor, not Marie. `graphInputOf` (`src/desk/fileGraph.ts:28`) uses `focus` both to choose the root and to cut the input to a branch. `fileGraphOf` (`src/desk/fileGraph.ts:76-84`) caches four layouts per model, keyed by direction and branch.
- The renderer draws a `FileGraphLayout`: cards, nodes with their joins, and lines as polylines (`src/desk/familyLayout/types.ts`). It does not care how they were placed.
- The geometry names the two units the record uses: `pitch`, a card's extent along a row plus `nodeSpacing`, and a step, a card's extent across rows plus `rowGap` (`src/desk/familyLayout/types.ts:273-292`). Both differ by direction: 160 and 142 pixels from top to bottom, 94 and 208 from left to right.
- The board receives only a `FileTimeline` (`src/desk/fileGraphView.ts:92`), built by `fileTimelineOf(index)` in `src/desk/fileViews.ts:195,212,265`; neither has the text or a way to write.
- `GraphInput` (`src/desk/graphInput.ts`) captures the pointer on the canvas and pans; `pressed()` ignores every button but the primary (`graphInput.ts:79`). Space and Enter activate a focused card on keydown (`src/desk/graphCanvas.ts:934-943`). On touch a card is armed by a first tap and activated by a second (`graphCanvas.ts:991-1003`).
- The view writes a `WorkspaceEdit` through `applyWorkspaceEdit` of `@domorium/codemirror` (`src/GedcomView.ts:663-666`), which dispatches with `userEvent: "input.gedcom"` and no `isolateHistory`, so two edits within CodeMirror's grouping delay join into one undo step. The package exports `toCodeMirrorChanges` (`node_modules/@domorium/codemirror/dist/service.d.ts:18`), so the plugin can dispatch the changes itself. `renameReference` is called from `GedcomView.ts:659`.
- The lockfile pins `@domorium/language-service` 2.4.0 and `@domorium/validator` 2.3.0 (`package-lock.json:241-252`); the validator is not a direct dependency. Probed on 2.4.0/2.3.0 and on 2.4.1/2.4.0: a 7.0 file with the record and its `SCHMA` declaration has no diagnostic, and without the declaration gets `VAL008`; a 5.5.1 file with the record has none, and with a `SCHMA` gets `VAL001`; a file with no version is read as 7.0 with `VAL012` and gets no `VAL008`. `getReferences` and `rename` skip pointers under an extension tag (lavich/domorium#594).
- The read model lists every record with an identifier that is not `INDI`, `FAM`, `SOUR` or `TRLR` among the other records (`src/genealogy/build.ts:51,126`), and puts every identifier in `declared` (`build.ts:121-123`), which is what the cursor selects in Source. *Go to record* lists `view.records()` (`src/commands.ts:139-142`); `copy-gedcom-record-wikilink` and `copy-gedcom-record-link` (`commands.ts:147,158`) and the notes' index, suggestions, embeds and previews (`src/notes/`) reach records by identifier.

## Goals / Non-Goals

**Goals:**

- One representation of an arrangement — logical places in slots and steps from the root's card — used by the drag, the drawing and the record alike, converted to pixels only at the edges, per direction.
- An arranged file is drawn without the family layout's optimiser: deterministic, the same on every device, cheap at size.
- A move is one change of the text, in its own undo step, whose diff is the lines of the cards that moved.

**Non-Goals:**

- Changing the family layout. It keeps laying out a file with no record, and the whole file at the first move.
- A general GEDCOM writer. The plugin writes only its own record and one `SCHMA` line.

## Decisions

### Moving one card moves nothing else

The user chose the Figma model after the review: moving a card leaves every other card where it is. So an arranged file is not laid out by the engine at all; the record is the layout. The alternative — every written place a soft pull and the engine reflowing around pinned cards — cannot hold places still: the pull is weak (`types.ts:135`), the optimiser stops on a clock, and two devices would write different places, rewriting hundreds of lines per move and conflicting in sync.

### An arranged file has a layout of its own

`src/desk/arrangedLayout.ts` builds a `FileGraphLayout` from the model, the record and a direction, without `runLayout`:

1. **Cards with a place** stand at `root + x × pitch`, `root + y × step`, in the top-to-bottom frame, the root's card at the origin; `orient` (`familyLayout/direction.ts:9`) turns the whole layout as it turns an automatic one.
2. **Cards without a place**, in the file's order: beside a placed spouse, on the side away from their other spouses; else in their generation step — the step of the nearest placed relative, adjusted by the generation difference — at the slot nearest the midpoint of their parents' cards; else nearest their children; else after the last card of that step. A candidate is moved along the step by whole slots, alternating sides, until it overlaps no card. Deterministic by construction.
3. **Nodes** stand halfway between the facing edges of the two spouses' cards; joins are one or two right-angled stretches to each.
4. **Lines** from a node (or a lone parent's card) to each child: leave the node toward the child's side, run along a channel halfway between the node and the child, and enter the child's facing edge. Children on the same side share the trunk up to the channel. Among the L and Z shapes that do this, choose the one that crosses fewest cards, tested against the cards' boxes. Each line keeps its family, child and kind, so the renderer's styles apply unchanged.

The automatic layout's guarantees — generations in rows, lanes, no overlap — are not claimed for an arranged file; the graph spec's requirements say so.

*Alternative:* feed every place to the engine as a hard pin. Rejected: the engine orders and resolves collisions per row (`engine.ts:134-147`, `micro.ts:179-190`) before cards are placed, so pins at free positions would need it rebuilt, for no gain once nothing reflows.

### The first move freezes the picture the reader sees

On the first drop in a file with no record, the board takes the whole file's current layout, converts every card's centre to a place relative to the root's centre (`rows[0]`'s card, the root the layout used), sets the dropped card's place, and writes them all. Nothing on screen moves. The whole-file layout is already held when the graph shows the whole file; in a branch no card can be moved, so a first move never needs a layout the board does not have.

### Places are converted at the edges

`src/desk/arrangement.ts` exports `placeOf(point, geometry, direction)` and `pointOf(place, geometry, direction)`: the inverse of `orient` then a division by `pitch` and step, and back. A drop converts the card's centre on release; drawing converts each place. Rounding to two decimals is a 1.6-pixel step at most, so the first write does not visibly move a card; the board keeps drawing its own layout across the write (see below), so even that is not seen.

### Reading and writing the record

`src/desk/arrangement.ts`, pure and without DOM:

- `readArrangement(text, symbols)` finds the first `_DMR_LAYOUT` record among the document's top-level symbols and reads its lines: `_VERS` (a record of another version is returned as foreign and never written), `_ROOT`, each `_CARD` with its `_POS`, and the line ranges of each, keeping unknown lines.
- `arrangementEdit(text, current, next, eol)` composes a `WorkspaceEdit`: for an existing record, one text edit per card whose `_POS` text changed, one insertion per new card at its place in the file's order of people, and removals for cards of people gone; for a new record, one insertion before `0 TRLR` or at the end, and in a file whose `GEDC.VERS` starts with `7`, a `2 TAG` line at the end of `HEAD.SCHMA` or `1 SCHMA` with it at the end of `HEAD`. Numbers have at most two decimals and never `-0`. The line terminator is the document's.
- `resetEdit(text, current)` removes the record, its declaration where no other layout record remains, and an emptied `SCHMA`.
- `renameEdits(current, from, to)` returns the edits that rewrite `_ROOT` and `_CARD` naming `from`.

The check that a write adds no diagnostic is a test against the plugin's own `GedcomLanguageService` (a dependency), not a runtime step: the record is fixed text, and a runtime check would cost a second parse per move.

### The arrangement travels with the index

`buildIndex` (`src/genealogy/build.ts`) reads the record during its pass over top-level symbols and puts it on the index as `arrangement`, and leaves the record out of `declared`, the other records and the counts of who points at whom. `fileTimelineOf` carries it to the model the board receives. `FileGraphHost` and `FileViewsHost` gain `arrange(next, previous)` and `resetArrangement()`, implemented by the view; the board calls them and is told whether the write was applied.

### Writes are their own history step

The view writes an arrangement edit by converting it with `toCodeMirrorChanges` and dispatching it itself with `isolateHistory.of("full")` from `@codemirror/commands` (a dependency), so each move and each reset is one undo step even within the grouping delay. A stale version is refused as the card's edits are.

### The drawn layout survives its own write

A write makes a new model; the board would lay it out again and redraw. When the new model's arrangement equals the one the board just wrote, the board keeps its current layout and only adopts the new model, so the card stays exactly where it was released.

### A branch uses the places directly

A branch of an arranged file is drawn by `arrangedLayout` from the record, restricted to the branch's people. The whole file is never laid out for it, which keeps the 500-person rule of opening on a branch (`fileTimeline.ts:77,547-553`) cheap.

### The pointer and the keyboard

`GraphInput` asks its host `grab(event)` on a press. The canvas answers with a person's id when the press is with the primary button, pen or a single touch on a card, the graph shows the whole file, and Space is not held. A grab captures the pointer on the card's element, moves the card's element by a transform while dragging, and calls `drop(id, centre)` or, on Escape, `cancel(id)`. Below the existing `DRAG` threshold a grab ends as the click or the tap it was, the two-tap model on touch included. The middle button and Space held start a pan wherever they press. A second touch during a grab cancels it and turns into the pinch. A secondary click and a long press without movement open the graph's menu through the host's `menu`.

Space activates a focused card on keyup, and only if no drag happened while it was held; it is ignored when the target is the search field. Arrow keys on a focused person's card move it by a quarter of a slot or step, a whole one with Shift, and the board writes one move 700 ms after the last key; an `aria-live` region announces the move.

### The record hidden from the reader

Left out in `buildIndex`, it disappears from the list, `view.records()` (*Go to record*), the copy-link commands and the cursor's selection, which all read the index. `src/notes/recordIndex.ts` skips the tag, which keeps it out of link suggestions, embeds and previews. `src/api.ts` `parse`/`read` return the language service's own reading and still show the record: that is the file as it is, and is left so.

### Rename keeps the places

The view's `renameReference` (`GedcomView.ts:659`) asks the language service for the rename edit, appends `renameEdits` for the record, and dispatches both as one change. Once lavich/domorium#594 ships, the service returns those edits itself and the append becomes a no-op on overlap; it is removed then.

## Risks / Trade-offs

- [One finger on a card moves it on a phone, where cards fill the screen, so a pan aimed badly writes the file] → the user chose this; the threshold, one undo per move, and two fingers always panning limit the harm. Revisit if it bites on the demo vault on a phone.
- [Screen-reader focus modes pass arrow keys through, so a reader can move a card without meaning to] → the 700 ms batch makes it one undo, and the live region says it happened.
- [In another direction the card's extents swap, so cards placed close in one direction overlap in another] → stated in the spec; the reader arranges in the direction they use.
- [Two lines per person makes the record long: 20 000 lines for 10 000 people] → a move writes one line; reading is one pass with the index; check the time on the generated large file.
- [Another program may strip the record on import and export] → nothing in the file depends on it; the graph falls back to the automatic layout.
- [Lines in an arranged file can cross cards the reader packed tightly] → the router picks the shape with fewest crossings; the spec promises no more.
- [The rename workaround duplicates the edit once #594 ships] → the edits overlap exactly; the wrapper drops its own on overlap, and is deleted after the upgrade.

## Migration Plan

Nothing to migrate: a file with no `_DMR_LAYOUT` record behaves as today, except that a drag on a card in the whole file now moves it. Rolling back the plugin leaves the record in the file, listed among the other records by the older version and otherwise inert. **Reset arrangement** removes it.

## Open Questions

- The text of the page at `https://domorium.com/gedcom/layout`, in lavich/domorium. The spec fixes what it must say; it is a separate PR there.

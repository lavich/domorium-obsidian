## Context

See proposal.md for why. What the code offers today:

- The family layout (`src/desk/familyLayout/`) takes `previous` positions, a soft pull, and a `pinned` set, whose cards stay where `previous` puts them (`types.ts` `LayoutOptions`; `engine.ts:81-92`). `previous` carries only the coordinate along a generation (`engine.ts:82`): the other comes from the card's generation, which is a constraint. Any pin switches off the passes that would move a pinned block — the mirrored retry, `turnSpouses` and `squeeze` (`engine.ts:107-133`) — and turns on `resolveCollisions` per row.
- The geometry already names the two units the record uses: `pitch`, a card across a generation plus `nodeSpacing`, and a generation step, a card along the generations plus `rowGap` (`types.ts:273-287`).
- The root is the first card of the input unless `focus` names another (`rootAnalysis.ts:190`). `graphInputOf` (`fileGraph.ts:28`) uses `focus` both to choose the root and to cut the input down to a branch, so the whole file is always laid out around the file's first person.
- `fileGraphOf` (`fileGraph.ts:76`) caches four layouts per model, keyed by direction and branch.
- A drag anywhere pans: `GraphInput` (`graphInput.ts`) owns the pointer and knows nothing of cards.
- Writes go through `EditTarget.apply(WorkspaceEdit)` (`edits.ts:30`), one change of the tab's text and one undo; `commit` refuses a stale version. The structure edits of `@domorium/language-service` refuse a tag the dialect does not define and cannot create a record, so they cannot write `_DMR_LAYOUT`.
- `@domorium/validator` 2.4.0 accepts `0 @DMR_LAYOUT@ _DMR_LAYOUT` with its subtree when `HEAD.SCHMA` declares the tag, and reports `VAL008` in a 7.0 file when it does not (probed in a scratch project).
- The read model lists every record with an identifier whose tag is not `INDI`, `FAM`, `SOUR` or `TRLR` among the other records (`build.ts:51,126`).

## Goals / Non-Goals

**Goals:**

- One representation of an arrangement — logical places in slots and steps from the root's card — used by the engine, the drag, the record and other programs alike, so no conversion depends on the direction except at the edges.
- The engine stays a pure function of its input and options; the arrangement reaches it as options.
- A drop is one change of the text whose diff is the lines of the cards that moved.

**Non-Goals:**

- A general GEDCOM writer. The plugin writes only its own record and one `SCHMA` line.
- Changing the record from Source as a structured editor: Source shows it as text.

## Decisions

### Arrange mode is state of the board, not of the input

`FileGraphBoard` holds `arranging: boolean`, off on creation and on leaving Graph mode or choosing a branch. `GraphInput` gains a host question, `grab(event): string | null`, answered with a person's id only while arranging and only for a press on a card. A grab runs its own drag — moving the card's element and the elements of the spouses in its block by a transform, with no layout — and on release calls the board's `drop(id, at)`. Below the existing `DRAG` threshold a grab is a click and selects, as now.

*Alternative:* a long press or a modifier key on the existing pan. Rejected by the user for an explicit mode (proposal, 2026-12-08); a mode also keeps a stray drag from writing the file.

### Places are logical; the engine converts once

A place is `{ x, y }` in slots and steps, the root's card at `0 0`. `LayoutOptions` gains `placed?: ReadonlyMap<string, LogicalPoint>` — hard pins at a place — beside the existing `pinned` and `previous`. The engine converts a place to pixels at the end of `runLayout`, after `placeCards` has fixed where the root stands: `px = root.cx + x × pitch`, `py = root.cy + y × step`, in the untouched top-to-bottom frame, before `orient` turns the layout. So the four directions come for free, and the record never sees a pixel.

A card in `placed` is taken out of its layer before ordering (it is not a block the optimiser may move), its spouse block with it, and is put back as an obstacle: every layer it overlaps runs `resolveCollisions` with it as a fixed interval, so no other card overlaps it, whatever generation it stands in. The order of generations stays a constraint for every other card.

Unpinned cards with a `_POS` reach the engine as `previous`, converted to pixels the same way, and keep pulling only along their generation, as `previous` does today.

*Alternative:* keep only `pinned` + `previous` and add a `generationSlack` per card. Rejected: slack bounds how far a card may stray, and the user removed every bound (proposal, 2026-12-08).

### A line to a card off its generation leaves the trunk at right angles

`routing.ts` routes a child's line down the family's trunk into the gap above the child's row. For a placed card that is not in its row, the line leaves the trunk at the gap nearest the card and runs as an L or a Z to the card's nearest edge, choosing among those shapes the one that crosses the fewest cards. It is drawn with the kind of its link as any other line. The family's other children keep their trunk.

### Dragging the root moves the origin

The root's `_POS` is `0 0` by definition. Dropping the root therefore moves the root and keeps every other pinned card where it stands on the screen: the board subtracts the root's displacement from every other place before laying out, so the reader sees only the root move.

### The record is parsed and composed in one module

`src/desk/arrangement.ts`, pure and without DOM:

- `readArrangement(text, symbols)` → `{ root, cards: Map<id, { x, y, pinned }>, range, known: Set<line> } | null`: finds the first `_DMR_LAYOUT` record among the document symbols, reads its lines, and skips what the spec says to skip.
- `arrangementEdit(text, version, next, options)` → `WorkspaceEdit`: the record's new lines in the file's order of people, numbers formatted with at most two decimals (`-0` written `0`), unknown lines kept after; a minimal replacement between the first and last line that differ, so unchanged lines are not rewritten; the record inserted before `0 TRLR` (or at the end) where there was none; and, in a file the validator reads as 7.0, a `2 TAG _DMR_LAYOUT https://domorium.com/gedcom/layout` line at the end of `HEAD.SCHMA`, or `1 SCHMA` with it at the end of `HEAD`. The line terminator is the document's.
- `resetEdit(text, version)` removes the record and the declaration, and an emptied `SCHMA`.

The edit goes through `EditTarget.apply`, guarded by the version, as the card's edits are. Before applying, the module checks the result with a scratch validation of the new text that the file gains no diagnostic; it refuses otherwise, and the board keeps the arrangement for the session (see below).

*Alternative:* add an API to `@domorium/language-service` for extension records and `SCHMA`. Rejected for now: the record is this plugin's format, and the shared packages would carry it for every host. If a second host reads the record, the reading half can move upstream then.

### The whole file's root is separate from the branch's focus

`GraphInput` keeps `focus` for the branch and gains `root?: string`. `graphInputOf` passes the record's `_ROOT` as `root` for the whole file without cutting the input; the engine uses `root ?? focus`. A branch keeps its focus as its root and receives the whole file's laid-out positions as `previous`, shifted so that the branch's focus stands where it stands in the whole file.

### The cache is keyed by the arrangement

`fileGraphOf` adds the arrangement's identity — the record's text range and version, or a session arrangement's counter — to its key. An edit of the file already makes a new model, so the cache empties itself then.

### A refused write keeps a session arrangement

When `apply` returns false or the version is stale, the board keeps the arrangement it would have written in memory, keyed to the model it was made on, shows it, and raises a `Notice` saying it was not saved and why. A new model drops it.

### The read model hides the record

`LISTED_ELSEWHERE` gains `_DMR_LAYOUT`, so it is in no list, and the record index for notes (`src/notes/recordIndex.ts`) skips it, which keeps it out of the link suggestions. The graph's search only finds people, so it needs nothing.

## Risks / Trade-offs

- [Any pin switches off the optimiser's passes that move blocks (`engine.ts:107-133`), so an arranged file may cross more lines than an unarranged one] → measure crossings on `curie.ged` and on the generated large file with one pin; if they grow, keep the passes and exempt only placed blocks from them.
- [Every card in the record makes it long: about two lines per person, 20 000 lines for 10 000 people] → the minimal replacement keeps the diff and the undo step to the cards that moved; parse it once per model; check the time of reading and writing on the generated large file.
- [A reflow after a drop moves many unpinned cards, so a drop can still change many lines] → the soft pull of the written places keeps reflows small; accepted, as the user chose every card.
- [Another program may strip the record on import and export] → nothing in the file depends on it; the graph falls back to the automatic layout.
- [A line to a placed card can still cross cards where the reader packed them tightly] → the router picks the shape with fewest crossings; no guarantee beyond that, as the spec says.
- [The branch's soft pull uses the whole file's pixels in another layout's frame] → shifted to the branch's focus; a pull that cannot be met costs only energy.
- [Two programs writing the record] → a record with an unknown `_VERS` is left alone; known versions are rewritten whole, keeping unknown lines.

## Migration Plan

Nothing to migrate: a file with no `_DMR_LAYOUT` record behaves as today. Rolling back the plugin leaves the record in the file, listed among the other records by the older version and otherwise inert. **Reset arrangement** removes it.

## Open Questions

- The text of the page at `https://domorium.com/gedcom/layout`, in lavich/domorium. The spec fixes what it must say; it is a separate PR there.

# genealogy-graph-arrangement Specification

## Purpose
The arrangement a reader makes of the graph of a file by moving its cards, kept in the GEDCOM file itself as one record of the plugin's own: what the record says, how another program reads it, where and how it is written, and how the graph draws an arranged file.

## Requirements

### Requirement: The arrangement is one record of the file

An arrangement SHALL be kept in the GEDCOM file as one record, and nowhere else: not
in the plugin's data, the workspace or another file. The record SHALL give the place of
every card of the whole file's graph, and of each family node the reader moved:

```
0 @DMR_LAYOUT@ _DMR_LAYOUT
1 _VERS 1
1 _CARD @I1@
2 _POS 0 0
1 _CARD @I12@
2 _POS 3.3 -1.5
1 _FAM @F3@
2 _POS 1.5 0.5
```

`_VERS` SHALL be the version of the record's form, `1` for the form this specification
describes. There SHALL be one `_CARD` for each person the whole file's graph shows when
the record is written, in the order the file declares the people, with `_POS` giving the
place of the centre of that person's card, and one `_FAM` for each family whose node the
reader moved, in the order the file declares the families, with `_POS` giving the place
of the centre of its node. All places SHALL share one origin, `0 0`, which the first
write puts at the centre of the card the whole file is laid out around at that moment,
and which no later move shifts, whichever card moves.

The record SHALL be found by the URI `https://domorium.com/gedcom/layout/v1`: it is the first
top-level record with an identifier whose tag the file's `HEAD.SCHMA` maps to that URI,
so that a program that renamed the tag still finds it, and where no tag maps to that URI,
the first with the tag `_DMR_LAYOUT`. A new record SHALL be written with the tag
`_DMR_LAYOUT`; an existing record SHALL be rewritten under whatever tag it has.

The record's identifier SHALL be `@DMR_LAYOUT@`, or, where another record already has
that identifier, the first of `@DMR_LAYOUT2@`, `@DMR_LAYOUT3@`, … that none has.

#### Scenario: The record after a first move
- **WHEN** the reader moves Irène's card in the graph of `curie.ged`, a file with no layout record
- **THEN** the file holds `0 @DMR_LAYOUT@ _DMR_LAYOUT` with `1 _VERS 1` and a `_CARD` with a `_POS` for each of the seventeen people, one of them reading `0 0`, and no `_FAM`

#### Scenario: A tag another program renamed
- **WHEN** the file's `HEAD.SCHMA` holds `2 TAG _DL https://domorium.com/gedcom/layout/v1`, the file holds `0 @X@ _DL` with its cards, and the reader moves a card
- **THEN** the graph is drawn from that record, the move rewrites its `_POS` line in place under `_DL`, and no `_DMR_LAYOUT` record is written

#### Scenario: An identifier already taken
- **WHEN** a file already has a record `@DMR_LAYOUT@` that is not a layout record, and the reader moves a card
- **THEN** the layout record is written as `@DMR_LAYOUT2@` and the other record is unchanged

### Requirement: Another program can read the places

The places SHALL be written so that a program that draws cards of any size can draw
the same arrangement without this plugin:

- `_POS` SHALL hold two numbers separated by one space, `x y`, each written with at
  most one digit after the point, no exponent and no `-0`: a place is a multiple of a
  tenth of the unit.
- `0 0` SHALL be the origin all places share; only their differences carry meaning.
- `x` SHALL run along the generations, increasing toward the end of a row, and `y`
  across them, increasing toward the younger generations, both in one abstract unit, so
  that the places keep their proportions: a distance of 1 is the same length in either
  direction. Nothing about generations SHALL be written in the places.
- A program SHALL obtain its own places by multiplying `x` and `y` by one coefficient of
  its own choosing, taken from the size of its cards; this plugin takes the width of a
  card and the gap to its neighbour in a row, drawn from top to bottom, as 1, and uses
  that coefficient on both axes in a graph drawn from top to bottom or from bottom to top.
  In a graph drawn from left to right or from right to left, where a card lies across the
  generations, this plugin SHALL draw `y` with a unit of a card's width and the gap between
  generations the automatic layout leaves, so that the generations stand as far apart as
  they do there, and `x` with the unit it uses from top to bottom; a reading program MAY do
  the same. The record is the same in every direction.
- The direction the graph is drawn in SHALL NOT be written; a program turns the places as
  it draws.
- A person with no `_CARD` SHALL be placed by the reading program as it sees fit; a
  `_CARD` of no person of the file SHALL be ignored. A family with no `_FAM` has its node
  where the reading program puts it; a `_FAM` gives the centre of its node.
- A reading program SHALL leave a record whose `_VERS` it does not know as it is.
- A later form that only adds tags, without changing what `_CARD`, `_FAM`, `_POS` and
  the places mean, SHALL keep `_VERS 1`; a reading program SHALL skip a tag it does not
  know, and a program that writes the record SHALL keep such a tag where it stands, as
  this plugin does. A form that changes what an existing line means SHALL raise
  `_VERS`.

The declaration of the tag SHALL name `https://domorium.com/gedcom/layout/v1`, where this
form is described.

#### Scenario: Another card size
- **WHEN** a program that takes 240 as its coefficient reads `2 _POS 3.3 -1.5`
- **THEN** it draws the centre of that card 792 toward the end of the row from the origin and 360 toward the older generations

#### Scenario: Neighbours one unit apart
- **WHEN** three cards stand at `1 1`, `2 1` and `3 1` and a fourth at `2 2`
- **THEN** the three stand side by side in one row with a gap between each two, the fourth below the middle one with room between the rows for the lines

#### Scenario: Turned, the same record
- **WHEN** the reader turns the graph of an arranged file from top to bottom to left to right
- **THEN** the file is byte for byte what it was, the picture is the same picture turned, every distance along a row kept and every distance across the generations widened by one factor, and between two generations there is at least the gap the automatic layout leaves

### Requirement: The record is written where it does least to the file

A layout record already in the file SHALL be rewritten in place, and the lines of a
card or node whose place has not changed SHALL be written as they were, so that a move
changes only the lines of what moved and of the people added since the last write. A new record SHALL be written immediately before `0 TRLR`, or at the end of the
file where it has no trailer. The record SHALL be written with the file's own line
terminator. A line the plugin does not know SHALL be kept as written where it belongs: a
line of the record itself, with its substructures, after the lines the plugin writes,
and a substructure of a `_CARD` or `_FAM` under that `_CARD` or `_FAM`, after its
`_POS`, moving and going with it — removed when the plugin removes that `_CARD` or
`_FAM`. Where the file has
more than one layout record, the first SHALL be read and written and the others SHALL
be left as they are.

In a file whose `HEAD.GEDC.VERS` is a 7 version, the tag SHALL be declared in
`HEAD.SCHMA` as `2 TAG _DMR_LAYOUT https://domorium.com/gedcom/layout/v1`, under the file's
`SCHMA` where it has one, else under a new `1 SCHMA` at the end of `HEAD`. A declaration
already present, whatever its URI, SHALL be left as it is; a record under the tag
`_DMR_LAYOUT` whose declaration is missing SHALL get it at the next write. A 5.5.1 file, and a file that
states no version, SHALL get no declaration.

Writing the record SHALL add no error or warning to the file's diagnostics, and SHALL
change no line outside the record and its declaration.

#### Scenario: A first move in a 7.0 file
- **WHEN** the reader moves a card in a GEDCOM 7.0 file with no `SCHMA` and no layout record
- **THEN** the file gains `1 SCHMA` and its `2 TAG _DMR_LAYOUT https://domorium.com/gedcom/layout/v1` at the end of `HEAD`, and the layout record right before `0 TRLR`, and its diagnostics are what they were

#### Scenario: A 5.5.1 file
- **WHEN** the reader moves a card in a GEDCOM 5.5.1 file
- **THEN** the file gains the layout record and no `SCHMA`, and its diagnostics are what they were

#### Scenario: A file that states no version
- **WHEN** the reader moves a card in a file with no `GEDC.VERS`
- **THEN** the file gains the layout record and no `SCHMA`

#### Scenario: CRLF
- **WHEN** a file whose lines end with CR LF gains a layout record
- **THEN** every line of the record and its declaration ends with CR LF

#### Scenario: A group move changes its cards' lines
- **WHEN** the reader moves five selected cards of an arranged file together
- **THEN** only those five `_POS` lines differ in the file, in one change

#### Scenario: A move changes one card's lines
- **WHEN** the reader moves one card of an arranged file of 500 people, twice
- **THEN** each time only that card's `_POS` line differs in the file

#### Scenario: A line the plugin does not know
- **WHEN** a layout record holds `1 _NAME Mother's side` and the reader moves a card
- **THEN** the record still holds `1 _NAME Mother's side`, after the cards and nodes

#### Scenario: A line under a card the plugin does not know
- **WHEN** Irène's `_CARD` holds `2 _COLR #c33` after its `_POS`, and the reader moves Irène's card and then Pierre's
- **THEN** `2 _COLR #c33` is still under Irène's `_CARD`, right after its `_POS`, and only the two `_POS` lines changed

### Requirement: The first move keeps the whole picture

The first move of a card or node in a file with no layout record SHALL write the place
of every card as the whole file's graph shows it at that moment, rounded to a tenth of
the unit, the moved card or node at its new place, so that no other card moves on the
screen by more than half a tenth of the unit. The nodes and lines SHALL then
be drawn as an arranged file draws them, and can change their shape.

#### Scenario: Nothing else moves
- **WHEN** the reader moves Irène's card in a file with no layout record
- **THEN** every other card stands on the screen within 8 pixels of where it stood before the move, and the record gives each the place it stands at

### Requirement: An arranged file is drawn from its places

While the file holds a layout record of a version the plugin knows, every card that has a
`_CARD` SHALL stand with its centre at its `_POS`, whatever generation the person belongs
to, even where it overlaps another card, and SHALL NOT be moved by the graph: neither an
edit of the file nor a change of scope nor turning the graph moves it. A card that has no
`_CARD` — a person added since the record was written — SHALL be placed by the graph
among the cards of the whole file, in a branch as well, clear of every other card, beside a spouse that has a place where there is one, else level with
the nearest placed card of the person's generation, nearest to the place between their
parents, else nearest to their children, else after the last card of their generation; the
same file SHALL give the same places, and each write of the record SHALL write such a card
at the place it is drawn at, so that a later move does not shift it. A card SHALL keep its
point on the screen across a move, a write and an edit of the file, the view following the
origin of the places. Turning the graph SHALL turn the places, so that in
another direction cards can overlap where they did not, the card's extent being different
along the turned axes.

Where the record has no `_CARD` naming a person of the file, the whole file SHALL be laid
out as if it had no record, and the next move SHALL write it afresh as a first move does.
A `_CARD` or `_FAM` that names no person or family of the file, and a `_POS` that is
missing or is not two numbers SHALL be read as absent, and the next write SHALL write those
people afresh and leave those nodes out. A second `_CARD` or `_FAM` for the same person or
family SHALL be read as absent and removed by the next write, the first being kept.

#### Scenario: An edit elsewhere
- **WHEN** the reader adds a child to a family in Source in an arranged file
- **THEN** the layout record is byte for byte what it was, every card stands where it stood, and the new child stands clear of them beside the generation's cards nearest to the place between its parents

#### Scenario: The person at the origin deleted
- **WHEN** the reader deletes the record of the person whose `_POS` reads `0 0`
- **THEN** every other card stands where it stood

#### Scenario: A later move
- **WHEN** a person was added since the record was written, and the reader moves another card
- **THEN** the added person stands where they stood before the move, and the record now gives their place

#### Scenario: A person in no family
- **WHEN** the reader moves the card of a person the file ties to no family three units above the origin
- **THEN** that card's `_POS` reads `x -3` for the `x` it was moved to, and the card stands there whenever the graph is shown

#### Scenario: A malformed place
- **WHEN** a `_POS` reads `left`
- **THEN** that card is placed by the graph as a person added since, and the graph shows no error

### Requirement: The nodes and lines of an arranged file follow its cards

In an arranged file a family's node SHALL stand at its `_FAM` place where it has one, and
otherwise halfway between the facing edges of its two spouses' cards, and SHALL be joined
to each spouse by stretches at right angles. A line SHALL
run from each family's node, or from its one parent's card where it has one, to each
child's card, meeting the edge of the card facing the node, made of stretches at right
angles with rounded corners; the lines of one family's children on the same side of the
node SHALL share a trunk; each line SHALL keep the kind of the link it draws; several lines
between the same two people SHALL each be drawn. A line SHALL avoid the cards it does not
join where the cards' places leave it a way; where they leave none, it SHALL still be drawn.

#### Scenario: A child above its parents
- **WHEN** the reader moves a child's card above its parents' cards
- **THEN** a line still joins the child to the family's node, at right angles, meeting the child's lower edge

#### Scenario: A moved node
- **WHEN** the reader moves the node of the Curies' family below both their cards
- **THEN** the node stands there, joined to both, its children's lines leave it from there, and the file gains a `_FAM` for that family

#### Scenario: Spouses apart
- **WHEN** the reader moves Pierre's card two rows away from Marie's
- **THEN** their family's node stands halfway between their facing edges and is joined to both

### Requirement: A branch shows the arranged places

A branch of an arranged file SHALL show its cards at the places the record gives them,
the cards that have none placed as an arranged file places them, and SHALL NOT need the
whole file laid out. Showing a branch SHALL NOT change the file.

#### Scenario: A branch of an arranged file
- **WHEN** the reader chooses Marie's branch in an arranged file
- **THEN** Marie's ancestors and descendants stand at the places the record gives them, and the file is byte for byte what it was

### Requirement: Each move is one change of the text

Moving a card or a node, putting a node back, a burst of moves by the keyboard, and
resetting the arrangement SHALL each
be one change of the text of the tab, saved as typed text is saved, and undone by one
undo, in any mode of the tab, never joined with another change however soon it follows. The graph SHALL
then show the arrangement the text states. Nothing but these SHALL write the record. An edit of the layout record in Source, or a change of the file from outside,
SHALL be read as any other edit of the file is.

#### Scenario: Two quick moves
- **WHEN** the reader moves two cards within half a second and then presses Mod+Z on the graph
- **THEN** the second card stands where it stood before, and the first stands where it was moved

#### Scenario: The record edited by hand
- **WHEN** the reader changes Irène's `_POS` from `1.5 1` to `-2 1` in Source and returns to Graph mode
- **THEN** Irène's card stands three and a half units nearer the start of her row than before

### Requirement: Renaming a person keeps their place

Renaming a person's or a family's identifier from the plugin SHALL rewrite the `_CARD` or
`_FAM` that names it in the same change as the rename, and SHALL still rename where the
language service already rewrites it.

#### Scenario: A person renamed
- **WHEN** the reader renames `@I1@` to `@I100@`
- **THEN** its `_CARD` names `@I100@`, and every card stands where it stood

### Requirement: A file that cannot be written keeps the arrangement for the session

Where the file has changed since the graph was drawn, the write SHALL be composed again
against the text as it is now and applied. Where the tab still refuses it, the moved card
or node SHALL stay where it was moved, the arrangement SHALL be kept until the layout
record changes or the tab is closed, and a notice SHALL say that the arrangement was not
saved to the file and why.

#### Scenario: A refused write
- **WHEN** the tab refuses the change a move would write
- **THEN** the card stays where it was moved, a notice says the arrangement was not saved to the file, and the file is byte for byte what it was

### Requirement: Reset removes the record

**Reset arrangement** SHALL remove the layout record and, in a GEDCOM 7 file, the
declaration of its tag where no other record with that tag remains, with the `SCHMA`
it stood under where that is then empty, as one change of the text; the whole file
SHALL then be laid out as without an arrangement.

#### Scenario: Reset
- **WHEN** the reader resets the arrangement of a 7.0 file whose only `SCHMA` line was the layout declaration
- **THEN** the file is byte for byte what it was before its first move, and the graph is laid out as it was then

### Requirement: The layout record is not a record to the reader

A layout record SHALL NOT be offered as a record anywhere a reader chooses or reaches
records: not by the list, *Go to record*, the suggestions for a link in a note, a command
that copies a link to a record, an embed or a preview. Resting the cursor on its lines in
Source SHALL select nothing. It SHALL stay in the text, where Source shows it as any
other line.

#### Scenario: Go to record
- **WHEN** the reader runs *Go to record* in an arranged file
- **THEN** the layout record is not among the choices

#### Scenario: The cursor on the record
- **WHEN** the reader puts the cursor on a `_POS` line in Source
- **THEN** no record is selected and the record card shows what it showed before

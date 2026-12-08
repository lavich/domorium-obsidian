## Purpose

The arrangement a reader makes of the graph of a file, kept in the GEDCOM file itself as one record of the plugin's own: what the record says, where and how it is written, and how the graph reads it for the whole file, a branch and every direction.

## ADDED Requirements

### Requirement: The arrangement is one record of the file

An arrangement SHALL be kept in the GEDCOM file as one record, and nowhere else: not
in the plugin's data, the workspace or another file. The record SHALL give the place of
every card of the whole file's graph, and say which of them the reader pinned:

```
0 @DMR_LAYOUT@ _DMR_LAYOUT
1 _VERS 1
1 _ROOT @I1@
1 _CARD @I1@
2 _POS 0 0
1 _CARD @I12@
2 _POS 3.25 -1.5
2 _PIN Y
```

`_VERS` SHALL be the version of the record's form, `1` for the form this specification
describes. `_ROOT` SHALL name the person the whole file is laid out around. There SHALL
be one `_CARD` for each person the whole file's graph shows, in the order the file
declares the people, with `_POS` giving the place of the person's card, and `_PIN Y`
where the reader pinned it. A pinned card SHALL stand at its place whatever generation
the person belongs to, since a person the file does not yet tie to the rest may belong
to any.

The record's identifier SHALL be `@DMR_LAYOUT@`, or, where another record already has
that identifier, the first of `@DMR_LAYOUT2@`, `@DMR_LAYOUT3@`, … that none has.

#### Scenario: The record after one drop
- **WHEN** the reader drops Irène in the graph of `curie.ged`, laid out around Marie, one and a half slots after Marie's card
- **THEN** the file holds `0 @DMR_LAYOUT@ _DMR_LAYOUT` with `1 _VERS 1`, `1 _ROOT` naming Marie, and a `_CARD` with a `_POS` for each of the seventeen people, of which only Irène's holds `2 _PIN Y` and her `_POS` reads `1.5 1`

#### Scenario: Turned, the same record
- **WHEN** the reader turns the graph from top to bottom to left to right
- **THEN** the file is byte for byte what it was, and each pinned card keeps its place from the root's card, read along the turned axes

#### Scenario: A person in no family
- **WHEN** the reader drops a person the file ties to no family three generation steps above the root
- **THEN** that person's `_POS` reads `x -3` for the slot `x` they were dropped at, beside `_PIN Y`, and the card stands there whenever the graph is shown

#### Scenario: An identifier already taken
- **WHEN** a file already has a record `@DMR_LAYOUT@` that is not a layout record, and the reader drops a card
- **THEN** the layout record is written as `@DMR_LAYOUT2@` and the other record is unchanged

### Requirement: Another program can read the places

The places SHALL be written so that a program that draws cards of any size can draw
the same arrangement without this plugin's layout:

- `_POS` SHALL hold two numbers separated by one space, `x y`, each written with at
  most two digits after the point and no exponent.
- The point `0 0` SHALL be the centre of the root's card, and each `_POS` the centre
  of its card.
- `x` SHALL run along a generation, in slots, increasing toward the end of a row: one
  slot is the width of a card and the gap between neighbouring cards.
- `y` SHALL run across the generations, in generation steps, increasing toward the
  younger generations: one step is the height of a card and the gap between rows.
- The direction the graph is drawn in SHALL NOT be written. A program SHALL obtain its
  own places by multiplying `x` by its own slot and `y` by its own step, and turns them
  as it draws.
- A person with no `_CARD` SHALL be placed by the reading program as it sees fit; a
  `_CARD` of no person of the file SHALL be ignored.
- A reading program SHALL leave a record whose `_VERS` it does not know as it is.

The form SHALL be described at `https://domorium.com/gedcom/layout`, the URI the
declaration of the tag names.

#### Scenario: Another card size
- **WHEN** a program whose cards are 200 wide with a gap of 40, in rows 80 high with a gap of 60, reads `2 _POS 3.25 -1.5`
- **THEN** it draws the centre of that card 780 to the end of the root's and 210 toward the older generations

#### Scenario: This plugin's own sizes
- **WHEN** the plugin draws `2 _POS 1 1` from top to bottom
- **THEN** that card's centre is one card width and one gap to the right of the root's centre, and one card height and one row gap below it

### Requirement: The record is written where it does least to the file

A layout record already in the file SHALL be rewritten in place. A new one SHALL be
written immediately before `0 TRLR`, or at the end of the file where it has no
trailer. The record SHALL be written with the file's own line terminator. Lines of
the record that are not `_VERS`, `_ROOT`, `_CARD` or a card's `_POS` or `_PIN` SHALL be
kept as written, after the lines the plugin writes. Between two writes, the lines of a
card whose place has not changed SHALL be written as they were, so that a drop changes
only the lines of the cards that moved. Where the file has more than one layout record,
the first SHALL be read and written and the others SHALL be left as they are.

In a file the validator reads as GEDCOM 7, including one whose version cannot be
determined, the tag SHALL be declared in `HEAD.SCHMA` as
`2 TAG _DMR_LAYOUT https://domorium.com/gedcom/layout`, under the file's `SCHMA` where
it has one, else under a new `1 SCHMA` at the end of `HEAD`. A declaration already
present, whatever its URI, SHALL be left as it is. A GEDCOM 5.5.1 file SHALL get no
declaration.

Writing the record SHALL add no error or warning to the file's diagnostics, and SHALL
change no line outside the record and its declaration.

#### Scenario: A first pin in a 7.0 file
- **WHEN** the reader drops a card in a GEDCOM 7.0 file with no `SCHMA` and no layout record
- **THEN** the file gains `1 SCHMA` and its `2 TAG _DMR_LAYOUT https://domorium.com/gedcom/layout` at the end of `HEAD`, and the layout record right before `0 TRLR`, and its diagnostics are what they were

#### Scenario: A 5.5.1 file
- **WHEN** the reader drops a card in a GEDCOM 5.5.1 file
- **THEN** the file gains the layout record and no `SCHMA`

#### Scenario: CRLF
- **WHEN** a file whose lines end with CR LF gains a layout record
- **THEN** every line of the record and its declaration ends with CR LF

#### Scenario: A line the plugin does not know
- **WHEN** a layout record holds `1 _NAME Mother's side` and the reader drops another card
- **THEN** the record still holds `1 _NAME Mother's side`, after the root and the cards

#### Scenario: A drop changes few lines
- **WHEN** the reader drops one card in a file whose arrangement is already written, and the layout moves three other cards to make room
- **THEN** only the `_POS` and `_PIN` lines of those four cards differ in the file

### Requirement: Each change of the arrangement is one change of the text

Dropping a card, unpinning one and resetting the arrangement SHALL each be one change
of the text of the tab, saved as typed text is saved, and undone by one undo in
Source; the graph SHALL then show the arrangement the text states. Each drop and each
unpin SHALL write the places of every card as the graph shows them after it is laid
out again. Nothing else SHALL write the record: an edit of the file elsewhere, turning
the graph, a branch or a selection leaves it as it is, and a person added since the last
write has no `_CARD` until the next. An edit of the layout record in Source, or a change
of the file from outside, SHALL be read as any other edit of the file is.

#### Scenario: Undo a drop
- **WHEN** the reader drops Irène's card in a new place and then undoes once in Source
- **THEN** the file states the arrangement it stated before the drop, and the graph shows Irène where she stood before

#### Scenario: The record edited by hand
- **WHEN** Irène's card is pinned and the reader changes her `_POS` from `1.5 1` to `-2 1` in Source and returns to Graph mode
- **THEN** Irène's card stands two slots before Marie's along the generations

#### Scenario: An edit elsewhere
- **WHEN** the reader adds a child to a family in Source in an arranged file
- **THEN** the layout record is byte for byte what it was, and the graph places the new child by the family layout

### Requirement: The whole file is laid out around the record

While the layout record's `_ROOT` names a person of the file, the whole file SHALL be
laid out around that person. Each pinned card naming a person of the file SHALL stand
at its place, the spouses the person stands beside with them. Every other card SHALL be
laid out by the family layout around the pinned cards, with the guarantees it gives any
layout — generations in order, and no card overlapping another — and pulled toward the
place its `_CARD` gives, as a soft pull, so that the graph opens as it was written.
Where `_ROOT` names no person of the file, the whole file SHALL be laid out as if it
had no layout record, and the record SHALL be left as it is until the next change of
the arrangement, which SHALL write the root then in use and only the pins made since.

A `_CARD` that names no person of the file, a second `_CARD` of one person, and a `_POS`
that is missing or is not two numbers SHALL be skipped when the record is read, and the
next write SHALL write those people afresh or not at all. When no card is left pinned,
the next write SHALL remove the record instead.

The first drop in a file with no layout record SHALL record as its `_ROOT` the person
the whole file is laid out around at that moment.

#### Scenario: The root moved in the file
- **WHEN** a layout record names Marie as its root, and the reader moves Pierre's record to the top of the file in Source
- **THEN** the whole file is still laid out around Marie, and the pinned cards stand where they stood

#### Scenario: A pinned person removed
- **WHEN** the reader deletes the record of a pinned person in Source and then drops another card
- **THEN** the graph shows no gap for the removed person, and the record written holds no `_CARD` for them

#### Scenario: A malformed place
- **WHEN** a pinned card's `_POS` reads `left`
- **THEN** that person is laid out by the family layout as if unpinned, and the graph shows no error

### Requirement: A branch follows the whole file without pins

A branch SHALL be laid out as it is without an arrangement, around the person whose
branch it shows, and SHALL be drawn toward the places its cards take in the whole
file's arrangement, as a soft pull and not as pins, so that a branch of an arranged
file keeps the order the reader gave it where the branch allows. Showing a branch
SHALL NOT change the file.

#### Scenario: A branch of an arranged file
- **WHEN** the reader has put Ève before Irène in the whole file and chooses Marie's branch
- **THEN** Ève stands before Irène in the branch, and the file is byte for byte what it was

### Requirement: A file that cannot be written keeps the arrangement for the session

Where the tab cannot write the record — the file has changed since the graph was
drawn, or the tab refuses the change — the arrangement SHALL still be shown, and kept
until the file next changes or the tab is closed, and a notice SHALL say that the
arrangement was not saved to the file and why.

#### Scenario: A refused write
- **WHEN** the tab refuses the change a drop would write
- **THEN** the card stays where it was dropped, a notice says the arrangement was not saved to the file, and the file is byte for byte what it was

### Requirement: Reset removes the record

**Reset arrangement** SHALL remove the layout record and, in a GEDCOM 7 file, the
`TAG _DMR_LAYOUT` declaration where no other layout record remains, with the `SCHMA`
it stood under where that is then empty, as one change of the text; the whole file
SHALL then be laid out as without an arrangement.

#### Scenario: Reset
- **WHEN** the reader resets the arrangement of a 7.0 file whose only `SCHMA` line was the layout declaration
- **THEN** the file holds no layout record, no `TAG _DMR_LAYOUT` and no `SCHMA`, and the graph is laid out as it was before the first pin

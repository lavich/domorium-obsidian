## MODIFIED Requirements

### Requirement: The layout is optimised by weighted terms

The engine SHALL place clusters by an initial placement taken from the root and
the structure, and then improve it for at most a number of iterations the caller
gives and the time budget, keeping the best found, by minimising a sum of
weighted terms: the distance between related clusters, the crossings of lines, the
overlap of cards and clusters, a break in the order of generations, the
separation of the members of a family, and the movement from the initial
placement. The weights SHALL be given by the caller with defaults, and
the order of generations and the non-overlap of cards in a row SHALL be
constraints and not weights, so that no setting of a weight makes a shorter
layout beat one that keeps them, and, at default weights, a layout that crosses
fewer lines SHALL win over a shorter one. A card the caller pins at a position, as
the requirement on stability says, SHALL be exempt from the order of generations
and stand where it is pinned; every other card SHALL keep that order. The result
SHALL carry each term at the start and at the end.

#### Scenario: Fewer crossings than the start
- **WHEN** a file whose initial placement crosses lines is laid out
- **THEN** the final crossings are no more than the initial, and fewer where a better order exists

#### Scenario: No overlap
- **WHEN** any file is laid out
- **THEN** no two cards overlap

#### Scenario: Compactness does not beat order
- **WHEN** the weight of distance is raised far above the others
- **THEN** the layout still keeps the order of generations and overlaps no cards

#### Scenario: Reasonable lines
- **WHEN** the generated large file is laid out
- **THEN** the distance term of the energy at the end is no greater than at the start, and so is the term for the separation of a family's children

#### Scenario: A pinned card out of its generation
- **WHEN** a child's card is pinned at a position above its parents' row
- **THEN** the child's card stands there, every other card keeps the order of generations, and no card overlaps another

### Requirement: The layout is deterministic and stable

The same input and options SHALL give the same layout, bit for bit, on every run
and machine, and, to within a pixel, whatever order the children of a family
come in — the order of a person's marriages is information in the file and
decides who stands left, so it is not shuffled — provided the layout finishes within the work the engine allots it; a machine
too slow to finish it SHALL stop early at the best layout found, and SHALL NOT
fail. The layout SHALL NOT
depend on any state of the view. Where the caller gives the positions of an
earlier layout, they SHALL pull the new one as a soft constraint, so that a small
change to the file moves few cards. Where the caller pins cards, they SHALL stay
where the earlier layout, or the initial placement, put them. The caller SHALL also be
able to pin a card at a position of its own, along and across the generations, in a unit of
slots along a generation and of generation steps across them, measured from the
root's card; the card SHALL stand there in every direction, the spouses it stands
beside with it, whatever generation it belongs to. No other card SHALL overlap a
pinned card; where two cards are pinned so that they overlap, both SHALL stand where
they are pinned.

#### Scenario: The same twice
- **WHEN** a file is laid out twice with the same options
- **THEN** every card, node and line is at the same position both times

#### Scenario: Shuffled children
- **WHEN** the children inside each family are given in another order
- **THEN** the layout places every card at the same position, to within a pixel

#### Scenario: A small edit
- **WHEN** a file is laid out, one child is added to one family, and it is laid out again with the first layout as previous positions
- **THEN** the cards of other families have moved by no more than the room the new child needs

#### Scenario: A pinned card
- **WHEN** a card is pinned at its earlier position and the layout is run again
- **THEN** the card is at that position

#### Scenario: A card pinned at a position of its own
- **WHEN** a card is pinned two slots after the root's card and one and a half generation steps below it, and the file is laid out in each of the four directions
- **THEN** the card stands at that position in each, read along the turned axes, and no other card overlaps it

### Requirement: The lines keep what the file says

Each line SHALL keep the family, the child, the parents and the kind of the link
it joins, as the file states them, and edge routing SHALL NOT change them. Lines
SHALL turn only between generations, run through no card of a family they do not
belong to, and the lines of one family SHALL share a trunk. Two lines between the
same people SHALL both be present. A line that reaches a card pinned out of its
generation, or out of the gap between generations, SHALL still be drawn: it SHALL
leave the family's trunk and run at right angles to that card, turning where it
must, and SHALL run through no card it does not join where the cards' places leave
it a way.

#### Scenario: Adopted and birth
- **WHEN** a child has a birth family and an adoptive family
- **THEN** two lines reach the child, one of each kind, and neither runs through a card of an unrelated family

#### Scenario: A line to a card pinned above its parents
- **WHEN** a child's card is pinned above its parents' row
- **THEN** a line still joins the child to the family's node, running at right angles, and the family's other children keep their trunk

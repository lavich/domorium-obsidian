## ADDED Requirements

### Requirement: The reader arranges the cards

An **Arrange** button SHALL stand in the bordered box in the top corner of the canvas,
after the Direction button, of the same size as the other buttons there. Pressing it,
by pointer, touch or key, SHALL turn Arrange mode on and off, and the button SHALL
show which, as a pressed toggle. Arrange mode SHALL belong to the tab, SHALL be off
when a tab opens, and SHALL turn off when the tab leaves Graph mode. Escape SHALL turn
it off while the canvas has the focus. The button SHALL also open a menu holding
**Reset arrangement**, offered only while the file has a pin.

In Arrange mode:

- A drag that begins on a person's card SHALL move that card freely, following the
  pointer in every direction, into any generation or between generations, the
  spouses it stands beside moving with it. Nothing about generations SHALL limit
  where a card is moved: a person the file does not yet tie to the rest may belong
  to any generation. A drag that begins on the background SHALL move the
  graph. A press on a card that does not move before it is released SHALL select the
  person, as outside Arrange mode.
- Releasing the card SHALL pin it where it stands, the spouses beside it with it,
  and SHALL lay the rest of the graph out again around the pinned cards, the other
  cards moving from where they stood to where they now stand as the cards move on a
  change of scope, within the same limits. Where the card would overlap another
  pinned card, it SHALL be pinned at the nearest place where it overlaps none. A
  line to a card moved out of its generation SHALL still join it to its family. The view SHALL stay where it is.
- Each pinned card SHALL show a pin mark in a corner. The mark SHALL be reachable
  with the keyboard right after its card, SHALL say to assistive technology that it
  unpins the person it is on, and SHALL be activated by a press, Enter or Space.
  Activating it SHALL unpin the card, and the graph SHALL be laid out again with the
  same motion.
- While a person's card has the keyboard focus, the four arrow keys SHALL move that
  card a quarter of a slot along the generations or a quarter of a generation step
  across them per press, as the graph is drawn, and the card
  SHALL be pinned when no key has been pressed for 700 milliseconds, as one drop.
  The card SHALL keep the focus.
- Nothing SHALL change the order of the lines of a record; only the arrangement
  changes.

Outside Arrange mode the pin marks SHALL NOT be shown, and the graph SHALL behave as
it does with no arrangement, the pinned cards standing where they are pinned.

While a branch is shown, the Arrange button SHALL be disabled, its label saying that
the whole file is arranged; choosing a branch SHALL turn Arrange mode off.

**Reset arrangement** SHALL also be a command, available while the active GEDCOM tab
is in Graph mode and its file has a pin. Resetting SHALL unpin every card, and the
graph SHALL be laid out again with the motion of a change of scope.

How the arrangement is kept, read and applied is what the arrangement's own
specification, `genealogy-graph-arrangement`, says.

#### Scenario: Moving a card
- **WHEN** the reader turns Arrange mode on, presses on Irène's card, drags it two cards to the right and a hundred pixels down, and releases it
- **THEN** Irène's card stands two cards to the right and a hundred pixels below where it was, it shows a pin mark, a line still joins her to her parents' family, and the other cards have moved to make room

#### Scenario: Into another generation
- **WHEN** the reader drags the card of a person the file ties to no family up into the row of Marie's parents
- **THEN** the card stands in that row, and no card overlaps it

#### Scenario: A drag on the background in Arrange mode
- **WHEN** Arrange mode is on and the reader drags the background
- **THEN** the graph moves, and no card is pinned

#### Scenario: A click in Arrange mode
- **WHEN** Arrange mode is on and the reader clicks Marie's card without moving it
- **THEN** Marie is selected and nothing is pinned

#### Scenario: A couple moves together
- **WHEN** the reader drags Pierre's card in Arrange mode
- **THEN** Marie's card, standing beside his, moves with it and stays beside it

#### Scenario: Unpinning
- **WHEN** Arrange mode is on and the reader presses the pin mark on Irène's card
- **THEN** the mark is gone and Irène's card stands where the family layout puts it

#### Scenario: Turned
- **WHEN** the reader drags a card in a graph running from left to right and then turns it to top to bottom
- **THEN** the card keeps its distance from the root's card in slots and generation steps, read along the turned axes

#### Scenario: By the keyboard
- **WHEN** Arrange mode is on, Irène's card has the focus in a graph running from top to bottom, and the reader presses the right arrow four times and waits
- **THEN** Irène's card stands one slot further along her generation and is pinned, as one change

#### Scenario: A branch
- **WHEN** Arrange mode is on and the reader chooses Marie's branch
- **THEN** Arrange mode is off and the Arrange button is disabled until the whole file is shown again

#### Scenario: Reset
- **WHEN** the file has three pins and the reader chooses Reset arrangement in the Arrange button's menu
- **THEN** no card shows a pin mark, and the graph is laid out as it was before the first pin

## MODIFIED Requirements

### Requirement: Moving about the graph

The reader SHALL be able to move the graph by dragging it from anywhere, a card
included, except that in Arrange mode a drag that begins on a card moves the card,
as the requirement on arranging the cards says; a press that moves before it is
released SHALL NOT activate what it began on. A mouse wheel SHALL zoom around the pointer; a trackpad's two-finger
scroll SHALL move the graph and its pinch SHALL zoom; buttons floating over the top
corner of the graph, inside the same bordered box as the search icon, right after it, which
stay where they are as it moves, SHALL zoom in and out. **Fit** SHALL show the whole scope where the zoom range allows, and
otherwise as much of it as the farthest zoom shows, centred on it. The Direction
button SHALL stand in the same box, after **Fit**, and the Arrange button after it. Zoomed out
beyond the point where names can be read, cards SHALL be drawn without text.

A graph restored with the workspace, or shown again after the tab was in another
mode, SHALL be shown as it was left, unless the direction changed meanwhile, when it SHALL be opened as a graph never shown. Any other graph SHALL first be shown fitted
to its view where it can then be read, and otherwise at a readable size around
the first of these that is shown: the person the tab had selected when it was brought to the graph, the person whose branch it shows, the first card of the top
row. An edit of the file SHALL leave the view where it is. Changing the scope
SHALL show the new scope at a readable size around the person whose branch it now
shows, or, on returning to the whole file, around the person whose branch it
showed.

#### Scenario: Opening on a small file
- **WHEN** the graph of `curie.ged` is shown in a tab 1 400 pixels wide
- **THEN** every card of the file is in view, with its name

#### Scenario: Far out
- **WHEN** the reader zooms out until names could not be read
- **THEN** the cards are drawn as coloured boxes without names or years

#### Scenario: A drag that begins on a card
- **WHEN** Arrange mode is off and the reader presses on Marie's card, moves the pointer and releases it
- **THEN** the graph has moved, and Marie is not selected

#### Scenario: Choosing a branch
- **WHEN** the tab of `curie.ged` had Marie selected when it was switched to Graph
  mode and the reader chooses Irène's branch, and then returns to the whole
  file
- **THEN** the view is centred on Irène's card both times, at a readable size

#### Scenario: An edit keeps the view
- **WHEN** the reader has moved and zoomed the graph and then corrects a date in
  the source and returns to Graph mode
- **THEN** the graph shows the correction at the same position and zoom

#### Scenario: Another mode and back
- **WHEN** the reader has moved and zoomed the graph, switches to Timeline mode
  and then back to Graph mode
- **THEN** the graph is at the same position and zoom, and was not laid out again

#### Scenario: The search and the zoom side by side
- **WHEN** the graph of `curie.ged` is shown
- **THEN** the search icon, the zoom out, zoom in and Fit buttons, the Direction button and the Arrange button are in one bordered box
  in the top corner of the canvas, the buttons to the right of the icon, and none is
  at the bottom of the canvas

#### Scenario: The buttons of the box are one size
- **WHEN** the search and the zoom buttons are shown
- **THEN** the search icon and the zoom out, zoom in, Fit, Direction and Arrange buttons are squares of one size, at least 44
  pixels on a phone

#### Scenario: The zoom on a phone while the search is open
- **WHEN** the reader opens the search on a phone
- **THEN** the zoom buttons, the Direction button and the Arrange button are hidden while the field is open, so it has the room to be used, and are
  shown again when it closes

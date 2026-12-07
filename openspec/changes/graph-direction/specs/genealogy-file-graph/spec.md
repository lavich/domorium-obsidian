## ADDED Requirements

### Requirement: The reader turns the graph

The graph SHALL run its generations in one of four directions: top to bottom,
bottom to top, left to right and right to left, the oldest generation at the
start. Top to bottom SHALL be the default. One direction SHALL serve every graph
of every file. It SHALL be saved with the plugin's settings and kept across
restarts, and a change of it SHALL turn every graph that is open.

The direction SHALL be chosen in three places, which all change that one value:

- A **Direction** button in the bordered box in the top corner of the canvas,
  after **Fit**, of the same size as the other buttons there. Its icon SHALL show
  the current direction, and its label SHALL name it. Pressing it, by pointer, touch
  or key, SHALL open a menu of the four directions, named *Top to bottom*,
  *Bottom to top*, *Left to right* and *Right to left*, the current one checked.
  Choosing one SHALL turn the graph; choosing the current one, or closing the
  menu, SHALL change nothing.
- A **Graph direction** dropdown in the plugin's settings, with the same four
  choices. It SHALL show the value the button last chose.
- Four commands, one for each direction, available while the active GEDCOM tab
  is in Graph mode.

A card SHALL keep its size and stay upright in every direction, and its text
SHALL read as it does from top to bottom. Wherever this specification says a
row, above, below, left or right, it describes the graph running from top to
bottom; in another direction the same words SHALL apply along the turned axes:
a generation is a row or a column, *above* is towards the oldest generation,
and *left* is the start of a generation, which runs from top to bottom in a graph
running left or right. The search SHALL step through its matches by generation,
from the oldest, and along each generation from its start.

Turning the graph SHALL lay it out again in the new direction, with the same
people in the same order in each generation, and SHALL show it at a readable
size around the first of these that the new layout shows: the selected person,
the person whose branch is shown, the person whose card was nearest the centre
of the view. The branch shown, the selection and the search SHALL be kept. The
cards that are drawn before and after SHALL glide from their old places to their
new ones, and the lines and nodes SHALL fade in after them, as for a change of
scope, under the same limits: at once for a reader who asks for reduced motion,
and at once where more than 400 cards are drawn before or after. A graph that
is not shown when the direction changes, in a tab in another mode or a tab
not in view, SHALL be laid out in the new direction when it is next shown, and
SHALL then open around the same person, not at the view it was left at.

#### Scenario: The default
- **WHEN** a reader who has never chosen a direction opens the graph of `curie.ged`
- **THEN** its generations run from top to bottom, and the Direction button is
  in the box after **Fit**, its label naming *Top to bottom*

#### Scenario: Left to right
- **WHEN** the reader presses the Direction button and chooses *Left to right*
- **THEN** Eugène, Sophie-Claire, Władysław and Bronisława Boguska stand in the
  leftmost column, Irène and Ève in a column to the right of Pierre and Marie,
  Pierre Curie stands above Marie with the node showing `’95` between them,
  every card is as wide and as tall as before, and its text is upright

#### Scenario: Bottom to top
- **WHEN** the reader chooses *Bottom to top*
- **THEN** the oldest generation is the bottom row, Pierre Curie still stands to
  the left of Marie, and the lines from the Curies' node run up to Irène and Ève

#### Scenario: The same lines
- **WHEN** the graph of `curie.ged` is turned into each of the four directions
- **THEN** each shows eleven lines that cross nowhere, each turning only at right
  angles with rounded corners

#### Scenario: The menu marks the current direction
- **WHEN** the graph runs from left to right and the reader opens the Direction menu
- **THEN** the menu lists the four directions, *Left to right* checked

#### Scenario: Keeping the selected person
- **WHEN** Marie is selected and the reader turns the graph from top to bottom to
  right to left
- **THEN** the view is centred on Marie's card at a readable size, she is still
  selected, and the cards glide to their new places

#### Scenario: Keeping the branch
- **WHEN** the graph shows Irène's branch, no one is selected, and the reader
  turns it
- **THEN** it still shows Irène's branch, centred on her card

#### Scenario: The setting and the button are one value
- **WHEN** the reader chooses *Left to right* with the Direction button and then
  opens the plugin's settings
- **THEN** **Graph direction** shows *Left to right*; choosing *Top to bottom*
  there turns the open graph back, and its button then names *Top to bottom*

#### Scenario: Every open graph turns
- **WHEN** two tabs show the graphs of two files and the reader chooses *Right to
  left* in one of them
- **THEN** both graphs run from right to left

#### Scenario: Kept across a restart
- **WHEN** the reader chooses *Bottom to top* and restarts the app
- **THEN** the graph opens running from bottom to top

#### Scenario: A tab in another mode
- **WHEN** a tab of `curie.ged` was in Timeline mode, Marie selected, while the
  reader turned the graph in another tab, and is then switched to Graph mode
- **THEN** its graph runs in the new direction, centred on Marie

#### Scenario: A command
- **WHEN** the active tab is in Graph mode and the reader runs the command for
  *Left to right* from the palette
- **THEN** the graph runs from left to right; in a tab in Timeline mode the four
  commands are not offered

#### Scenario: Reduced motion
- **WHEN** the reader's system asks for reduced motion and the reader turns the graph
- **THEN** the turned graph is shown at once, with no card moving or fading

#### Scenario: A large file
- **WHEN** a file of 10 000 people is shown whole and the reader turns it
- **THEN** the turned graph is shown at once, laid out within the time budget of
  the requirement on size, and dragging and zooming keep up with the pointer as
  before

#### Scenario: On a phone
- **WHEN** the reader taps the Direction button on a phone
- **THEN** the button is at least 44 pixels square and the menu of four
  directions opens, each choice reachable by touch

## MODIFIED Requirements

### Requirement: Generations run in the chosen direction, and couples stand together

Each generation of the file SHALL be one row of cards, which no card leaves, the oldest at the top where the graph runs from top to bottom and at the start of the graph in another direction, a person standing in the generation the timeline of the file gives them: a person with no parents in the file, and no spouse standing below them, stands one row above the highest-standing of their children in the file, and in the first row only where they have none. Children of one family SHALL NOT stand at different heights for their years of birth. A person
and their spouses in the same generation SHALL stand side by side, a husband to
the left of his wife; a person married more than once SHALL stand between two
of their spouses. Where a couple's families are both in the graph, the
husband's parents and siblings SHALL tend to stand to the left of the couple and
the wife's to the right.

Each couple SHALL be joined through a family node between them. The node SHALL
show the year of the marriage, in its last two digits after an apostrophe, and
SHALL be drawn hollow where no marriage is dated. Spouses who stand in different
generations SHALL still be joined through their family node. A family with
one parent in the graph SHALL have no node, and its lines SHALL leave from that
parent's card.

#### Scenario: Pierre and Marie
- **WHEN** the graph of `curie.ged` is shown
- **THEN** Pierre Curie's card stands to the left of Marie's, with a node showing
  `’95` between them; Jacques stands to the left of Pierre Curie, and Zofia,
  Józef, Bronisława Dłuska and Helena to the right of Marie

#### Scenario: The parents of each side
- **WHEN** the graph of `curie.ged` is shown
- **THEN** Eugène and Sophie-Claire stand in the top row to the left of
  Władysław and Bronisława Boguska

#### Scenario: Both sides of every couple
- **WHEN** a pedigree of five generations is shown, in which both partners of most couples have parents in the file
- **THEN** no line crosses another, and at every level the parents and forebears of a couple's husband stand to the left of those of his wife

#### Scenario: A marriage with no date
- **WHEN** the graph of `curie.ged` is shown
- **THEN** the node between Eugène and Sophie-Claire is hollow, and the nodes of
  the other four couples show `’60`, `’95`, `’26` and `’54`

#### Scenario: A man with no parents whose daughter marries down
- **WHEN** a man with no parents in the file has a daughter who marries a man whose own father and grandfather are in the file
- **THEN** the man stands one row above his daughter, in the row of the husband's father, and not in the top row with the husband's grandfather

#### Scenario: A man with children in two generations
- **WHEN** a man with no parents in the file has a son in the second row and a daughter in the third
- **THEN** he stands in the first row, one above the higher of the two, and both lines reach their children

#### Scenario: The Curie file keeps its rows
- **WHEN** the graph of `curie.ged` is shown
- **THEN** every card stands in the row it stood in before, Eugène and Sophie-Claire and Władysław and Bronisława Boguska in the top row

#### Scenario: Brothers of different ages
- **WHEN** two brothers were born in 1901 and 1914
- **THEN** their cards stand in one row, and the elder stands to the left of the younger unless that crosses more lines

### Requirement: Moving about the graph

The reader SHALL be able to move the graph by dragging it from anywhere, a card
included; a press that moves before it is released SHALL NOT activate what it
began on. A mouse wheel SHALL zoom around the pointer; a trackpad's two-finger
scroll SHALL move the graph and its pinch SHALL zoom; buttons floating over the top
corner of the graph, inside the same bordered box as the search icon, right after it, which
stay where they are as it moves, SHALL zoom in and out. **Fit** SHALL show the whole scope where the zoom range allows, and
otherwise as much of it as the farthest zoom shows, centred on it. The Direction
button SHALL stand in the same box, after **Fit**. Zoomed out
beyond the point where names can be read, cards SHALL be drawn without text.

A graph restored with the workspace, or shown again after the tab was in another
mode, SHALL be shown as it was left, unless the direction changed meanwhile. Any other graph SHALL first be shown fitted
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
- **WHEN** the reader presses on Marie's card, moves the pointer and releases it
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
- **THEN** the search icon, the zoom out, zoom in and Fit buttons and the Direction button are in one bordered box
  in the top corner of the canvas, the buttons to the right of the icon, and none is
  at the bottom of the canvas

#### Scenario: The buttons of the box are one size
- **WHEN** the search and the zoom buttons are shown
- **THEN** the search icon and the zoom out, zoom in, Fit and Direction buttons are squares of one size, at least 44
  pixels on a phone

#### Scenario: The zoom on a phone while the search is open
- **WHEN** the reader opens the search on a phone
- **THEN** the zoom buttons and the Direction button are hidden while the field is open, so it has the room to be used, and are
  shown again when it closes

## RENAMED Requirements

- FROM: `### Requirement: Generations run from top to bottom, and couples stand together`
- TO: `### Requirement: Generations run in the chosen direction, and couples stand together`

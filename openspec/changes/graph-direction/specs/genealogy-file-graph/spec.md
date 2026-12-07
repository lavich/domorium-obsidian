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
  choices, whose description says it applies to the graph of the genealogy
  interface. It SHALL show the value the button last chose.
- Four commands, one for each direction, available while the active GEDCOM tab
  is in Graph mode.

Choosing a direction SHALL change nothing else in any tab: the text, the cursor,
the undo history and the open panels of a tab in Source mode SHALL stay as they
were.

A card SHALL keep its size and stay upright in every direction, and its text
SHALL read as it does from top to bottom. Wherever this specification describes
the graph with the words row, top, bottom, above, below, under, up, down, height,
vertical, left, right, across or horizontal, it describes the graph running from
top to bottom; in another direction the same words SHALL apply along the turned
axes: a generation is a row or a column, *above*, *top* and *up* are towards the
oldest generation, *left* is the start of a generation, which runs from top to
bottom in a graph running left or right, and *vertical* is the axis of the
generations.

Turning a graph that is shown SHALL lay it out again in the new direction, with
the same people in the same order in each generation, keeping the zoom, the
branch shown, the selection and the search's query and matches; the step through
the matches SHALL start over, as after a change of scope. One person SHALL anchor
the turn, the first of these that the new layout shows: the selected person, the
person whose branch is shown, the person whose card was nearest the centre of
the view. Where the anchor's card was in view, it SHALL stay where it was on the
screen, and the other cards that are drawn before or after SHALL turn around it,
gliding from their old places on the screen to their new ones, while the lines
and nodes fade in after them; a card that ends outside the drawn area SHALL be
seen gliding out before it goes. The motion SHALL keep the limits of a change of
scope: none for a reader who asks for reduced motion, and none where more than
400 cards are drawn before or after. Where the anchor's card was out of view,
the turned graph SHALL be shown at once, centred on it, with no card moving.

A graph that is not shown when the direction changes — in a tab in another mode,
behind another tab, or saved with the workspace — SHALL be laid out in the new
direction when it is next shown, and SHALL be opened by the rule for a graph
never shown.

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

#### Scenario: The same lines and order
- **WHEN** the graph of `curie.ged` is turned into each of the four directions
- **THEN** each generation holds the same people in the same order, and each
  shows eleven lines that cross nowhere, each turning only at right angles with
  rounded corners

#### Scenario: The menu marks the current direction
- **WHEN** the graph runs from left to right and the reader opens the Direction menu
- **THEN** the menu lists the four directions, *Left to right* checked

#### Scenario: Turning around the selected person
- **WHEN** Marie is selected, her card is in view, and the reader turns the graph
  from top to bottom to right to left
- **THEN** Marie's card stays where it was on the screen at the same zoom, she is
  still selected, and the other cards turn around her to their new places

#### Scenario: Turning around the branch
- **WHEN** the graph shows Irène's branch, no one is selected, and the reader
  turns it
- **THEN** it still shows Irène's branch, and her card is the one that does not move

#### Scenario: Turning keeps the search
- **WHEN** the reader has searched for `joliot` and stepped to the third match, and
  turns the graph
- **THEN** the four Joliot cards still stand out and the field reads «4 matches»

#### Scenario: The source keeps its undo history
- **WHEN** the reader has typed in one tab of `curie.ged` in Source mode and turns
  the graph in another tab
- **THEN** undo in the first tab still takes back what was typed

#### Scenario: The setting and the button are one value
- **WHEN** the reader chooses *Left to right* with the Direction button and then
  opens the plugin's settings
- **THEN** **Graph direction** shows *Left to right*; choosing *Top to bottom*
  there turns the open graph back, and its button then names *Top to bottom*

#### Scenario: Every open graph turns
- **WHEN** two tabs show the graphs of two files side by side and the reader
  chooses *Right to left* in one of them
- **THEN** both graphs run from right to left

#### Scenario: Kept across a restart
- **WHEN** the reader chooses *Bottom to top* and restarts the app
- **THEN** the graph opens running from bottom to top

#### Scenario: A tab in another mode
- **WHEN** a tab of `curie.ged` was in Timeline mode while the reader turned the
  graph in another tab, and is then switched to Graph mode in a tab 1 400 pixels
  wide
- **THEN** its graph runs in the new direction and is opened by the rule for a
  graph never shown, every card in view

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

Each generation of the file SHALL be one row of cards, which no card leaves, the oldest at the top where the graph runs from top to bottom, and at the start of the graph in another direction, a person standing in the generation the timeline of the file gives them: a person with no parents in the file, and no spouse standing below them, stands one row above the highest-standing of their children in the file, and in the first row only where they have none. Children of one family SHALL NOT stand at different heights for their years of birth. A person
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

### Requirement: The graph is a mode of the file's tab

A GEDCOM tab SHALL offer a **Graph** mode that shows the whole of its file as
the graph of the file, in the tab itself, with no tab of its own. The tab SHALL
enter it from the mode control in its header, from a command, and from the tab's
menu, as the requirement on the mode control of a GEDCOM tab says. Entering it
SHALL NOT open another tab.

The graph SHALL show the file as the tab holds it, including text typed in the
tab and not yet saved, and SHALL show every later change to it: at once while the
tab is in view, and the next time it is brought into view otherwise. It SHALL
keep its scope, position and zoom across leaving the mode and coming back and
across closing and reopening the workspace, unless the direction of the graph
changed meanwhile, and SHALL stay on the file when it is renamed or moved, as the
tab does.

Nothing in the graph SHALL write to the file.

#### Scenario: Choosing it from the mode control
- **WHEN** `curie.ged` is open in Source mode and the reader chooses Graph from
  the mode control in its header
- **THEN** the same tab shows the graph of `curie.ged`, with a card for each of
  its 17 people in four generations, and no new tab is open

#### Scenario: An edit not yet saved
- **WHEN** the reader changes Marie's year of death to 1935 in Source mode, the
  file is not yet saved, and the reader switches to Graph mode
- **THEN** her card in the graph reads `1867–1935`

#### Scenario: Changed on disk while out of view
- **WHEN** a tab in Graph mode is behind another tab and the file is changed on
  disk so that Marie's year of death is 1935, and the reader brings the tab to the
  front
- **THEN** her card reads `1867–1935`

#### Scenario: The file is renamed
- **WHEN** the tab of `curie.ged` is in Graph mode and the file is renamed to
  `family.ged`
- **THEN** the tab is named `family.ged` and still shows the graph

#### Scenario: Leaving the mode and coming back
- **WHEN** the tab is in Graph mode on Irène's branch, zoomed in and moved, and
  the reader switches to Timeline mode and then back to Graph mode
- **THEN** the graph shows Irène's branch at the same zoom and position

#### Scenario: Restored with the workspace
- **WHEN** a tab of `curie.ged` is in Graph mode on Irène's branch, zoomed in and
  moved, and Obsidian is restarted
- **THEN** the tab shows the graph of Irène's branch at the same zoom and position

#### Scenario: Restored after the direction changed
- **WHEN** a tab of `curie.ged` was left in Graph mode, zoomed in and moved, running
  from top to bottom, and the workspace is restored after the direction was set
  to *Left to right*
- **THEN** the graph runs from left to right and is opened by the rule for a view
  never shown, not at the old zoom and position

### Requirement: A person's card is marked as selected

The graph SHALL mark one person's card as **selected** when the person is the
tab's selected record, however it was selected: by activating a card, from a
row of the list, from the record card, by a link or by the cursor in Source mode. Where
the selection came from outside the graph, the view SHALL centre on the card at a
readable zoom, gliding there rather than jumping unless the reader has asked for
reduced motion or the card is further away than a glide can show without a streak,
as stepping to a match does; where it came from activating a card of the graph, the
view SHALL NOT move. A selection made from outside the graph while the tab was behind another tab, in another mode or not yet drawn SHALL, when the graph is shown, centre on the card; one that the reader switched into the view with, SHALL also centre on the card, as the reader has just chosen this view; one restored with the workspace SHALL mark the card without moving a view that has a position in the direction the graph now runs. The mark SHALL be unlike the light of pointing and unlike the ring of the
search's current match, SHALL stay while the pointer lights other people and while
the reader searches, and SHALL stay until another record is selected or the
selection ends. Where the person is not in the branch shown and the view is asked
to move to them, the graph SHALL show their branch, with the way back to the whole
file. The selection SHALL belong to the person, not to what is drawn: a card out of
view, outside a scope the reader has narrowed, or absent from a text that has
changed SHALL show the mark again when it is drawn, and every card of a person drawn
more than once SHALL carry it. Searching, and changing the scope, SHALL NOT end it.
Selecting SHALL NOT open a page, change the mode or write to the file.

#### Scenario: Selecting Pierre from the list
- **WHEN** the tab is in List mode, the reader activates Pierre Curie's row, and then
  switches to Graph mode
- **THEN** his card is marked selected and centred, and the record card shows him

#### Scenario: Selecting Pierre from the record card
- **WHEN** the tab is in Graph mode and the reader activates Pierre Curie among
  Marie's relatives in the record card
- **THEN** his card is marked selected and the graph glides to it

#### Scenario: The mark outlasts hover and search
- **WHEN** Pierre Curie is selected, the pointer rests on Marie's card and the
  reader types `joliot` and presses Enter
- **THEN** Pierre Curie's card still carries the selected mark, apart from the
  light on Marie's and the ring on Frédéric's

#### Scenario: A card out of view and back
- **WHEN** Pierre Curie is selected and the reader moves the graph until his card
  is out of the drawn window, and then back
- **THEN** his card carries the selected mark again

#### Scenario: Another selection
- **WHEN** Pierre Curie is selected and the reader activates Irène's card
- **THEN** only Irène's card is marked selected

#### Scenario: A person outside the branch
- **WHEN** the graph shows Marie's branch and the reader follows
  `[[curie.ged#@I5@]]`
- **THEN** the graph shows Zofia's branch, with her card selected

#### Scenario: Selected while the tab is behind another
- **WHEN** a tab in Graph mode is behind another tab and the reader follows
  `[[curie.ged#@I2@]]`, and then brings the tab to the front
- **THEN** the graph shows his card selected and centred, and no page was opened

#### Scenario: Selected in Source and then shown
- **WHEN** the reader follows `[[curie.ged#@I2@]]` while the tab is in Source mode,
  and then switches to Graph mode
- **THEN** his card is marked selected and the graph is centred on it

#### Scenario: Switching to Graph mode with a selection
- **WHEN** Marie is selected, the graph was zoomed in and moved, the reader
  switched to Timeline mode and then back to Graph mode
- **THEN** Marie's card is marked selected and the graph is centred on it

#### Scenario: Restored with the workspace
- **WHEN** Marie is selected in a tab in Graph mode, zoomed in and moved, and
  Obsidian is restarted
- **THEN** the graph is at that zoom and position, with Marie's card marked

### Requirement: A change of scope moves the cards

Choosing a person's **Branch**, choosing it again, and returning to the whole file
SHALL show the new scope by moving the cards that stand in both the old and the new
layout from where they stood to where they stand now, over the time and with the
easing of the glide of the view, while the view glides. Cards new to the picture
SHALL fade in and cards that leave it SHALL fade out where they stood and SHALL
NOT be reachable meanwhile. The lines and family nodes SHALL not be shown while the
cards move, and SHALL fade in as the cards arrive. A reader who asks for reduced
motion, and a picture in which more than 400 cards are drawn before or after the
change, SHALL see the change at once. Turning the graph moves the cards as the requirement on turning it says. Opening the graph, an edit of the file, the
search and the zoom SHALL NOT move cards, and nothing in the motion SHALL lay the
graph out again.

#### Scenario: Choosing Branch
- **WHEN** the reader chooses Irène's branch in the graph of `curie.ged`
- **THEN** the cards of her branch glide to their new places, the cards of the other seven people fade out where they stood, and the lines and family nodes appear once the cards have arrived

#### Scenario: Returning to the whole file
- **WHEN** the reader returns from a branch to the whole file
- **THEN** the cards of the branch glide to their places in the whole, the others fade in, and the lines return after them

#### Scenario: Reduced motion
- **WHEN** the reader's system asks for reduced motion and the reader chooses a branch
- **THEN** the new scope is shown at once, with no card moving or fading

#### Scenario: A large picture
- **WHEN** more than 400 cards would be drawn after the change of scope
- **THEN** the change is shown at once, and the choice does not wait on any motion

#### Scenario: A card that is leaving
- **WHEN** a card fades out during a change of scope
- **THEN** the reader cannot point at it, focus it or select it, and it is gone from the graph when the fade ends

#### Scenario: Opening is not a move
- **WHEN** the graph of a file is shown for the first time, or the file is edited
- **THEN** no card moves or fades

### Requirement: Finding a person

The graph SHALL offer a search by name that fades the cards that do not match.
The search SHALL be an icon floating over the canvas, in the top corner
beside the zoom buttons, that is replaced by a field when it is pressed, the icon fading away as the
field grows and taking no place beside it, and the field SHALL take the focus; the
graph SHALL NOT have a toolbar for it. The open field SHALL grow away from the
zoom buttons and SHALL NOT cover them. The field SHALL have a cross that
erases the text and leaves the field open. Escape, and the cross of an empty
field, SHALL close the field back to the icon, as SHALL leaving it empty; a
field with text SHALL stay open and keep its matches faded.

The open field SHALL show how many cards match — «4 matches», or «No results»
where none does — and, once the reader has stepped, which match the view is on,
as «3 / 4». Two buttons beside it, previous and next, and Enter and Shift+Enter
in the field, SHALL move the view to the previous and the next match, in the
order of the generations from the oldest and of the cards from the start of each: the
first step forward goes to the first match and the first step back to the last,
and each step past either end comes round to the other. The view SHALL centre on
the card at a readable zoom, and the card SHALL carry a ring of its own, unlike
that of the light of pointing, while the other matches stay lit and the rest
faded. The view SHALL glide there rather than jump, unless the reader has asked
for reduced motion or the card is further away than a glide can show without a
streak, when it SHALL jump; a drag, the wheel or a key SHALL take over from a
glide at the place it has reached. The buttons SHALL be disabled where nothing matches, and pressing one
with a mouse or a key SHALL leave the focus in the field.

#### Scenario: Searching
- **WHEN** the reader types `joliot` in the graph of `curie.ged`
- **THEN** the cards of Frédéric, Irène, Hélène and Pierre Joliot stand out and
  the others fade

#### Scenario: Going from match to match
- **WHEN** the reader has typed `joliot` and presses Enter three times
- **THEN** the view moves to Frédéric's card, then to Irène's, then to Hélène's

#### Scenario: Gliding to a match
- **WHEN** the reader presses the next button with `joliot` typed
- **THEN** the view passes through intermediate positions to Frédéric's card with
  the cards of the whole path already drawn, and a drag begun on the way stops it
  where it is; where reduced motion is asked for the view jumps

#### Scenario: Counting the matches
- **WHEN** the reader types `joliot`, and then presses the next button
- **THEN** the counter reads `4 matches`, and then `1 / 4` with Frédéric's card
  centred and ringed

#### Scenario: Going back past the first match
- **WHEN** the view is on the first of the four matches and the reader presses
  the previous button
- **THEN** the view is on Pierre Joliot's card and the counter reads `4 / 4`

#### Scenario: Coming round after the last match
- **WHEN** the view is on the last of the four matches and the reader presses
  Enter
- **THEN** the view is on Frédéric's card and the counter reads `1 / 4`

#### Scenario: No results
- **WHEN** the reader types `zzz`
- **THEN** the counter reads `No results`, both buttons are disabled and no
  card is ringed

#### Scenario: Opening the search
- **WHEN** the reader presses the search icon in the graph of `curie.ged`
- **THEN** the icon is replaced by a field that has the focus, no search icon
  is left beside it, and the toolbar band above the canvas does not exist

#### Scenario: Clearing the search
- **WHEN** the reader has typed `joliot` and presses the cross
- **THEN** the field is empty and stays open, and no card is faded

#### Scenario: Closing the search
- **WHEN** the field is empty and the reader presses Escape
- **THEN** the field closes back to the icon, which has the focus

#### Scenario: Opening the search beside the zoom
- **WHEN** the reader presses the search icon
- **THEN** the field grows away from the zoom buttons, which stay where
  they were and uncovered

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

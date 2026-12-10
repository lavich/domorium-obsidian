# genealogy-file-graph Specification

## Purpose
The graph of one whole GEDCOM file: every person as a card, generations in the
direction the reader chooses, couples joined by their family and lines to their children, laid out
to cross as little as possible, in a tab of its own beside the person pages.

## Requirements

### Requirement: A card is a person, coloured by surname

Each person the file declares with an identifier SHALL have a card showing,
from top to bottom, their given names, their surname and their years of life,
written as the timeline of the file writes them. A card SHALL show no picture, and
every card SHALL be of one height; a name the record writes with no surname SHALL
stand on one line. A card's background SHALL be tinted by the person's whole surname, in the colour the timeline gives their bar: surnames that differ only in a gendered ending, or are one name in two scripts, SHALL be tinted almost alike, surnames with little in common far apart, and a card of a person with no surname SHALL be grey. The lines of the card SHALL be written in an ink that reads at 4.5:1 on its tint, in the light scheme and in the dark. A line
too long for its card SHALL be cut short, and the name given in full when the
pointer rests on the card. Far out, no text SHALL be drawn. The graph SHALL
NOT label generations.

#### Scenario: Marie's card
- **WHEN** the graph of `curie.ged` is shown
- **THEN** Marie's card shows `Marie`, then
  `Skłodowska-Curie`, then `1867–1934`, and is tinted by her surname, `Skłodowska-Curie`, and Pierre Curie's by his, `Curie`, in a different colour; a line wider than the card is cut with an ellipsis, so in a
  wide font her surname may be cut

#### Scenario: A card without a portrait
- **WHEN** the graph of `curie.ged` is shown, whose people have pictures
- **THEN** no card shows a picture, Jacques's card begins with `Jacques` over
  `Curie`, and every card is of one height

#### Scenario: No labels for generations
- **WHEN** the graph of `curie.ged` is shown
- **THEN** no generation is named or numbered anywhere in it

#### Scenario: Two spellings of one surname
- **WHEN** a file has `Лобанов` and `Лобанова`
- **THEN** their cards are tinted in hues that are almost the same, and `Сидорова`'s is far from them

#### Scenario: Readable in both schemes
- **WHEN** the graph of `curie.ged` is shown in the light scheme and then in the dark
- **THEN** the lines of every card read at 4.5:1 on its tint in both

#### Scenario: Without a surname
- **WHEN** a person's name states no surname
- **THEN** their card is grey

### Requirement: Lines run from a family to each child, crossing as little as possible

A line SHALL run from each family node, or from the card of a family's one
parent in the graph, to the card of each of its children in the graph, meeting
the child's own card. Lines SHALL be made of vertical and horizontal stretches that turn at right angles with rounded corners, never as an S, and so SHALL the joins between a family node and its spouses; the lines of one family SHALL run across between two rows at one height, and the lines of families whose runs would overlap in that gap at heights of their own. A line to a child more than one
generation below SHALL pass through the rows between in a lane of its own,
where no card stands.

The order of the cards in each row SHALL be chosen by laying the file out by family, as the family layout requires, to cross as few lines as the graph can find within the time budget the requirement on size gives it, brothers and sisters standing from the eldest at the left to the youngest at the right wherever that crosses no more lines than any other order the graph found; the cards are then placed as close above their children and below their parents as that order and the room between cards allow. Lines of one family SHALL leave its node, or its one parent's card, together and part only near the cards of the children, so that a family's children hang from one shared trunk. Several lines between the same two people, where they are related in more than one way, SHALL each be drawn and SHALL NOT lie over one another. No two cards SHALL overlap.

In a file that holds an arrangement, the lines SHALL be drawn as
`genealogy-graph-arrangement` says, the order of this requirement SHALL NOT be sought,
and two cards SHALL overlap where the reader put them so.

#### Scenario: The Curie file
- **WHEN** the graph of `curie.ged` is shown whole
- **THEN** eleven lines run from the families to the children, and no two of
  them cross

#### Scenario: A line across a generation
- **WHEN** a man marries his sister's daughter, so that he stands beside her two
  generations below his parents
- **THEN** the line from his parents' family reaches his card through a lane in
  his sister's row, and no card stands in that lane

#### Scenario: Right angles with rounded corners
- **WHEN** the graph of any file is shown
- **THEN** every line, and every join between a family node and a spouse, runs only up, down or across and turns at a rounded corner, and none is drawn as an S

#### Scenario: Children share a trunk
- **WHEN** the graph of `curie.ged` is shown
- **THEN** the lines from the Curies' family node to Irène and Ève leave the node as one line and part only above their cards

#### Scenario: A person who is both child and spouse of one family
- **WHEN** a file declares a family whose husband is also listed as its child
- **THEN** both the line to the child and the join to the spouse are drawn, and the two do not lie over one another

#### Scenario: A crossing that cannot be avoided
- **WHEN** no order of a row crosses fewer lines than the order shown
- **THEN** the elder brother stands to the left of the younger

### Requirement: Pointing at a person lights their family

Pointing at a person's card, or giving it the keyboard focus, SHALL light that
card, the cards of every person of their branch — their ancestors, their
descendants and the spouses of everyone so shown — and SHALL fade every other
card, until the pointer or the focus leaves. The lines and the family nodes SHALL
be neither lit nor faded: they stay as they are. The pointer SHALL light a person
only once it has rested on them a moment, and put the light out only once it
has rested off them as long, so that a sweep across cards does not flicker; the
keyboard's focus and a touch SHALL light at once. Lighting and fading SHALL be
eased in over a moment, except where the reader's system asks for reduced
motion. Lighting SHALL NOT lay the graph out or draw it again.

Pointing at a family node, or giving it the keyboard focus, SHALL show its
spouses, the date of the marriage as the file writes it and its place, or that
it has no date, and how many children the family has.

#### Scenario: Pointing at Marie
- **WHEN** the reader points at Marie's card in the graph of `curie.ged`
- **THEN** the cards of Marie, Władysław, Bronisława Boguska, Pierre Curie, Irène,
  Ève, Frédéric Joliot, Henry Richardson Labouisse, Hélène and Pierre Joliot are
  lit, and the cards of her sisters and brothers, of Eugène Curie and of
  Sophie-Claire fade, while no line and no family node changes

#### Scenario: Pointing at Hélène
- **WHEN** the reader points at Hélène's card
- **THEN** the cards of Hélène, Frédéric and Irène, Pierre Curie and Marie, and
  Eugène, Sophie-Claire, Władysław and Bronisława Boguska are lit, and Ève fades

#### Scenario: Pointing at the Curies' family node
- **WHEN** the reader points at the node between Pierre Curie and Marie
- **THEN** it shows Pierre Curie ⚭ Marie Skłodowska-Curie, married
  `26 JUL 1895` in Sceaux, France, and 2 children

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
order of the generations from the oldest and of the cards from the start of each — in an
arranged file, of the cards' places across the generations and then along them: the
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

### Requirement: A branch scope shows one person's ancestors and descendants

The reader SHALL be able to choose, from a person's card, to show only that
person's branch: the same people the timeline of the file shows for that person —
all their ancestors, all their descendants, and the spouses of everyone so shown.
No number of generations SHALL limit a branch and none SHALL be offered. The graph
SHALL say whose branch it shows and how many of the file's people that is,
SHALL return to the whole file on request, and SHALL show the rows of a branch
without empty rows between them — in an arranged file, its cards at the places the
arrangement gives them, gaps included. Choosing Branch again on the person whose
branch is shown SHALL return to the whole file, and that person's Branch SHALL
read as pressed while their branch is shown. While the whole file is shown, no
line about the scope SHALL be shown. A scope saved with numbers of generations
SHALL be read as the branch of its person.

A file of more than 500 people SHALL show its graph, the first time the tab does,
on the branch of the person the tab had selected when it was brought to the graph
— in Source mode, the person of the record at the cursor — or of the first person
the file declares where neither names one. A smaller file
SHALL open on all of it. Once the tab has shown the graph, the scope the reader
leaves it on SHALL be kept, the whole file included.

#### Scenario: Irène's branch
- **WHEN** the reader chooses Irène's branch in the graph of `curie.ged`
- **THEN** four rows show Eugène, Sophie-Claire, Władysław and Bronisława
  Boguska; Pierre Curie and Marie; Frédéric and Irène; Hélène and Pierre Joliot
  — and the graph says this is 10 of 17 people

#### Scenario: Branch again
- **WHEN** Irène's branch is shown and the reader chooses Branch on Irène's card
- **THEN** the whole file is shown, centred on Irène's card, and no line about
  the scope is shown

#### Scenario: No ancestors and no descendants
- **WHEN** the reader shows the branch of Henry Richardson Labouisse, who has no
  parents and no children in the file
- **THEN** one row shows him and Ève

#### Scenario: Marie's branch
- **WHEN** the reader chooses Marie's branch
- **THEN** all her descendants down to Hélène and Pierre Joliot are shown, with
  their spouses, and the graph says this is 10 of 17 people, with no control for
  a number of generations

#### Scenario: A saved scope with numbers
- **WHEN** a tab is restored whose saved graph scope names Marie with `up` 0 and
  `down` 0
- **THEN** the graph shows Marie's whole branch, and the state it saves again has
  no `up` or `down`

#### Scenario: A large file
- **WHEN** a file of 2 000 people is open in Source mode with the cursor inside one
  person's record and the reader switches the tab to Graph mode
- **THEN** the graph shows that person's branch, with the way back to the whole
  file

#### Scenario: A large file opened as a graph
- **WHEN** Graph is the mode the reader last chose and the reader opens a file of
  2 000 people
- **THEN** the graph shows the branch of the first person the file declares

#### Scenario: The whole file, chosen, stays
- **WHEN** the reader returns a large file's graph to the whole file, switches to
  Source mode and back to Graph mode
- **THEN** the whole file is shown

### Requirement: Moving about the graph

The reader SHALL be able to move the graph by dragging it, as the requirement on
moving the cards says which drags move the graph and which move a card; a press that
moves before it is released SHALL NOT activate what it began on. A mouse wheel SHALL zoom around the pointer; a trackpad's two-finger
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
row — in an arranged file, the card whose place comes first across the generations and
then along them. An edit of the file SHALL leave the view where it is. Changing the scope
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
- **WHEN** a branch is shown and the reader presses on Marie's card, moves the pointer and releases it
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

### Requirement: The graph holds up at size

The graph of a file of any size shown whole SHALL be laid out within a time
budget — the ordering of the cards stops improving after a quarter of a second
and the whole optimisation of the layout after half a second, keeping the best found — and SHALL always
finish, however tangled the file, including a file in which one person is their own
ancestor or the same ancestor is reached by many paths, once for each reading of the file and scope:
pointing, dragging, zooming and searching SHALL NOT lay it out again. The graph SHALL draw
only the shapes in view and near it, and SHALL keep up with the pointer.

#### Scenario: A file of 10 000 people
- **WHEN** a file of 10 000 people is shown whole in a view of 1 400 by 900
  pixels, and the reader drags, zooms and points at people
- **THEN** its layout stopped improving within its time budget and finished, the
  highlight follows the pointer
  without a visible delay, the graph holds no more than a few hundred cards at
  its opening size, and no more than a few thousand shapes after **Fit**

### Requirement: The graph on a phone

On a phone the graph SHALL fill the screen's width, with no title or summary above the
canvas, as the timeline of the file has none; the search icon SHALL be at least 44
pixels square. The graph SHALL show no legend. Dragging with
one finger SHALL move it — except that one finger on a card or a node of the whole file
moves that card or node, as the requirement on moving the cards says — dragging with two
SHALL move it wherever they begin, and pinching with two SHALL zoom it; none SHALL
activate what it began on. Touching a card SHALL light that person and their
family as pointing does and offer their **Branch**; touching it again SHALL select the person as activating does on a desktop, and
open the right drawer on their card. Touching a family node SHALL show
its details, with the way to the family's card. Touching empty space SHALL put
the light out.

#### Scenario: Touching Marie's card
- **WHEN** the reader touches Marie's card on a phone, and then touches it again
- **THEN** her family is lit, and then Marie is selected and the right drawer
  shows her card

#### Scenario: Pinching
- **WHEN** the reader pinches the graph on a phone, beginning with a finger on a
  card
- **THEN** it zooms around the point between the two fingers, the card's person
  is not selected, and no page of the app scrolls or zooms with it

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

Nothing in the graph SHALL write to the file, except a card or a node the reader moves
and a reset of the arrangement, as the requirement on moving the cards and
`genealogy-graph-arrangement` say.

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

### Requirement: The find key opens the graph's search

In Graph mode the editor's find — the command **Find**, and the key Obsidian
dispatches to the tab for it — SHALL open the search of the graph: the icon
floating over the canvas expands into the field, which takes the focus. Where
the field is already open it SHALL only take the focus. It SHALL NOT open the
editor's search panel or change the mode. Replace SHALL NOT be offered.

#### Scenario: Find with the search closed
- **WHEN** the tab of `curie.ged` is in Graph mode with the search closed and the
  reader presses the find key
- **THEN** the icon is replaced by the field, and the field has the focus

#### Scenario: Find with the search open
- **WHEN** the search is open with `joliot` typed and the focus is elsewhere in
  the graph, and the reader runs **Find**
- **THEN** the field keeps its text and takes the focus

### Requirement: A card or a node selects a record

Activating a person's card SHALL select that person: the tab SHALL stay in Graph
mode, SHALL open no page and no other tab, and the card SHALL be marked as selected
and shown in the record card of the right sidebar. The graph SHALL NOT move when it
is a card of the graph that was activated: the reader is looking at it. Activating
a family node SHALL select that family the same way, and show it in the record
card; no card is marked while a family is selected.

Every card and family node drawn SHALL be reachable with the keyboard, in the
order of the rows and, within a row, from left to right — in a file that holds an
arrangement, by its place across the generations and then along them; SHALL say whom it
shows to assistive technology; and SHALL be activated with Enter, or with Space released
when the graph was not dragged while it was held. A
card's **Branch** choice SHALL be reachable with the keyboard too. A card or node
given the focus SHALL be brought into view.

#### Scenario: From the graph to Irène's card
- **WHEN** the tab of `curie.ged` is in Graph mode and the reader activates Irène's
  card
- **THEN** the tab is still in Graph mode with Irène's card marked selected, the
  record card shows Irène Joliot-Curie, and no other tab has opened

#### Scenario: The graph stays where it is
- **WHEN** the reader has zoomed the graph until Marie's card is at its edge, and
  activates her card
- **THEN** her card is marked selected and the graph has not moved

#### Scenario: From a family node
- **WHEN** the reader activates the node between Pierre Curie and Marie
- **THEN** the tab is in Graph mode, the record card shows the Curies' family, and
  no card is marked selected

#### Scenario: From the keyboard
- **WHEN** the reader moves the focus to Marie's card and presses Enter
- **THEN** Marie is selected and the record card shows her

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
search and the zoom SHALL NOT move cards, other than the card the reader moves and the
cards an edit of the layout record moves, as `genealogy-graph-arrangement` says, and nothing in the motion SHALL lay the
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

In a file that holds an arrangement, each card SHALL stand where the arrangement places
it, in any row or between rows, and the rules above on rows, sides and nodes SHALL give
way to `genealogy-graph-arrangement`.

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

### Requirement: The reader moves the cards

In the graph of the whole file, a drag that begins on a person's card — with the
primary mouse button, a pen or one finger — SHALL move that card, following the pointer
freely in every direction, into any generation or between generations; nothing about
generations SHALL limit where a card goes, since a person the file does not yet tie to
the rest may belong to any. Only that card SHALL move; the nodes and lines joined to it SHALL
follow it while it moves. Releasing it SHALL leave the card where it was released and write the
arrangement into the file, as `genealogy-graph-arrangement` says; no other card SHALL
move. Escape before the release SHALL put the card back and write nothing. A press that
does not move past the threshold of a drag SHALL be a click or a tap on the card, as
without this requirement.

A drag that begins on a family's node in the whole file SHALL move that node alone, no
card with it, its joins and lines following; releasing it SHALL leave the node there and
write its place. The node's menu, opened by a secondary click or a long press on it, SHALL
offer **Put the node back between the spouses** while the node has a place of its own.

The graph SHALL still be moved:

- by a drag that begins on the background;
- by a drag of two fingers, and zoomed by their pinch, wherever they begin;
- by a drag with the middle mouse button, or with Space held while the pointer is over the
  graph, wherever it begins, a card included;
- in a branch, by a drag that begins on a card, which moves no card there;
- by the wheel and the trackpad as the requirement on moving about the graph says.

While a person's card has the keyboard focus in the graph of the whole file, an arrow
key SHALL move that card a tenth of a unit of the arrangement in the arrow's direction,
as the graph is drawn, and a whole unit with Shift;
the moves SHALL be written as one move when no arrow has been pressed for 700
milliseconds, the card SHALL keep the focus, and assistive technology SHALL be told that
the card was moved, by name and without coordinates. The same keys SHALL move a focused
family node. An undo or a redo SHALL write a burst not yet written first.

A secondary click on the canvas, and a long press that does not move on a touch screen,
SHALL open the graph's menu, in a branch as well, which SHALL hold **Reset arrangement**
while the file holds an arrangement; the menu of a long press SHALL open when the finger
is lifted, and lifting it SHALL choose nothing. **Reset arrangement** SHALL also be a command, available while the active
GEDCOM tab is in Graph mode and its file holds an arrangement.

#### Scenario: Moving a card
- **WHEN** the reader presses on Irène's card, drags it two units to the right and one unit down, and releases it
- **THEN** Irène's card stands two units to the right and one unit below where it was, every other card stands where it stood, a line still joins her to her parents' family, and Irène is not selected

#### Scenario: Into another generation
- **WHEN** the reader drags the card of a person the file ties to no family up into the row of Marie's parents
- **THEN** the card stands level with the cards of Marie's parents, where it was released

#### Scenario: A drag on the background
- **WHEN** the reader drags the background
- **THEN** the graph moves, and the file is byte for byte what it was

#### Scenario: Space held
- **WHEN** the reader holds Space and drags from Marie's card
- **THEN** the graph moves, no card moves, Marie is not selected, and the file is byte for byte what it was

#### Scenario: Moving a node
- **WHEN** the reader drags the node between Pierre and Marie down by half a unit
- **THEN** the node stands there, Pierre's and Marie's cards stand where they stood, and the lines to Irène and Ève leave the node from its new place

#### Scenario: Two fingers on a card
- **WHEN** the reader drags with two fingers that begin on Marie's card
- **THEN** the graph moves and no card moves

#### Scenario: Escape
- **WHEN** the reader drags Irène's card and presses Escape before releasing it
- **THEN** Irène's card stands where it stood, and the file is byte for byte what it was

#### Scenario: By the keyboard
- **WHEN** Irène's card has the focus in a graph running from top to bottom, and the reader presses the right arrow ten times and waits
- **THEN** Irène's card stands one unit further to the right, the file changed once, and Irène's card still has the focus

#### Scenario: In a branch
- **WHEN** the reader chooses Marie's branch and drags from Irène's card
- **THEN** the graph moves, no card moves, and the file is byte for byte what it was

#### Scenario: Reset
- **WHEN** the file holds an arrangement and the reader chooses Reset arrangement in the graph's menu
- **THEN** the graph is laid out as it was before the first move

### Requirement: The reader selects several cards and moves them together

In the graph of the whole file, with a mouse or a pen, the reader SHALL select several
person cards at once, apart from the record the graph has selected:

- Shift or Mod (Command on macOS, Control elsewhere) and a click on a card SHALL add that card to
  the selection, or take it out if it is in it, and SHALL neither select its record nor
  change the record card;
- a drag with Shift held that begins on the background SHALL draw a marquee, and every card
  it touches SHALL join the selection when it is released; Escape during the drag SHALL
  leave the selection as it was;
- Escape, while the pointer is over the graph or the focus is in it, SHALL clear the
  selection, except where the key is a text field's or closes a menu or a dialog, which it
  SHALL be left to; a plain click on a card — which selects its record as it does without
  this requirement — and a click on the background SHALL clear it too; so SHALL turning
  the graph, choosing a branch, and the tab showing another mode or file.

The selected cards SHALL be marked, distinctly from the selected record, and while two or
more are selected the graph SHALL say how many, and announce the count and its clearing to
assistive technology, with a control that clears the selection.

A drag that begins on a selected card, with or without Shift or Mod held, SHALL move every
selected card by one offset, a whole
number of tenths of a unit, so that the distances between them are kept exactly; the nodes
and lines joined to them SHALL follow while they move, and Escape before the release SHALL
put them all back and write nothing. A drag that begins on a card that is not selected
SHALL move that card alone and leave the selection as it is; with Shift or Mod held, a
drag that begins on a card that is not selected SHALL do nothing. A family node with a place of its own SHALL move with
them when all its spouses, or its lone parent, are selected. While a selected card has the
keyboard focus, the arrow keys SHALL move every selected card as they move one. A group move
SHALL be written as one change of the file and undone by one undo, and assistive technology
SHALL be told how many cards were moved, once for a burst of arrow keys, when it is
written.

In a branch, where no card moves, and on a touch screen, nothing SHALL be selected this way.

#### Scenario: Two cards by modifier click
- **WHEN** the reader Shift-clicks Pierre's card and then Mod-clicks Irène's
- **THEN** both are selected, the graph says two are selected, and the record card still shows the record it showed before

#### Scenario: A marquee
- **WHEN** the reader holds Shift and drags across the background over three cards
- **THEN** the three join the selection and the graph does not move

#### Scenario: Moving the group
- **WHEN** three cards are selected and the reader drags one of them two units to the right
- **THEN** all three stand two units further right, every other card stands where it stood, the file changes in their three `_POS` lines only, and one Mod+Z puts all three back

#### Scenario: A plain click clears
- **WHEN** cards are selected and the reader clicks a card without a modifier
- **THEN** the selection is cleared and that card's record is selected

#### Scenario: A node goes with its spouses
- **WHEN** Pierre and Marie are selected, their family's node has a place of its own, and the reader moves them
- **THEN** the node moves by the same offset

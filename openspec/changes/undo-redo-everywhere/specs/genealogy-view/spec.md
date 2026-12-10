## ADDED Requirements

### Requirement: Undo and redo in every mode

A GEDCOM tab SHALL undo and redo the changes of its file's text in every mode and from
its record card, through the one history the tab keeps for its text, so that a change
made in the record card, typed in Source, or made in the graph is taken back by one undo
wherever the reader is, and replayed by one redo. Undo and redo SHALL reach only the text:
the scope, the zoom, the direction, the selection and the mode SHALL NOT be undone. Each
tab SHALL keep its own history, as it does in Source. Only the reader's own changes SHALL
be steps of the history: a change the tab takes from the file on disk — saved by another
tab, synchronised, or edited by another program — and the paths the plugin rewrites after a
medium is renamed or moved in the vault SHALL NOT be undone, and the reader's earlier steps
SHALL still be undone where that change left them in place. Changing a setting SHALL NOT
empty the history.

The reader SHALL undo and redo:

- with Mod+Z to undo, and Mod+Shift+Z, or Ctrl+Y on Windows and Linux, to redo, while the
  tab is active in Graph, Timeline or List mode, or while the focus is in the record card
  of that tab — except while the focus is in a text field that holds something typed and
  not yet written, where the keys SHALL keep the meaning they have for the field; in Source
  mode the editor SHALL handle them as it does;
- with two header actions of the tab, **Undo** and **Redo**, standing at the left of the
  mode control, in that order, drawn as Obsidian's own header actions are, shown in every
  mode and whether the **Genealogy interface** setting is on or off, reachable in the header
  on a phone as Obsidian's own view actions are; each SHALL be disabled, and say so to
  assistive technology, while the tab has nothing to undo or to redo;
- with the commands **Undo the last change to the file** and **Redo the last change to the
  file**, each available while the active GEDCOM tab, or the tab whose record card has the
  focus, has something to undo or to redo, with no hotkey assigned by default.

A disabled action SHALL do nothing when pressed.

After an undo or a redo, the mode shown and the record card SHALL show the file as it now
reads at once, as after any other change of the text; the focus SHALL stay where it was,
or, where the undo removed the element that had it, move to the tab's content; Source mode,
when next shown, SHALL have its cursor where the undo left it; and assistive technology SHALL
be told that a change was undone or redone.

#### Scenario: Undo in the graph a change made in the card
- **WHEN** the reader changes Marie's surname in the record card while the tab is in Graph mode, and then presses Mod+Z on the graph
- **THEN** the file states the old surname, the graph and the card show it, and the tab is still in Graph mode

#### Scenario: Redo
- **WHEN** the reader then presses Mod+Shift+Z
- **THEN** the file states the new surname again

#### Scenario: A text field keeps its own undo
- **WHEN** the reader types in a field of the record card and presses Mod+Z there before the value is written
- **THEN** the field takes back what was typed, and the file is unchanged

#### Scenario: Undo right after writing a field
- **WHEN** the reader changes a date in the card, the value is written, and the reader presses Mod+Z with the focus still in that field
- **THEN** the file states the old date and the card shows it

#### Scenario: A change from outside is not undone
- **WHEN** the reader changes a surname in the card of tab A, another tab saves a change to the same file, A takes it in, and the reader presses Mod+Z in A
- **THEN** the surname is taken back, and the other tab's change stays in the file

#### Scenario: A renamed medium is not undone
- **WHEN** the reader renames an image the file links to in the vault, and then presses Mod+Z in Graph mode
- **THEN** the file keeps the new path

#### Scenario: Something typed in Source
- **WHEN** the reader types a note in Source, switches to List mode and presses the Undo action
- **THEN** the note is gone from the file and the list shows the file without it

#### Scenario: Nothing to undo
- **WHEN** a GEDCOM tab has just opened its file
- **THEN** the Undo and Redo actions are disabled, and neither command is offered

#### Scenario: A view change is not undone
- **WHEN** the reader changes a date in the card, then zooms the graph and chooses a branch, and presses Mod+Z
- **THEN** the date is taken back, and the zoom and the branch stay as they are

#### Scenario: On a phone
- **WHEN** a GEDCOM tab is open on a phone after a change in the card
- **THEN** the Undo action is in the tab's header and takes the change back when touched

## MODIFIED Requirements

### Requirement: Nothing a reader does in a tab or the card writes to the file

Nothing a reader does in a GEDCOM tab outside Source mode, or in the record card,
SHALL change the file, save it, or mark it as changed, with two exceptions: an edit the
reader makes in the record card, as `genealogy-record-edit` says, and an undo or a redo,
as the requirement on undo and redo in every mode says.

#### Scenario: Browsing a file
- **WHEN** the reader selects ten records, selects facts and follows links
- **THEN** the file on disk is byte for byte what it was

#### Scenario: Browsing the list
- **WHEN** the reader sorts and filters the people, chooses Families and Sources, and
  selects ten rows
- **THEN** the file on disk is byte for byte what it was

#### Scenario: Browsing the graph and the timeline
- **WHEN** the reader moves and zooms the graph, chooses a branch, searches in the
  timeline, and selects three cards and opens two marks
- **THEN** the file on disk is byte for byte what it was

## ADDED Requirements

### Requirement: Undo and redo in every mode

A GEDCOM tab SHALL undo and redo the changes of its file's text in every mode and from
its record card, through the one history the tab keeps for its text, so that a change
made in the record card, typed in Source, or made in the graph is taken back by one undo
wherever the reader is, and replayed by one redo. Undo and redo SHALL reach only the text:
the scope, the zoom, the direction, the selection and the mode SHALL NOT be undone. Each
tab SHALL keep its own history, as it does in Source.

The reader SHALL undo and redo:

- with Mod+Z to undo, and Mod+Shift+Z, or Ctrl+Y on Windows and Linux, to redo, while the
  tab is active in Graph, Timeline or List mode, or while the focus is in the record card
  of that tab — except while the focus is in a text field, where the keys SHALL keep the
  meaning they have for the field; in Source mode the editor SHALL handle them as it does;
- with two header actions of the tab, **Undo** and **Redo**, standing at the left of the
  mode control, in that order, drawn as Obsidian's own header actions are, shown in every
  mode and whether the **Genealogy interface** setting is on or off, reachable in the header
  on a phone as Obsidian's own view actions are; each SHALL be disabled, and say so to
  assistive technology, while the tab has nothing to undo or to redo;
- with the commands **Undo the last change to the file** and **Redo the last change to the
  file**, each available while the active GEDCOM tab has something to undo or to redo, with
  no hotkey assigned by default.

After an undo or a redo, the mode shown and the record card SHALL show the file as it now
reads, as after any other change of the text, the focus SHALL stay where it was, and
assistive technology SHALL be told that a change was undone or redone.

#### Scenario: Undo in the graph a change made in the card
- **WHEN** the reader changes Marie's surname in the record card while the tab is in Graph mode, and then presses Mod+Z on the graph
- **THEN** the file states the old surname, the graph and the card show it, and the tab is still in Graph mode

#### Scenario: Redo
- **WHEN** the reader then presses Mod+Shift+Z
- **THEN** the file states the new surname again

#### Scenario: A text field keeps its own undo
- **WHEN** the reader types in a field of the record card and presses Mod+Z there before the value is written
- **THEN** the field takes back what was typed, and the file is unchanged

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

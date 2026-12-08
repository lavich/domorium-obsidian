## MODIFIED Requirements

### Requirement: Nothing a reader does in a tab or the card writes to the file

Nothing a reader does in a GEDCOM tab outside Source mode, or in the record card,
SHALL change the file, save it, or mark it as changed, with three exceptions: an edit the
reader makes in the record card, as `genealogy-record-edit` says, an undo or a redo,
as the requirement on undo and redo in every mode says, and a card the reader moves in
the graph, which writes the layout record as `genealogy-graph-arrangement` says.

#### Scenario: Browsing a file
- **WHEN** the reader selects ten records, selects facts and follows links
- **THEN** the file on disk is byte for byte what it was

#### Scenario: Browsing the list
- **WHEN** the reader sorts and filters the people, chooses Families and Sources, and
  selects ten rows
- **THEN** the file on disk is byte for byte what it was

#### Scenario: Browsing the graph and the timeline
- **WHEN** the reader moves and zooms the graph, chooses a branch, turns the graph,
  searches in the timeline, and selects three cards and opens two marks
- **THEN** the file on disk is byte for byte what it was

#### Scenario: Arranging the graph
- **WHEN** the reader moves a card in the graph
- **THEN** the file changes only in its layout record and, in a GEDCOM 7 file, the
  record's declaration in `HEAD.SCHMA`

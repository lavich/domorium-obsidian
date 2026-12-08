## MODIFIED Requirements

### Requirement: Every change is one step of the file's history

Each written change SHALL be one change of the text of the open tab, saved as typed text is saved, and undone by one undo, in Source or in any other mode of the tab and from the record card, as `genealogy-view` says. The focus SHALL stay on the field or control the reader used, except where a requirement above says where it goes.

#### Scenario: Undo
- **WHEN** the reader changes a surname in the tree and then undoes once in Source
- **THEN** the file states the old surname and the tree shows it

#### Scenario: Undo without leaving the card
- **WHEN** the reader removes a field in the card, the tab in Timeline mode, and then presses Mod+Z with the focus on the card
- **THEN** the field is back in the file and in the card, and the tab is still in Timeline mode

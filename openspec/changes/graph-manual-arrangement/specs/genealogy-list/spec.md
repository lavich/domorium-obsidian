## ADDED Requirements

### Requirement: The layout record is not a record of the file's own to the reader

A `_DMR_LAYOUT` record, which keeps the arrangement of the graph as
`genealogy-graph-arrangement` says, SHALL NOT be listed by any kind of the list, and
SHALL NOT be counted among the other records. Nothing that offers the file's records
to choose from — the list's search, the graph's search, the suggestions for a link
to a record in a note — SHALL offer it. It SHALL stay in the text, where Source mode
shows it as any other line.

#### Scenario: Other records of an arranged file
- **WHEN** a file with a header, two records of its own and a layout record is shown in the list, Other chosen
- **THEN** the list shows the header and the two records and no layout record, and the count is the one the file had before its layout record was written

#### Scenario: Not offered for a link
- **WHEN** the reader types a link to a record of an arranged file in a note
- **THEN** the layout record is not among the suggestions

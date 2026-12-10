## MODIFIED Requirements

### Requirement: Other records

The **Other** kind SHALL list, first, the header of the file, named *File header*, and then,
in the order the file writes them, every record the file declares with an identifier that
no other kind lists — a submitter, a 5.5.1 submission record, a record of the file's own
such as `0 @X1@ _PLAN`. The trailer of the file, a layout record (`_DMR_LAYOUT`) and any
record without an identifier other than the header SHALL NOT be listed. Its columns SHALL be **Kind**, the record's kind in the
reader's language where the plugin names it — *Header*, *Submitter*, *Submission* among them —
and its tag as written otherwise; **Name**, the record's name as the card names it; and
**Linked from**, how many records point at it, left blank on the header's row, which nothing
can point at. The count above the rows SHALL be of records, the header included. Choosing a row SHALL select the record and show its card. On a phone a
row SHALL take two lines: the name with the count at its end, and the kind beneath.

#### Scenario: An arranged file
- **WHEN** a file with a header, two records of its own and a layout record is shown in the list, Other chosen
- **THEN** the list shows the header and the two records, and its count reads `3 records`

#### Scenario: The header and a submitter
- **WHEN** the list shows the other records of `curie.ged`
- **THEN** the first row reads *Header* and *File header* and nothing under Linked from, the
  second *Submitter*, `Domorium` and `1`, no row is the trailer, and the count reads `2 records`

#### Scenario: A record of the file's own
- **WHEN** a file declares `0 @X1@ _PLAN` with `1 NAME Research plan`
- **THEN** a row reads `_PLAN` as its Kind and `Research plan` as its Name

#### Scenario: A submission in 5.5.1
- **WHEN** a 5.5.1 file declares `0 @SUB1@ SUBN`
- **THEN** a row reads *Submission* as its Kind, in the reader's language

#### Scenario: A phone
- **WHEN** the reader opens the other records of `curie.ged` on a phone, 390 pixels wide
- **THEN** each row takes two lines of at least 44 pixels, `Domorium` and `Linked from 1` on
  the first and *Submitter* on the second

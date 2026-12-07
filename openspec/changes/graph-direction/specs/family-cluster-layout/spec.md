## MODIFIED Requirements

### Requirement: The four directions

The layout SHALL be given in any of four directions: generations from top to
bottom, from bottom to top, from left to right, from right to left. A card SHALL
come out of the layout with the same width and height in all four, the engine
spacing the cards by the card's size along each turned axis, and the order within
a generation, the crossings and the overlaps SHALL be the same in all four within
the same work cap.

#### Scenario: Left to right
- **WHEN** a file is laid out from left to right
- **THEN** each generation is a column, the oldest at the left, and no two cards overlap

#### Scenario: The same order
- **WHEN** a file is laid out in each of the four directions
- **THEN** each generation holds the same people in the same order, read along its axis

#### Scenario: A card keeps its size
- **WHEN** a file is laid out in each of the four directions
- **THEN** every card is 124 pixels wide and 58 high in all four


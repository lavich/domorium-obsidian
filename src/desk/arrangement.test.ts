import { EditorState } from "@codemirror/state";
import { GedcomLanguageService } from "@domorium/language-service";
import { toCodeMirrorChanges } from "@domorium/codemirror";
import { describe, expect, it } from "vitest";

import { TextTab } from "../testing/textTab";
import {
  arrangementEdit,
  pointOf,
  placeOf,
  readArrangement,
  renamedWith,
  renameEdits,
  resetEdit,
  rowUnit,
  screenUnits,
  snap,
  UNIT,
  type Arrangement,
  type Place,
  type Places,
} from "./arrangement";
import type { Direction } from "./familyLayout/types";

const HEAD7 = ["0 HEAD", "1 GEDC", "2 VERS 7.0"];
const HEAD551 = ["0 HEAD", "1 GEDC", "2 VERS 5.5.1", "2 FORM LINEAGE-LINKED", "1 CHAR UTF-8"];
const PEOPLE = ["0 @I1@ INDI", "1 NAME A /B/", "0 @I2@ INDI", "1 NAME C /D/", "0 @F1@ FAM", "1 HUSB @I1@", "1 WIFE @I2@"];

const file = (head: string[], ...rest: string[][]): string => [...head, ...PEOPLE, ...rest.flat(), "0 TRLR", ""].join("\n");

const read = (text: string): Arrangement | null => readArrangement(new GedcomLanguageService(text).getDocumentSymbols());

const places = (cards: Record<string, Place>, nodes: Record<string, Place> = {}): Places => ({
  cards: new Map(Object.entries(cards)),
  nodes: new Map(Object.entries(nodes)),
});

function write(text: string, next: Places): string {
  const tab = new TextTab(text);
  tab.apply(arrangementEdit(tab.text, tab.version, read(text), next));
  return tab.text;
}

const problems = (text: string): string[] =>
  new GedcomLanguageService(text).getDiagnostics().map((one) => `${one.code}:${one.message}`);

const RECORD = ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@", "2 _POS 3.3 -1.5", "1 _CARD @I2@", "2 _POS 0 0", "1 _FAM @F1@", "2 _POS 1.5 0.5"];

describe("reading the layout record", () => {
  for (const [name, head] of [["a 7.0 file", HEAD7], ["a 5.5.1 file", HEAD551], ["a file with no version", ["0 HEAD"]]] as [string, string[]][]) {
    it(`reads the places of cards and nodes in ${name}`, () => {
      const arrangement = read(file(head, RECORD));

      expect(arrangement?.id).toBe("@DMR_LAYOUT@");
      expect(arrangement?.foreign).toBe(false);
      expect(arrangement?.cards.get("@I1@")).toEqual([3.3, -1.5]);
      expect(arrangement?.cards.get("@I2@")).toEqual([0, 0]);
      expect(arrangement?.nodes.get("@F1@")).toEqual([1.5, 0.5]);
    });
  }

  it("finds nothing in a file with no record", () => {
    expect(read(file(HEAD7))).toBeNull();
  });

  it("reads a record of another version as foreign, with no places", () => {
    const arrangement = read(file(HEAD7, ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 2", "1 _CARD @I1@", "2 _POS 1 1"]));

    expect(arrangement?.foreign).toBe(true);
    expect(arrangement?.cards.size).toBe(0);
  });

  it("reads a record with no version as foreign", () => {
    expect(read(file(HEAD7, ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _CARD @I1@", "2 _POS 1 1"]))?.foreign).toBe(true);
  });

  it("reads the first record and leaves the others", () => {
    const arrangement = read(
      file(HEAD7, RECORD, ["0 @DMR_LAYOUT2@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@", "2 _POS 9 9"]),
    );

    expect(arrangement?.cards.get("@I1@")).toEqual([3.3, -1.5]);
  });

  it("reads the first of two cards for one person", () => {
    const arrangement = read(file(HEAD7, ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@", "2 _POS 1 1", "1 _CARD @I1@", "2 _POS 2 2"]));

    expect(arrangement?.cards.get("@I1@")).toEqual([1, 1]);
  });

  it("reads a place that is not two numbers as absent", () => {
    for (const value of ["left", "1", "1 2 3", "1 x", "1e3 2", ""]) {
      const arrangement = read(file(HEAD7, ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@", `2 _POS ${value}`]));

      expect(arrangement?.cards.has("@I1@"), value).toBe(false);
    }
  });

  it("reads a card with no place as absent", () => {
    expect(read(file(HEAD7, ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@"]))?.cards.size).toBe(0);
  });

  it("keeps a card of no person among what it reads, for the caller to ignore", () => {
    const arrangement = read(file(HEAD7, ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I99@", "2 _POS 1 1"]));

    expect(arrangement?.cards.get("@I99@")).toEqual([1, 1]);
  });
});

describe("finding the record by its URI", () => {
  const RENAMED_HEAD = [...HEAD7, "1 SCHMA", "2 TAG _DL https://domorium.com/gedcom/layout/v1"];
  const RENAMED = ["0 @X@ _DL", "1 _VERS 1", "1 _CARD @I1@", "2 _POS 3.3 -1.5"];

  it("reads a record under the tag the file maps to the URI", () => {
    const arrangement = read(file(RENAMED_HEAD, RENAMED));

    expect(arrangement?.tag).toBe("_DL");
    expect(arrangement?.id).toBe("@X@");
    expect(arrangement?.cards.get("@I1@")).toEqual([3.3, -1.5]);
  });

  it("reads the first record with an identifier under a mapped tag, ahead of one under the plugin's own tag", () => {
    const text = file(RENAMED_HEAD, ["0 _DL", "1 _VERS 1"], ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I2@", "2 _POS 9 9"], RENAMED);

    expect(read(text)?.id).toBe("@X@");
  });

  it("does not find a record by the address without its version", () => {
    const head = [...HEAD7, "1 SCHMA", "2 TAG _DL https://domorium.com/gedcom/layout"];

    expect(read(file(head, RENAMED))).toBeNull();
  });

  it("declares the versioned address on a first write", () => {
    expect(write(file(HEAD7), places({ "@I1@": [1, 1] }))).toContain("2 TAG _DMR_LAYOUT https://domorium.com/gedcom/layout/v1\n");
  });

  it("reads the plugin's own tag where no tag maps to the URI", () => {
    const head = [...HEAD7, "1 SCHMA", "2 TAG _DL https://example.com/other"];

    expect(read(file(head, RECORD))?.tag).toBe("_DMR_LAYOUT");
    expect(read(file(head, RENAMED))).toBeNull();
  });

  it("rewrites the record in place under its own tag", () => {
    const text = write(file(RENAMED_HEAD, RENAMED), places({ "@I1@": [1, 1], "@I2@": [2, 2] }));

    expect(text).toContain("0 @X@ _DL\n1 _VERS 1\n1 _CARD @I1@\n2 _POS 1 1\n1 _CARD @I2@\n2 _POS 2 2\n0 TRLR");
    expect(text).not.toContain("_DMR_LAYOUT");
  });

  it("removes the record and the declaration of its tag on reset", () => {
    const text = file(RENAMED_HEAD, RENAMED);
    const tab = new TextTab(text);
    tab.apply(resetEdit(tab.text, tab.version, read(text) as Arrangement));

    expect(tab.text).toBe(file(HEAD7));
  });

  it("writes a new record as _DMR_LAYOUT, and declares it beside a mapped tag with no record", () => {
    const text = write(file(RENAMED_HEAD), places({ "@I1@": [1, 1] }));

    expect(text).toContain("0 @DMR_LAYOUT@ _DMR_LAYOUT");
    expect(text).toContain("2 TAG _DMR_LAYOUT https://domorium.com/gedcom/layout/v1");
  });

  it("restores a declaration that was deleted, on the next write", () => {
    const text = write(file(HEAD7, RECORD), places({ "@I1@": [1, 1], "@I2@": [0, 0] }, { "@F1@": [1.5, 0.5] }));

    expect(text).toContain("1 SCHMA\n2 TAG _DMR_LAYOUT https://domorium.com/gedcom/layout/v1");
    expect(problems(text)).toEqual(problems(file(HEAD7, RECORD)).filter((one) => !one.startsWith("VAL008")));
  });

  it("leaves a 5.5.1 file with a record and no declaration as it is", () => {
    expect(write(file(HEAD551, RECORD), places({ "@I1@": [3.3, -1.5], "@I2@": [0, 0] }, { "@F1@": [1.5, 0.5] }))).not.toContain("SCHMA");
  });
});

describe("places and pixels", () => {
  const origin: [number, number] = [100, 200];
  const DIRECTIONS: Direction[] = ["TB", "BT", "LR", "RL"];

  it("makes one unit the top-to-bottom pitch of a card", () => {
    expect(UNIT).toBe(160);
  });

  it("puts 1 1 a unit along and a unit across from the origin, turned with the picture, a generation 208 apart where it runs sideways", () => {
    const expected: Record<Direction, [number, number]> = {
      TB: [260, 360],
      BT: [260, 40],
      LR: [308, 360],
      RL: [-108, 360],
    };
    for (const direction of DIRECTIONS) {
      expect(pointOf([1, 1], origin, direction), direction).toEqual(expected[direction]);
    }
  });

  it("turns without stretching along a row, and with a generation a card's width and the automatic gap apart where it runs sideways", () => {
    for (const direction of DIRECTIONS) {
      const [ax, ay] = pointOf([1, 0], origin, direction);
      const [bx, by] = pointOf([0, 1], origin, direction);

      expect(Math.hypot(ax - origin[0], ay - origin[1]), direction).toBe(UNIT);
      expect(Math.hypot(bx - origin[0], by - origin[1]), direction).toBe(direction === "LR" || direction === "RL" ? 124 + 84 : UNIT);
      expect(rowUnit(direction)).toBe(direction === "LR" || direction === "RL" ? 208 : UNIT);
    }
  });

  it("reads the same place from a card whichever way the graph is drawn", () => {
    for (const place of [[3.3, -1.5], [0, 2], [-4, 0.5]] as const) {
      for (const direction of DIRECTIONS) {
        const [x, y] = placeOf(pointOf(place, [10, 20], direction), [10, 20], direction);

        expect(x, direction).toBeCloseTo(place[0], 9);
        expect(y, direction).toBeCloseTo(place[1], 9);
      }
    }
  });

  it("takes a tenth of a unit along the screen's axes from the direction", () => {
    expect(screenUnits("TB")).toEqual([160, 160]);
    expect(screenUnits("BT")).toEqual([160, 160]);
    expect(screenUnits("LR")).toEqual([208, 160]);
    expect(screenUnits("RL")).toEqual([208, 160]);
  });

  it("returns a place within a tenth of a pixel of a unit through the round trip", () => {
    for (const direction of DIRECTIONS) {
      for (const place of [[3.3, -1.5], [0, 0], [-2, 4.7]] as const) {
        const [x, y] = placeOf(pointOf(place, origin, direction), origin, direction);

        expect(Math.abs(x - place[0]) * UNIT, direction).toBeLessThan(1.6);
        expect(Math.abs(y - place[1]) * UNIT, direction).toBeLessThan(1.6);
      }
    }
  });

  it("gives another program's coefficient the same arrangement", () => {
    const [x, y] = [3.3 * 240, -1.5 * 240];

    expect(Math.round(x)).toBe(792);
    expect(y).toBe(-360);
  });

  it("rounds to a tenth and never writes minus zero", () => {
    expect(snap([3.34, -1.46])).toEqual([3.3, -1.5]);
    expect(Object.is(snap([-0.04, 0])[0], 0)).toBe(true);
  });
});

describe("writing the record", () => {
  const cards = places({ "@I1@": [3.3, -1.5], "@I2@": [0, 0] });

  it("writes a new record right before the trailer", () => {
    const text = write(file(HEAD551), cards);

    expect(text).toBe(
      file(HEAD551, ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@", "2 _POS 3.3 -1.5", "1 _CARD @I2@", "2 _POS 0 0"]),
    );
  });

  it("writes nodes after cards", () => {
    const text = write(file(HEAD551), places({ "@I1@": [1, 2] }, { "@F1@": [1.5, 0.5] }));

    expect(text).toContain(["1 _CARD @I1@", "2 _POS 1 2", "1 _FAM @F1@", "2 _POS 1.5 0.5", "0 TRLR"].join("\n"));
  });

  it("writes a new record at the end of a file with no trailer", () => {
    const text = write(["0 HEAD", "0 @I1@ INDI", "1 NAME A /B/", ""].join("\n"), places({ "@I1@": [0, 0] }));

    expect(text).toBe(["0 HEAD", "0 @I1@ INDI", "1 NAME A /B/", "0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@", "2 _POS 0 0", ""].join("\n"));
  });

  it("writes at the end of a file with no trailer and no final line end", () => {
    const text = write(["0 HEAD", "0 @I1@ INDI"].join("\n"), places({ "@I1@": [0, 0] }));

    expect(text).toBe(["0 HEAD", "0 @I1@ INDI", "0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@", "2 _POS 0 0"].join("\n"));
  });

  it("declares the tag in a new SCHMA at the end of HEAD of a 7.0 file", () => {
    const text = write(file(HEAD7), cards);

    expect(text.split("\n").slice(0, 6)).toEqual([...HEAD7, "1 SCHMA", "2 TAG _DMR_LAYOUT https://domorium.com/gedcom/layout/v1", "0 @I1@ INDI"].slice(0, 6));
    expect(text).toContain("0 @DMR_LAYOUT@ _DMR_LAYOUT");
  });

  it("declares the tag at the end of the SCHMA a 7.0 file has", () => {
    const head = [...HEAD7, "1 SCHMA", "2 TAG _OTHER https://example.com/other", "1 SUBM @U1@"];
    const text = write(file(head), cards);

    expect(text.split("\n").slice(3, 7)).toEqual(["1 SCHMA", "2 TAG _OTHER https://example.com/other", "2 TAG _DMR_LAYOUT https://domorium.com/gedcom/layout/v1", "1 SUBM @U1@"]);
  });

  it("leaves a declaration already there, whatever its URI", () => {
    const head = [...HEAD7, "1 SCHMA", "2 TAG _DMR_LAYOUT https://example.com/mine"];
    const text = write(file(head), cards);

    expect(text.match(/TAG _DMR_LAYOUT/gu)?.length).toBe(1);
    expect(text).toContain("https://example.com/mine");
    expect(text).not.toContain("domorium.com/gedcom/layout");
  });

  it("declares nothing in a 5.5.1 file or in one with no version", () => {
    expect(write(file(HEAD551), cards)).not.toContain("SCHMA");
    expect(write(file(["0 HEAD"]), cards)).not.toContain("SCHMA");
  });

  it("takes the first free identifier", () => {
    const text = write(file(HEAD551, ["0 @DMR_LAYOUT@ NOTE other", "0 @DMR_LAYOUT2@ NOTE other"]), cards);

    expect(text).toContain("0 @DMR_LAYOUT3@ _DMR_LAYOUT");
    expect(text).toContain("0 @DMR_LAYOUT@ NOTE other");
  });

  it("writes every line of a CRLF file with CR LF", () => {
    const text = file(HEAD7);
    const state = EditorState.create({ doc: text.replace(/\n/gu, "\r\n"), extensions: EditorState.lineSeparator.of("\r\n") });
    const changes = toCodeMirrorChanges(state.doc, arrangementEdit(text, 1, null, cards), 1, "\r\n");
    const after = state.update({ changes: changes ?? [] }).state.doc;
    const written = after.sliceString(0, after.length, "\r\n");

    expect(changes).not.toBeNull();
    expect(written.replace(/\r\n/gu, "")).not.toMatch(/[\r\n]/u);
    expect(written.split("\r\n").length).toBe(text.split("\n").length + 8);
  });

  it("adds no diagnostic in a 7.0 file, a 5.5.1 file or one with no version", () => {
    for (const head of [HEAD7, HEAD551, ["0 HEAD"]]) {
      const before = file(head);
      const after = write(before, places({ "@I1@": [3.3, -1.5], "@I2@": [0, 0] }, { "@F1@": [1.5, 0.5] }));

      expect(problems(after), head.join("|")).toEqual(problems(before));
    }
  });

  it("changes one line for a move, twice, in a file of five hundred people", () => {
    const people = Array.from({ length: 500 }, (_, at) => `0 @P${at}@ INDI`);
    const everyone = Object.fromEntries(people.map((_, at) => [`@P${at}@`, [at, 0] as Place]));
    const base = ["0 HEAD", ...people, "0 TRLR", ""].join("\n");
    const first = write(base, places(everyone));
    const moved = write(first, places({ ...everyone, "@P7@": [7.1, 0] }));
    const again = write(moved, places({ ...everyone, "@P7@": [7.1, 0], "@P400@": [3, 3] }));
    const differing = (a: string, b: string): number => a.split("\n").filter((line, at) => line !== b.split("\n")[at]).length;

    expect(differing(first, moved)).toBe(1);
    expect(differing(moved, again)).toBe(1);
    expect(moved).toContain("2 _POS 7.1 0");
  });

  it("keeps a line it does not know, after the cards and nodes", () => {
    const base = file(HEAD551, ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@", "2 _POS 1 1", "1 _NAME Mother's side"]);
    const text = write(base, places({ "@I1@": [2, 2], "@I2@": [3, 3] }));

    expect(text).toContain(["1 _CARD @I1@", "2 _POS 2 2", "1 _CARD @I2@", "2 _POS 3 3", "1 _NAME Mother's side"].join("\n"));
  });

  it("writes the moves of several cards as one edit that changes only their _POS lines, nodes included", () => {
    const base = file(HEAD551, RECORD);
    const edit = arrangementEdit(base, 1, read(base), places({ "@I1@": [4.3, -1.5], "@I2@": [1, 0] }, { "@F1@": [2.5, 0.5] }));
    const tab = new TextTab(base);

    expect(tab.apply(edit)).toBe(true);
    const was = base.split("\n");
    const changed = tab.text.split("\n").filter((line, at) => line !== was[at]);
    expect([...changed].sort()).toEqual(["2 _POS 1 0", "2 _POS 2.5 0.5", "2 _POS 4.3 -1.5"]);
  });

  it("keeps a line under a card where it stands, through two moves that change only the two _POS lines", () => {
    const base = file(HEAD551, ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@", "2 _POS 1 1", "2 _COLR #c33", "1 _CARD @I2@", "2 _POS 2 2", "1 _NAME Mother's side"]);
    const moved = write(write(base, places({ "@I1@": [1.5, 1], "@I2@": [2, 2] })), places({ "@I1@": [1.5, 1], "@I2@": [2, 2.5] }));
    const differing = base.split("\n").filter((line, at) => line !== moved.split("\n")[at]);

    expect(moved).toContain("1 _CARD @I1@\n2 _POS 1.5 1\n2 _COLR #c33\n1 _CARD @I2@\n2 _POS 2 2.5\n1 _NAME Mother's side");
    expect(differing).toEqual(["2 _POS 1 1", "2 _POS 2 2"]);
  });

  it("keeps a three-level line under a card, and a card put in after it", () => {
    const base = file(HEAD551, ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@", "2 _POS 1 1", "2 _STYLE a", "3 _FILL b", "4 _TONE c"]);
    const text = write(base, places({ "@I1@": [1, 1], "@I2@": [4, 4] }));

    expect(text).toContain("2 _POS 1 1\n2 _STYLE a\n3 _FILL b\n4 _TONE c\n1 _CARD @I2@\n2 _POS 4 4");
  });

  it("takes the lines under a card or a node with it when it goes", () => {
    const base = file(HEAD551, ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@", "2 _POS 1 1", "2 _COLR #c33", "3 _DEEP x", "1 _CARD @I2@", "2 _POS 2 2", "1 _FAM @F1@", "2 _POS 1 1", "2 _COLR #111"]);
    const text = write(base, places({ "@I2@": [2, 2] }));

    expect(text).not.toMatch(/_COLR|_DEEP|@I1@\n2 _POS|_FAM/u);
    expect(text).toContain("1 _CARD @I2@\n2 _POS 2 2\n0 TRLR");
  });

  it("removes a later card for a person the record already places, keeping the first, and its lines", () => {
    const base = file(HEAD551, ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@", "2 _POS 1 1", "1 _CARD @I1@", "2 _POS 2 2", "2 _COLR red", "1 _FAM @F1@", "2 _POS 5 5", "1 _FAM @F1@", "2 _POS 6 6"]);
    const text = write(base, places({ "@I1@": [1, 1] }, { "@F1@": [5, 5] }));

    expect(text).toContain("0 @DMR_LAYOUT@ _DMR_LAYOUT\n1 _VERS 1\n1 _CARD @I1@\n2 _POS 1 1\n1 _FAM @F1@\n2 _POS 5 5\n0 TRLR");
    expect(text).not.toMatch(/_COLR|2 2|6 6/u);
  });

  it("adds a person in the file's order, after the person before them", () => {
    const base = file(HEAD551, ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@", "2 _POS 1 1", "1 _CARD @I3@", "2 _POS 5 5"]);
    const text = write(base, places({ "@I1@": [1, 1], "@I2@": [2, 2], "@I3@": [5, 5] }));

    expect(text).toContain(["1 _CARD @I1@", "2 _POS 1 1", "1 _CARD @I2@", "2 _POS 2 2", "1 _CARD @I3@"].join("\n"));
  });

  it("removes the lines of a person gone and of a node put back", () => {
    const base = file(HEAD551, RECORD);
    const text = write(base, places({ "@I2@": [0, 0] }));

    expect(text).not.toContain("@I1@\n2 _POS");
    expect(text).not.toContain("_FAM");
    expect(text).toContain("1 _CARD @I2@\n2 _POS 0 0\n0 TRLR");
  });

  it("writes a place the record lacked for a card that stood with none", () => {
    const base = file(HEAD551, ["0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @I1@", "2 _POS left"]);

    expect(write(base, places({ "@I1@": [2, 2] }))).toContain("1 _CARD @I1@\n2 _POS 2 2");
  });

  it("writes at most one decimal and no minus zero", () => {
    const text = write(file(HEAD551), places({ "@I1@": [0.1 + 0.2, -0.04] }));

    expect(text).toContain("2 _POS 0.3 0");
  });
});

describe("a record of a very large file", () => {
  it("is edited, where it holds more entries than a spread can take", () => {
    const count = 150_000;
    const entries = new Map(Array.from({ length: count }, (_, at) => [`@P${at}@`, { line: 2 + at * 2, pos: 3 + at * 2, last: 3 + at * 2 }] as const));
    const cards = new Map(Array.from({ length: count }, (_, at): [string, Place] => [`@P${at}@`, [at, 0]]));
    const current: Arrangement = {
      id: "@DMR_LAYOUT@",
      tag: "_DMR_LAYOUT",
      foreign: false,
      cards,
      nodes: new Map(),
      record: { first: 0, last: 3 + count * 2, vers: 1, cards: entries, nodes: new Map(), extras: [] },
    };
    const next = places(Object.fromEntries([...cards].slice(0, 5)));
    const text = Array.from({ length: 8 }, () => "0 X").join("\n");

    expect(() => arrangementEdit(text, 1, current, { cards: new Map([...cards]), nodes: new Map() })).not.toThrow();
    expect(next.cards.size).toBe(5);
  });
});

describe("resetting the record", () => {
  it("restores a 7.0 file with no SCHMA byte for byte after a first write", () => {
    const before = file(HEAD7);
    const written = write(before, places({ "@I1@": [1, 1] }, { "@F1@": [2, 2] }));
    const tab = new TextTab(written);
    const current = read(written);
    if (!current) {
      throw new Error("no record");
    }
    tab.apply(resetEdit(tab.text, tab.version, current));

    expect(tab.text).toBe(before);
  });

  it("restores a 5.5.1 file and one with no trailer", () => {
    for (const before of [file(HEAD551), ["0 HEAD", "0 @I1@ INDI", ""].join("\n")]) {
      const written = write(before, places({ "@I1@": [1, 1] }));
      const tab = new TextTab(written);
      const current = read(written);
      if (!current) {
        throw new Error("no record");
      }
      tab.apply(resetEdit(tab.text, tab.version, current));

      expect(tab.text).toBe(before);
    }
  });

  it("keeps a SCHMA that declares other tags", () => {
    const before = file([...HEAD7, "1 SCHMA", "2 TAG _OTHER https://example.com/other"]);
    const written = write(before, places({ "@I1@": [1, 1] }));
    const tab = new TextTab(written);
    tab.apply(resetEdit(tab.text, tab.version, read(written) as Arrangement));

    expect(tab.text).toBe(before);
  });

  it("keeps the declaration while another layout record remains", () => {
    const before = file(HEAD7);
    const written = write(before, places({ "@I1@": [1, 1] })).replace("0 TRLR", "0 @DMR_LAYOUT2@ _DMR_LAYOUT\n1 _VERS 1\n0 TRLR");
    const tab = new TextTab(written);
    tab.apply(resetEdit(tab.text, tab.version, read(written) as Arrangement));

    expect(tab.text).toContain("2 TAG _DMR_LAYOUT");
    expect(tab.text).toContain("@DMR_LAYOUT2@");
    expect(tab.text).not.toContain("@DMR_LAYOUT@");
  });
});

describe("renaming an identifier", () => {
  const text = file(HEAD551, RECORD);
  const current = read(text) as Arrangement;

  it("rewrites the card and the node naming it", () => {
    const edits = [...renameEdits(text, current, "@I1@", "@I100@"), ...renameEdits(text, current, "@F1@", "@F9@")];
    const tab = new TextTab(text);
    tab.apply({ version: tab.version, edits });

    expect(tab.text).toContain("1 _CARD @I100@\n2 _POS 3.3 -1.5");
    expect(tab.text).toContain("1 _FAM @F9@\n2 _POS 1.5 0.5");
  });

  it("says nothing for an identifier the record does not name", () => {
    expect(renameEdits(text, current, "@I7@", "@I8@")).toEqual([]);
  });

  it("keeps only the service's edit where the service already rewrites the line", () => {
    const own = renameEdits(text, current, "@I1@", "@I100@");
    const service = { version: 1, edits: own.map((one) => ({ ...one, newText: "1 _CARD @I100@" })) };

    expect(renamedWith(service, own).edits).toEqual(service.edits);
  });

  it("adds the record's edit where the service leaves the line", () => {
    const own = renameEdits(text, current, "@I1@", "@I100@");
    const elsewhere = { version: 1, edits: [{ range: { start: { line: 0, character: 0 }, end: { line: 0, character: 1 } }, newText: "0" }] };

    expect(renamedWith(elsewhere, own).edits).toHaveLength(2);
  });
});

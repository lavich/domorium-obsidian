import type { DocumentSymbol, Range, TextEdit, WorkspaceEdit } from "@domorium/language-service";

import { DEFAULT_OPTIONS, geometryOf, type Direction, type Point } from "./familyLayout/types";

export const LAYOUT_TAG = "_DMR_LAYOUT";
export const LAYOUT_URI = "https://domorium.com/gedcom/layout/v1";
const KNOWN_VERSION = "1";
const STEP = 10;

/** One unit of `x`, in pixels, in every direction: a card along its row and the gap to its neighbour, as drawn from top to bottom. */
export const UNIT = geometryOf({ ...DEFAULT_OPTIONS, direction: "TB" }).pitch;

/**
 * One unit of `y`, in pixels. From top to bottom and from bottom to top it is `UNIT`; turned sideways, where a card lies across the
 * generations, it is a card's width and the gap the automatic layout leaves between generations.
 */
export function rowUnit(direction: Direction): number {
  return direction === "LR" || direction === "RL" ? geometryOf({ ...DEFAULT_OPTIONS, direction }).long : UNIT;
}

/** What a tenth-of-a-unit step is in pixels along the screen's horizontal and vertical axes, as the graph is drawn in `direction`. */
export function screenUnits(direction: Direction): [number, number] {
  return direction === "LR" || direction === "RL" ? [rowUnit(direction), UNIT] : [UNIT, rowUnit(direction)];
}

/** Along the generations' rows, then across them, in units. */
export type Place = readonly [number, number];

export interface Places {
  cards: ReadonlyMap<string, Place>;
  nodes: ReadonlyMap<string, Place>;
}

interface Lines {
  line: number;
  pos: number | null;
  last: number;
}

export interface Arrangement extends Places {
  id: string;
  /** The tag the record has, which another program may have renamed. */
  tag: string;
  /** A record of a version this plugin does not know, which it reads as nothing and never writes. */
  foreign: boolean;
  record: {
    first: number;
    last: number;
    vers: number | null;
    cards: ReadonlyMap<string, Lines>;
    nodes: ReadonlyMap<string, Lines>;
    /** A later `_CARD` or `_FAM` for what an earlier one already places, which the next write removes. */
    extras: readonly Lines[];
  };
}

const NUMBER = /^-?\d+(?:\.\d+)?$/u;

function parsePlace(value: string | undefined): Place | null {
  const [x, y, ...rest] = (value ?? "").trim().split(/\s+/u);
  if (x === undefined || y === undefined || rest.length > 0 || !NUMBER.test(x) || !NUMBER.test(y)) {
    return null;
  }
  return [Number(x), Number(y)];
}

function readEntries(record: DocumentSymbol, tag: string): { places: Map<string, Place>; lines: Map<string, Lines>; extras: Lines[] } {
  const places = new Map<string, Place>();
  const lines = new Map<string, Lines>();
  const extras: Lines[] = [];
  for (const child of record.children) {
    if (child.name !== tag || child.detail === undefined) {
      continue;
    }
    if (lines.has(child.detail)) {
      extras.push({ line: child.range.start.line, pos: null, last: child.range.end.line });
      continue;
    }
    const pos = child.children.find((line) => line.name === "_POS");
    const place = parsePlace(pos?.detail);
    if (place) {
      places.set(child.detail, place);
    }
    lines.set(child.detail, {
      line: child.range.start.line,
      pos: pos ? pos.range.start.line : null,
      last: child.range.end.line,
    });
  }
  return { places, lines, extras };
}

/** The tags the file's `HEAD.SCHMA` maps to the layout URI, else the plugin's own. */
export function layoutTags(symbols: readonly DocumentSymbol[]): ReadonlySet<string> {
  const schma = symbols.find((symbol) => symbol.name === "HEAD")?.children.find((line) => line.name === "SCHMA");
  const found = new Set<string>();
  for (const line of schma?.children ?? []) {
    const [tag, uri] = line.name === "TAG" ? (line.detail ?? "").trim().split(/\s+/u) : [];
    if (tag && uri === LAYOUT_URI) {
      found.add(tag);
    }
  }
  return found.size > 0 ? found : new Set([LAYOUT_TAG]);
}

/** The first layout record among a document's top-level symbols that has an identifier. */
export function readArrangement(symbols: readonly DocumentSymbol[]): Arrangement | null {
  const tags = layoutTags(symbols);
  const record = symbols.find((symbol) => tags.has(symbol.name) && symbol.detail !== undefined);
  if (!record?.detail) {
    return null;
  }
  const vers = record.children.find((line) => line.name === "_VERS");
  const foreign = vers?.detail?.trim() !== KNOWN_VERSION;
  const cards = readEntries(record, "_CARD");
  const nodes = readEntries(record, "_FAM");
  return {
    id: record.detail,
    tag: record.name,
    foreign,
    cards: foreign ? new Map() : cards.places,
    nodes: foreign ? new Map() : nodes.places,
    record: {
      first: record.range.start.line,
      last: record.range.end.line,
      vers: vers ? vers.range.end.line : null,
      cards: cards.lines,
      nodes: nodes.lines,
      extras: [...cards.extras, ...nodes.extras],
    },
  };
}

export const tenth = (value: number): number => Math.round(value * STEP) / STEP + 0;

export function snap(place: Place): Place {
  return [tenth(place[0]), tenth(place[1])];
}

/** The direction's turn of a vector in the top-to-bottom drawing: [dx, dy] → where the drawing in `direction` puts it. */
function turn(direction: Direction, [dx, dy]: Point): Point {
  switch (direction) {
    case "BT":
      return [dx, -dy];
    case "LR":
      return [dy, dx];
    case "RL":
      return [-dy, dx];
    default:
      return [dx, dy];
  }
}

function unturn(direction: Direction, [x, y]: Point): Point {
  switch (direction) {
    case "BT":
      return [x, -y];
    case "LR":
      return [y, x];
    case "RL":
      return [y, -x];
    default:
      return [x, y];
  }
}

/** Where a place stands in a layout drawn in `direction` whose origin stands at `origin`. */
export function pointOf(place: Place, origin: Point, direction: Direction): Point {
  const [dx, dy] = turn(direction, [place[0] * UNIT, place[1] * rowUnit(direction)]);
  return [origin[0] + dx, origin[1] + dy];
}

export function placeOf(point: Point, origin: Point, direction: Direction): Place {
  const [x, y] = unturn(direction, [point[0] - origin[0], point[1] - origin[1]]);
  return [x / UNIT, y / rowUnit(direction)];
}

export function samePlaces(a: Places | null, b: Places | null): boolean {
  if (!a || !b) {
    return a === b;
  }
  const same = (x: ReadonlyMap<string, Place>, y: ReadonlyMap<string, Place>): boolean =>
    x.size === y.size && [...x].every(([id, place]) => sameAs(y.get(id), place));
  return same(a.cards, b.cards) && same(a.nodes, b.nodes);
}

const POSITION = (place: Place): string => `${tenth(place[0])} ${tenth(place[1])}`;
const sameAs = (a: Place | undefined, b: Place): boolean => a !== undefined && POSITION(a) === POSITION(b);

interface Outline {
  level: number;
  xref: string | undefined;
  tag: string;
  value: string;
}

const LINE = /^\s*(\d+)\s+(?:(@[^@\s]+@)\s+)?(\S+)(?:\s+(.*))?$/u;

function outline(line: string | undefined): Outline | null {
  const found = LINE.exec(line ?? "");
  return found?.[1] === undefined || found[3] === undefined
    ? null
    : { level: Number(found[1]), xref: found[2], tag: found[3], value: found[4] ?? "" };
}

/** The last line of the structure that opens at `from`, which is where the next line of its level or a lower one begins. */
function endOf(lines: readonly string[], from: number): number {
  const level = outline(lines[from])?.level ?? 0;
  let last = from;
  for (let at = from + 1; at < lines.length; at += 1) {
    const next = outline(lines[at]);
    if (next && next.level <= level) {
      break;
    }
    if (next || (lines[at] ?? "") !== "") {
      last = at;
    }
  }
  return last;
}

function find(lines: readonly string[], from: number, to: number, level: number, tag: string): number | null {
  for (let at = from; at <= to; at += 1) {
    const found = outline(lines[at]);
    if (found?.level === level && found.tag === tag) {
      return at;
    }
  }
  return null;
}

interface Head {
  first: number;
  last: number;
  seven: boolean;
  schma: { first: number; last: number; tag: number | null } | null;
}

function headOf(lines: readonly string[], layout: string = LAYOUT_TAG): Head | null {
  const first = find(lines, 0, lines.length - 1, 0, "HEAD");
  if (first === null) {
    return null;
  }
  const last = endOf(lines, first);
  const gedc = find(lines, first, last, 1, "GEDC");
  const vers = gedc === null ? null : find(lines, gedc, endOf(lines, gedc), 2, "VERS");
  const schmaFirst = find(lines, first, last, 1, "SCHMA");
  let schma: Head["schma"] = null;
  if (schmaFirst !== null) {
    const schmaLast = endOf(lines, schmaFirst);
    let tag: number | null = null;
    for (let at = schmaFirst + 1; at <= schmaLast; at += 1) {
      const found = outline(lines[at]);
      if (found?.level === 2 && found.tag === "TAG" && found.value.split(/\s+/u)[0] === layout) {
        tag = at;
        break;
      }
    }
    schma = { first: schmaFirst, last: schmaLast, tag };
  }
  return { first, last, seven: (outline(lines[vers ?? -1])?.value ?? "").startsWith("7"), schma };
}

const lineRange = (lines: readonly string[], from: number, to: number = from): Range => ({
  start: { line: from, character: 0 },
  end: { line: to, character: (lines[to] ?? "").length },
});

function removal(lines: readonly string[], from: number, to: number): TextEdit {
  if (to + 1 < lines.length) {
    return { range: { start: { line: from, character: 0 }, end: { line: to + 1, character: 0 } }, newText: "" };
  }
  const before = from - 1;
  return {
    range: { start: { line: Math.max(before, 0), character: before < 0 ? 0 : (lines[before] ?? "").length }, end: { line: to, character: (lines[to] ?? "").length } },
    newText: "",
  };
}

function insertion(lines: readonly string[], after: number, added: readonly string[]): TextEdit {
  const text = added.join("\n");
  if (after + 1 < lines.length) {
    const at = { line: after + 1, character: 0 };
    return { range: { start: at, end: at }, newText: `${text}\n` };
  }
  const at = { line: after, character: (lines[after] ?? "").length };
  return { range: { start: at, end: at }, newText: `\n${text}` };
}

const CARD = (id: string, place: Place): string[] => [`1 _CARD ${id}`, `2 _POS ${POSITION(place)}`];
const NODE = (id: string, place: Place): string[] => [`1 _FAM ${id}`, `2 _POS ${POSITION(place)}`];

function freeIdentifier(lines: readonly string[]): string {
  const taken = new Set<string>();
  for (const line of lines) {
    const found = outline(line);
    if (found?.level === 0 && found.xref) {
      taken.add(found.xref);
    }
  }
  let id = "@DMR_LAYOUT@";
  for (let n = 2; taken.has(id); n += 1) {
    id = `@DMR_LAYOUT${n}@`;
  }
  return id;
}

function entriesEdits(
  lines: readonly string[],
  next: ReadonlyMap<string, Place>,
  current: ReadonlyMap<string, Lines>,
  known: ReadonlyMap<string, Place>,
  made: (id: string, place: Place) => string[],
  start: number,
  inserts: Map<number, string[]>,
  edits: TextEdit[],
): number {
  let anchor = start;
  for (const [id, place] of next) {
    const held = current.get(id);
    if (!held) {
      inserts.set(anchor, [...(inserts.get(anchor) ?? []), ...made(id, place)]);
      continue;
    }
    anchor = Math.max(anchor, held.last);
    if (sameAs(known.get(id), place)) {
      continue;
    }
    if (held.pos !== null) {
      edits.push({ range: lineRange(lines, held.pos), newText: `2 _POS ${POSITION(place)}` });
    } else {
      inserts.set(held.line, [...(inserts.get(held.line) ?? []), `2 _POS ${POSITION(place)}`]);
    }
  }
  for (const [id, held] of current) {
    if (!next.has(id)) {
      edits.push(removal(lines, held.line, held.last));
    }
  }
  let furthest = anchor;
  for (const held of current.values()) {
    furthest = held.last > furthest ? held.last : furthest;
  }
  return furthest;
}

function newRecord(lines: readonly string[], next: Places): TextEdit[] {
  const record = [
    `0 ${freeIdentifier(lines)} ${LAYOUT_TAG}`,
    `1 _VERS ${KNOWN_VERSION}`,
    ...[...next.cards].flatMap(([id, place]) => CARD(id, place)),
    ...[...next.nodes].flatMap(([id, place]) => NODE(id, place)),
  ];
  const trailer = lines.findIndex((line) => {
    const found = outline(line);
    return found?.level === 0 && found.tag === "TRLR";
  });
  const edits: TextEdit[] = [];
  const head = headOf(lines);
  const declaration = `2 TAG ${LAYOUT_TAG} ${LAYOUT_URI}`;
  if (head?.seven && head.schma && head.schma.tag === null) {
    edits.push(insertion(lines, head.schma.last, [declaration]));
  } else if (head?.seven && !head.schma) {
    edits.push(insertion(lines, head.last, ["1 SCHMA", declaration]));
  }
  if (trailer >= 0) {
    const at = { line: trailer, character: 0 };
    edits.push({ range: { start: at, end: at }, newText: `${record.join("\n")}\n` });
  } else {
    const last = lines.length - 1;
    edits.push(
      (lines[last] ?? "") === ""
        ? { range: { start: { line: last, character: 0 }, end: { line: last, character: 0 } }, newText: `${record.join("\n")}\n` }
        : insertion(lines, last, record),
    );
  }
  return edits;
}

/**
 * The text edits that make the record state `next`: a new record where the file has none,
 * else only the lines of what was added, moved or left out, the rest as written. `text` is the document's own,
 * read with `\n` line ends; the editor's change applies the file's own.
 */
export function arrangementEdit(text: string, version: number, current: Arrangement | null, next: Places): WorkspaceEdit {
  const lines = text.split("\n");
  if (!current) {
    return { version, edits: newRecord(lines, next) };
  }
  const inserts = new Map<number, string[]>();
  const edits: TextEdit[] = [];
  const head = current.tag === LAYOUT_TAG ? headOf(lines) : null;
  if (head?.seven && head.schma && head.schma.tag === null) {
    edits.push(insertion(lines, head.schma.last, [`2 TAG ${LAYOUT_TAG} ${LAYOUT_URI}`]));
  } else if (head?.seven && !head.schma) {
    edits.push(insertion(lines, head.last, ["1 SCHMA", `2 TAG ${LAYOUT_TAG} ${LAYOUT_URI}`]));
  }
  const last = entriesEdits(lines, next.cards, current.record.cards, current.cards, CARD, current.record.vers ?? current.record.first, inserts, edits);
  entriesEdits(lines, next.nodes, current.record.nodes, current.nodes, NODE, last, inserts, edits);
  for (const extra of current.record.extras) {
    edits.push(removal(lines, extra.line, extra.last));
  }
  for (const [after, added] of inserts) {
    edits.push(insertion(lines, after, added));
  }
  return { version, edits };
}

/** Removes the record, the tag's declaration where no other layout record remains, and a `SCHMA` it leaves empty. */
export function resetEdit(text: string, version: number, current: Arrangement): WorkspaceEdit {
  const lines = text.split("\n");
  const edits: TextEdit[] = [removal(lines, current.record.first, current.record.last)];
  const others = lines.filter((line) => {
    const found = outline(line);
    return found?.level === 0 && found.tag === current.tag;
  }).length;
  const schma = headOf(lines, current.tag)?.schma;
  if (others <= 1 && schma?.tag != null) {
    const alone = schma.tag === schma.first + 1 && schma.last === schma.tag;
    edits.push(alone ? removal(lines, schma.first, schma.last) : removal(lines, schma.tag, schma.tag));
  }
  return { version, edits };
}

/** The lines that follow a renamed identifier in the record. */
export function renameEdits(text: string, current: Arrangement, from: string, to: string): TextEdit[] {
  const lines = text.split("\n");
  const found: TextEdit[] = [];
  for (const [tag, entries] of [["_CARD", current.record.cards], ["_FAM", current.record.nodes]] as const) {
    const held = entries.get(from);
    if (held) {
      found.push({ range: lineRange(lines, held.line), newText: `1 ${tag} ${to}` });
    }
  }
  return found;
}

const before = (a: { line: number; character: number }, b: { line: number; character: number }): boolean =>
  a.line < b.line || (a.line === b.line && a.character < b.character);

const overlaps = (a: Range, b: Range): boolean =>
  (before(a.start, b.end) && before(b.start, a.end)) || (!before(a.start, b.start) && !before(b.start, a.start));

/** The service's rename with the record's own edits added, those it already covers left out. */
export function renamedWith(service: WorkspaceEdit, extra: readonly TextEdit[]): WorkspaceEdit {
  return {
    ...service,
    edits: [...service.edits, ...extra.filter((one) => !service.edits.some((made) => overlaps(made.range, one.range)))],
  };
}

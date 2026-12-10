import { rowUnit, tenth, UNIT, type Place, type Places } from "./arrangement";
import { bottom, centreX, centreY, right, routeLines, type Box } from "./arrangedRoutes";
import { orient, orientPoint } from "./familyLayout/direction";
import {
  DEFAULT_OPTIONS,
  geometryOf,
  type Direction,
  type FileGraphLayout,
  type GraphCard,
  type GraphInput,
  type GraphNode,
  type Point,
} from "./familyLayout/types";
import type { FileTimeline } from "./fileTimeline";

const CLEAR = 0.1;
const ZERO = { distance: 0, crossings: 0, overlap: 0, generation: 0, cluster: 0, displacement: 0, total: 0 };
const NODE_RADIUS = 11;

type Spots = Map<number, [number, number][]>;

const cellOf = (x: number, y: number): number => (x + 32768) * 65536 + (y + 32768);

class Occupancy {
  private readonly cells: Spots = new Map();
  /** For each line of cards, the stretches along it where a card would overlap one, merged. */
  private readonly blocked = new Map<number, [number, number][]>();
  private count = 0;

  constructor(private readonly across: number, private readonly along: number) {}

  add(at: Place): void {
    this.count += 1;
    const key = cellOf(Math.floor(at[0]), Math.floor(at[1]));
    const held = this.cells.get(key);
    if (held) {
      held.push([at[0], at[1]]);
    } else {
      this.cells.set(key, [[at[0], at[1]]]);
    }
    this.block(Math.round(at[1] * 10), at[0] - this.across - CLEAR, at[0] + this.across + CLEAR);
  }

  private block(line: number, from: number, to: number): void {
    const stretches = this.blocked.get(line) ?? [];
    let low = 0;
    let high = stretches.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((stretches[middle]?.[1] ?? 0) <= from) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    let end = low;
    let [start, finish] = [from, to];
    while (end < stretches.length && (stretches[end]?.[0] ?? Infinity) < finish) {
      start = Math.min(start, stretches[end]?.[0] ?? start);
      finish = Math.max(finish, stretches[end]?.[1] ?? finish);
      end += 1;
    }
    stretches.splice(low, end - low, [start, finish]);
    this.blocked.set(line, stretches);
  }

  /** The stretch of the line that holds `x`, where one does. */
  private stretchAt(line: number, x: number): [number, number] | undefined {
    const stretches = this.blocked.get(line);
    if (!stretches) {
      return undefined;
    }
    let low = 0;
    let high = stretches.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((stretches[middle]?.[1] ?? 0) <= x) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    const found = stretches[low];
    return found && found[0] < x ? found : undefined;
  }

  taken(at: Place): boolean {
    const [cx, cy] = [Math.floor(at[0]), Math.floor(at[1])];
    for (let x = cx - 1; x <= cx + 1; x += 1) {
      for (let y = cy - 1; y <= cy + 1; y += 1) {
        for (const [ox, oy] of this.cells.get(cellOf(x, y)) ?? []) {
          if (Math.abs(ox - at[0]) < this.across + CLEAR && Math.abs(oy - at[1]) < this.along + CLEAR) {
            return true;
          }
        }
      }
    }
    return false;
  }

  /**
   * The nearest spot to `at` along its row, in whole units, that no card overlaps, the right
   * one where two are as near. Where the stretches of the row that cards cover are known, a
   * spot inside one is passed over to the first past it, which is what keeps a crowd of people
   * from walking over the same packed run each.
   */
  clear(at: Place): Place {
    const base: Place = [tenth(at[0]), tenth(at[1])];
    const line = Math.round(base[1] * 10);
    const most = 2 * this.count + 4;
    const spot = (by: number): Place => [tenth(base[0] + by), base[1]];
    const free = (direction: 1 | -1): number => {
      let by = 0;
      for (let tries = 0; tries < most; tries += 1) {
        const x = base[0] + by * direction;
        const stretch = this.stretchAt(line, x);
        if (stretch) {
          by = Math.max(by + 1, Math.ceil(direction > 0 ? stretch[1] - base[0] - 1e-9 : base[0] - stretch[0] - 1e-9));
        } else if (this.taken(spot(by * direction))) {
          by += 1;
        } else {
          return by;
        }
      }
      return most;
    };
    const toRight = free(1);
    if (toRight === 0) {
      return base;
    }
    const toLeft = free(-1);
    return toLeft < toRight ? spot(-toLeft) : toRight < most ? spot(toRight) : base;
  }
}

/** The cards placed in one generation, by where they stand along the row. */
class Generation {
  private readonly xs: number[] = [];
  private readonly ys: number[] = [];
  private total = 0;

  add([x, y]: Place): void {
    let low = 0;
    let high = this.xs.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((this.xs[middle] ?? 0) <= x) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    this.xs.splice(low, 0, x);
    this.ys.splice(low, 0, y);
    this.total += y;
  }

  get size(): number {
    return this.xs.length;
  }

  get meanY(): number {
    return this.total / this.xs.length;
  }

  /** The card nearest `x` along the row. */
  nearest(x: number): Place | undefined {
    let low = 0;
    let high = this.xs.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((this.xs[middle] ?? 0) < x) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    const [before, after] = [low - 1, low];
    const left = this.xs[before];
    const right = this.xs[after];
    if (left === undefined && right === undefined) {
      return undefined;
    }
    const useLeft = right === undefined || (left !== undefined && Math.abs(left - x) <= Math.abs(right - x));
    const at = useLeft ? before : after;
    return [this.xs[at] ?? 0, this.ys[at] ?? 0];
  }

  /** The card furthest along the row. */
  last(): Place | undefined {
    const at = this.xs.length - 1;
    return at < 0 ? undefined : [this.xs[at] ?? 0, this.ys[at] ?? 0];
  }
}

const mean = (values: readonly number[]): number => values.reduce((sum, one) => sum + one, 0) / values.length;

/** Every person's place: the record's where it has one, else where the graph puts a person added since. */
function placesOf(model: FileTimeline, given: Places, across: number, along: number): Map<string, Place> {
  const at = new Map<string, Place>();
  const room = new Occupancy(across, along);
  const rows = new Map<number, Generation>();
  const rowOf = (xref: string): number => model.generations.get(xref) ?? 0;
  const settle = (xref: string, place: Place): void => {
    at.set(xref, place);
    room.add(place);
    const row = rowOf(xref);
    const held = rows.get(row) ?? new Generation();
    held.add(place);
    rows.set(row, held);
  };
  for (const xref of model.people.keys()) {
    const place = given.cards.get(xref);
    if (place) {
      settle(xref, place);
    }
  }
  const placed = (xrefs: readonly string[]): Place[] =>
    xrefs.map((one) => at.get(one)).filter((one): one is Place => one !== undefined);
  const level = (row: number, x: number): number | undefined => {
    const nearest = rows.get(row)?.nearest(x);
    if (nearest) {
      return nearest[1];
    }
    let found: { row: number; y: number } | undefined;
    for (const [other, list] of rows) {
      if (list.size > 0 && (!found || Math.abs(other - row) < Math.abs(found.row - row))) {
        found = { row: other, y: list.meanY + (row - other) };
      }
    }
    return found?.y;
  };
  for (const person of model.people.values()) {
    if (at.has(person.xref)) {
      continue;
    }
    const row = rowOf(person.xref);
    const spouse = person.spouses.find((one) => at.has(one));
    let base: Place | undefined;
    if (spouse !== undefined) {
      const home = at.get(spouse) as Place;
      const others = placed((model.people.get(spouse)?.spouses ?? []).filter((one) => one !== person.xref));
      const side = others.length > 0 && mean(others.map((one) => one[0])) > home[0] ? -1 : 1;
      base = [home[0] + side, home[1]];
    }
    for (const kin of [person.parents, person.children]) {
      const near = placed(kin);
      if (base || near.length === 0) {
        continue;
      }
      const x = mean(near.map((one) => one[0]));
      const y = level(row, x);
      base = y === undefined ? undefined : [x, y];
    }
    if (!base) {
      const last = rows.get(row)?.last();
      base = last ? [last[0] + 1, last[1]] : [0, level(row, 0) ?? row];
    }
    settle(person.xref, room.clear(base));
  }
  return at;
}

/** The least and greatest of each coordinate, by a loop: a file of tens of thousands of people has more points than a spread can take. */
function extent(points: readonly Point[]): [number, number, number, number] {
  if (points.length === 0) {
    return [0, 0, 0, 0];
  }
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) {
    minX = x < minX ? x : minX;
    minY = y < minY ? y : minY;
    maxX = x > maxX ? x : maxX;
    maxY = y > maxY ? y : maxY;
  }
  return [minX, minY, maxX, maxY];
}

/** The stretches at right angles from a card to a point it does not stand on, leaving by the edge that faces it. */
function joinPath(card: Box, to: Point): Point[] {
  const [x, y] = to;
  if (x > card.x && x < right(card)) {
    return [[x, y < card.y ? card.y : bottom(card)], to];
  }
  if (y > card.y && y < bottom(card)) {
    return [[x < card.x ? card.x : right(card), y], to];
  }
  const across = x < card.x ? card.x - x : x - right(card);
  const along = y < card.y ? card.y - y : y - bottom(card);
  if (across >= along) {
    const edge = x < card.x ? card.x : right(card);
    return [[edge, centreY(card)], [x, centreY(card)], to];
  }
  const edge = y < card.y ? card.y : bottom(card);
  return [[centreX(card), edge], [centreX(card), y], to];
}

/** Where a family's node stands between two cards: halfway between their facing edges on each axis where they are apart, else between their centres. */
function between(a: Box, b: Box): Point {
  const axis = (from: number, fromTo: number, to: number, toTo: number, c1: number, c2: number): number =>
    fromTo < to ? (fromTo + to) / 2 : toTo < from ? (toTo + from) / 2 : (c1 + c2) / 2;
  return [
    axis(a.x, right(a), b.x, right(b), centreX(a), centreX(b)),
    axis(a.y, bottom(a), b.y, bottom(b), centreY(a), centreY(b)),
  ];
}

/** An arranged file's graph, drawn from the places alone: the family layout's optimiser never runs for it. */
export function arrangedLayout(
  model: FileTimeline,
  input: GraphInput,
  places: Places,
  direction: Direction,
  only?: ReadonlySet<string>,
): FileGraphLayout {
  const g = geometryOf({ ...DEFAULT_OPTIONS, direction });
  const row = rowUnit(direction);
  const upright = geometryOf({ ...DEFAULT_OPTIONS, direction: "TB" });
  const spots = placesOf(model, places, upright.across / UNIT, upright.along / UNIT);
  const cards: GraphCard[] = input.cards.flatMap((card) => {
    const place = spots.get(card.id);
    return place
      ? [{
          id: card.id,
          row: card.row,
          x: place[0] * UNIT - g.across / 2,
          y: place[1] * row - g.along / 2,
          width: g.across,
          height: g.along,
        }]
      : [];
  });
  const card = new Map(cards.map((one) => [one.id, one]));
  const nodes: GraphNode[] = [];
  for (const family of input.families) {
    if (only && !only.has(family.id)) {
      continue;
    }
    const spouses = family.spouses.map((id) => card.get(id)).filter((one): one is GraphCard => one !== undefined);
    const [one, other, ...rest] = spouses;
    if (!one || !other) {
      continue;
    }
    const [left, farther] = one.x <= other.x ? [one, other] : [other, one];
    const set = places.nodes.get(family.id);
    const at: Point = set ? [set[0] * UNIT, set[1] * row] : between(left, farther);
    nodes.push({
      family: family.id,
      kind: "pair",
      x: at[0],
      y: at[1],
      year: family.year,
      spouses: [left.id, farther.id],
      others: rest.map((one) => one.id),
      joins: spouses.map((spouse) => joinPath(spouse, at)),
    });
  }
  const node = new Map(nodes.map((one) => [one.family, one]));
  const lines = routeLines(input, cards, card, node, only);
  const everyPoint = [
    ...cards.flatMap((one): Point[] => [[one.x, one.y], [right(one), bottom(one)]]),
    ...nodes.flatMap((one): Point[] => [[one.x - NODE_RADIUS, one.y - NODE_RADIUS], [one.x + NODE_RADIUS, one.y + NODE_RADIUS], ...one.joins.flat()]),
    ...lines.flatMap((one) => one.points),
  ];
  const [minX, minY, maxX, maxY] = extent(everyPoint);
  const shift = ([x, y]: Point): Point => [x - minX, y - minY];
  const placedCards = cards
    .map((one) => ({ ...one, x: one.x - minX, y: one.y - minY }))
    .sort((a, b) => (spots.get(a.id)?.[1] ?? 0) - (spots.get(b.id)?.[1] ?? 0) || (spots.get(a.id)?.[0] ?? 0) - (spots.get(b.id)?.[0] ?? 0));
  const placedNodes = nodes.map((one) => ({ ...one, x: one.x - minX, y: one.y - minY, joins: one.joins.map((join) => join.map(shift)) }));
  const width = maxX - minX;
  const height = maxY - minY;
  const straight: FileGraphLayout = {
    cards: placedCards,
    card: new Map(placedCards.map((one) => [one.id, one])),
    nodes: placedNodes,
    node: new Map(placedNodes.map((one) => [one.family, one])),
    lines: lines.map((one) => ({ ...one, points: one.points.map(shift) })),
    focus: input.focus,
    width,
    height,
    rows: new Set(cards.map((one) => one.row)).size,
    bands: [],
    crossings: 0,
    crossingsAtStart: 0,
    iterations: 0,
    direction: "TB",
    clusters: [],
    links: [],
    layerOf: new Map(),
    anomalies: [],
    energy: { start: ZERO, end: ZERO },
  };
  return { ...orient(straight, direction), origin: orientPoint(direction, height, [-minX, -minY]) };
}

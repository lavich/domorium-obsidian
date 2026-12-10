import { UNIT } from "./arrangement";
import type { GraphCard, GraphInput, GraphLine, GraphNode, Point } from "./familyLayout/types";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const right = (box: Box): number => box.x + box.width;
export const bottom = (box: Box): number => box.y + box.height;
export const centreX = (box: Box): number => box.x + box.width / 2;
export const centreY = (box: Box): number => box.y + box.height / 2;

const MARGIN = 10;

const leastOf = (values: readonly number[]): number => {
  let found = Infinity;
  for (const value of values) {
    found = value < found ? value : found;
  }
  return found;
};
const BEND = 60;
const MOST_IN_THE_WAY = 30;
const MOST_DETOURS = 150;
const CROSSINGS_COUNTED = 4;

type Entry = "top" | "bottom" | "left" | "right";
type Exit = "vertical" | "horizontal";

export function tidy(points: Point[]): Point[] {
  const kept: Point[] = [];
  for (const point of points) {
    const last = kept[kept.length - 1];
    if (last && last[0] === point[0] && last[1] === point[1]) {
      continue;
    }
    const before = kept[kept.length - 2];
    if (last && before && ((before[0] === last[0] && last[0] === point[0]) || (before[1] === last[1] && last[1] === point[1]))) {
      kept[kept.length - 1] = point;
      continue;
    }
    kept.push(point);
  }
  return kept;
}

/** The cards by the band of the picture they stand in, each band sorted along it, so that what a line passes through is found without walking the length of the line. */
class Cards {
  private readonly bands = new Map<number, GraphCard[]>();
  private widest = 0;

  constructor(cards: readonly GraphCard[]) {
    for (const card of cards) {
      this.widest = Math.max(this.widest, card.width);
      for (let band = Math.floor(card.y / UNIT); band <= Math.floor(bottom(card) / UNIT); band += 1) {
        const held = this.bands.get(band);
        if (held) {
          held.push(card);
        } else {
          this.bands.set(band, [card]);
        }
      }
    }
    for (const held of this.bands.values()) {
      held.sort((a, b) => a.x - b.x);
    }
  }

  /** Visits the cards whose boxes meet the box, until `visit` says to stop. */
  private scan(left: number, far: number, top: number, low: number, visit: (card: GraphCard) => boolean): void {
    for (let band = Math.floor(top / UNIT); band <= Math.floor(low / UNIT); band += 1) {
      const held = this.bands.get(band);
      if (!held) {
        continue;
      }
      let [from, to] = [0, held.length];
      while (from < to) {
        const middle = (from + to) >> 1;
        if ((held[middle]?.x ?? 0) < left - this.widest) {
          from = middle + 1;
        } else {
          to = middle;
        }
      }
      for (let at = from; at < held.length; at += 1) {
        const card = held[at] as GraphCard;
        if (card.x >= far) {
          break;
        }
        if (right(card) > left && card.y < low && bottom(card) > top && visit(card)) {
          return;
        }
      }
    }
  }

  /** The cards a path passes through, those named in `except` apart, counted no further than `most`. */
  crossed(points: readonly Point[], except: ReadonlySet<string>, most = Infinity): Set<GraphCard> {
    const hit = new Set<GraphCard>();
    for (let at = 0; at + 1 < points.length && hit.size < most; at += 1) {
      const [from, to] = [points[at] as Point, points[at + 1] as Point];
      this.scan(Math.min(from[0], to[0]), Math.max(from[0], to[0]), Math.min(from[1], to[1]), Math.max(from[1], to[1]), (card) => {
        if (!except.has(card.id)) {
          hit.add(card);
        }
        return hit.size >= most;
      });
    }
    return hit;
  }

  within(area: Box): GraphCard[] {
    const found = new Set<GraphCard>();
    this.scan(area.x, right(area), area.y, bottom(area), (card) => {
      found.add(card);
      return false;
    });
    return [...found];
  }
}

interface Run {
  entry: Entry;
  from: Point;
  exits: Exit[];
  children: { card: GraphCard; to: Point; relationship: GraphLine["relationship"]; id: string }[];
}

function shapes(run: Run, to: Point, channel: number): Point[][] {
  const [sx, sy] = run.from;
  const vertical = run.entry === "top" || run.entry === "bottom";
  return run.exits
    .map((exit): Point[] => {
      if (vertical) {
        return exit === "vertical" ? [run.from, [sx, channel], [to[0], channel], to] : [run.from, [to[0], sy], to];
      }
      return exit === "horizontal" ? [run.from, [channel, sy], [channel, to[1]], to] : [run.from, [sx, to[1]], to];
    })
    .map(tidy);
}

const ARRIVES: Record<Entry, [number, number]> = { top: [0, 1], bottom: [0, -1], left: [1, 0], right: [-1, 0] };

/** The shortest path from `from` to `to`, with the fewest turns, that no box stands in, arriving as `entry` says; null where none exists. */
function detour(from: Point, to: Point, entry: Entry, boxes: readonly Box[]): Point[] | null {
  const walls = boxes
    .map((box) => ({ x: box.x - MARGIN, y: box.y - MARGIN, r: right(box) + MARGIN, b: bottom(box) + MARGIN }))
    .filter((wall) => ![from, to].some(([x, y]) => x > wall.x && x < wall.r && y > wall.y && y < wall.b));
  if (walls.length > MOST_IN_THE_WAY) {
    return null;
  }
  const lines = (pick: (wall: (typeof walls)[number]) => number[], ends: number[]): number[] =>
    [...new Set([...ends, ...walls.flatMap(pick)])].sort((a, b) => a - b);
  const xs = lines((wall) => [wall.x, wall.r], [from[0], to[0]]);
  const ys = lines((wall) => [wall.y, wall.b], [from[1], to[1]]);
  const free = (x1: number, y1: number, x2: number, y2: number): boolean =>
    !walls.some((wall) =>
      y1 === y2
        ? y1 > wall.y && y1 < wall.b && Math.max(x1, x2) > wall.x && Math.min(x1, x2) < wall.r
        : x1 > wall.x && x1 < wall.r && Math.max(y1, y2) > wall.y && Math.min(y1, y2) < wall.b,
    );
  const DIRECTIONS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const [ny] = [ys.length];
  const key = (ix: number, iy: number, dir: number): number => (ix * ny + iy) * 5 + dir;
  const best = new Map<number, number>();
  const came = new Map<number, number>();
  const open: { f: number; g: number; ix: number; iy: number; dir: number }[] = [];
  const push = (item: (typeof open)[number]): void => {
    open.push(item);
    let at = open.length - 1;
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if ((open[parent]?.f ?? 0) <= item.f) {
        break;
      }
      open[at] = open[parent] ?? item;
      at = parent;
    }
    open[at] = item;
  };
  const pop = (): (typeof open)[number] | undefined => {
    const top = open[0];
    const last = open.pop();
    if (top && last && open.length > 0) {
      let at = 0;
      for (;;) {
        const child = at * 2 + 1;
        const lower = child + 1 < open.length && (open[child + 1]?.f ?? 0) < (open[child]?.f ?? 0) ? child + 1 : child;
        if (lower >= open.length || (open[lower]?.f ?? 0) >= last.f) {
          break;
        }
        open[at] = open[lower] ?? last;
        at = lower;
      }
      open[at] = last;
    }
    return top;
  };
  const start = [xs.indexOf(from[0]), ys.indexOf(from[1])] as const;
  const goal = [xs.indexOf(to[0]), ys.indexOf(to[1])] as const;
  const heuristic = (ix: number, iy: number): number => Math.abs((xs[ix] ?? 0) - to[0]) + Math.abs((ys[iy] ?? 0) - to[1]);
  best.set(key(start[0], start[1], 4), 0);
  push({ f: heuristic(start[0], start[1]), g: 0, ix: start[0], iy: start[1], dir: 4 });
  const arrival = ARRIVES[entry];
  for (let item = pop(); item; item = pop()) {
    const { g, ix, iy, dir } = item;
    if (g > (best.get(key(ix, iy, dir)) ?? Infinity)) {
      continue;
    }
    if (ix === goal[0] && iy === goal[1]) {
      const path: Point[] = [];
      for (let at: number | undefined = key(ix, iy, dir); at !== undefined; at = came.get(at)) {
        const cell = Math.floor(at / 5);
        path.unshift([xs[Math.floor(cell / ny)] ?? 0, ys[cell % ny] ?? 0]);
      }
      return tidy(path);
    }
    DIRECTIONS.forEach(([dx, dy], next) => {
      const [jx, jy] = [ix + dx, iy + dy];
      const [x2, y2] = [xs[jx], ys[jy]];
      if (x2 === undefined || y2 === undefined || !free(xs[ix] ?? 0, ys[iy] ?? 0, x2, y2)) {
        return;
      }
      if (jx === goal[0] && jy === goal[1] && (dx !== arrival[0] || dy !== arrival[1])) {
        return;
      }
      const cost = g + Math.abs(x2 - (xs[ix] ?? 0)) + Math.abs(y2 - (ys[iy] ?? 0)) + (dir !== 4 && dir !== next ? BEND : 0);
      const at = key(jx, jy, next);
      if (cost < (best.get(at) ?? Infinity)) {
        best.set(at, cost);
        came.set(at, key(ix, iy, dir));
        push({ f: cost + heuristic(jx, jy), g: cost, ix: jx, iy: jy, dir: next });
      }
    });
  }
  return null;
}

/**
 * The line of each family to each child: out of the node, or the one parent's card, in a shape
 * of right angles meeting the child's facing edge, the children of one side sharing a trunk;
 * the shape that passes through fewest cards, and where every shape does, a path round them.
 */
export function routeLines(
  input: GraphInput,
  cards: readonly GraphCard[],
  card: ReadonlyMap<string, GraphCard>,
  node: ReadonlyMap<string, GraphNode>,
  only?: ReadonlySet<string>,
): GraphLine[] {
  const among = new Cards(cards);
  const lines: GraphLine[] = [];
  const counts = new Map<string, number>();
  let detours = 0;
  for (const family of input.families) {
    if (only && !only.has(family.id)) {
      continue;
    }
    const parents = family.spouses.filter((id) => card.has(id));
    const joined = node.get(family.id);
    const runs = new Map<string, Run>();
    for (const id of family.children) {
      const child = card.get(id);
      if (!child || parents.length === 0 || parents.includes(id)) {
        continue;
      }
      let from: Point;
      let exits: Exit[];
      if (joined) {
        from = [joined.x, joined.y];
        exits = ["vertical", "horizontal"];
      } else {
        const parent = card.get(parents[0] ?? "");
        if (!parent) {
          continue;
        }
        const level = child.y >= bottom(parent) ? "bottom" : bottom(child) <= parent.y ? "top" : null;
        from =
          level === "bottom"
            ? [centreX(parent), bottom(parent)]
            : level === "top"
              ? [centreX(parent), parent.y]
              : [child.x >= right(parent) ? right(parent) : parent.x, centreY(parent)];
        exits = [level === null ? "horizontal" : "vertical"];
      }
      const entry: Entry = from[1] < child.y ? "top" : from[1] > bottom(child) ? "bottom" : from[0] <= child.x ? "left" : "right";
      const to: Point =
        entry === "top"
          ? [centreX(child), child.y]
          : entry === "bottom"
            ? [centreX(child), bottom(child)]
            : entry === "left"
              ? [child.x, centreY(child)]
              : [right(child), centreY(child)];
      const key = `${entry}|${from[0]},${from[1]}`;
      const run = runs.get(key) ?? { entry, from, exits, children: [] };
      run.children.push({ card: child, to, relationship: family.links?.[id] ?? "unstated", id });
      runs.set(key, run);
    }
    const own = joined ? new Set<string>() : new Set(parents.slice(0, 1));
    for (const run of runs.values()) {
      const vertical = run.entry === "top" || run.entry === "bottom";
      const sign = run.entry === "top" || run.entry === "left" ? 1 : -1;
      const axis = vertical ? 1 : 0;
      let start = run.from[axis];
      if (joined) {
        for (const id of parents) {
          const parent = card.get(id);
          if (parent) {
            const edge = vertical ? (sign > 0 ? bottom(parent) : parent.y) : sign > 0 ? right(parent) : parent.x;
            start = sign > 0 ? Math.max(start, edge) : Math.min(start, edge);
          }
        }
      }
      let reach = leastOf(run.children.map((one) => sign * (one.to[axis] - start)));
      if (reach <= 0) {
        start = run.from[axis];
        reach = leastOf(run.children.map((one) => sign * (one.to[axis] - start)));
      }
      const channel = start + (sign * reach) / 2;
      const options = run.children.map((one) => shapes(run, one.to, channel));
      const crossing = run.children.map((one, index) => {
        const except = new Set([...own, one.id]);
        return (options[index] ?? []).map((path) => among.crossed(path, except, CROSSINGS_COUNTED).size);
      });
      let chosen = 0;
      let fewest = Infinity;
      for (let at = 0; at < run.exits.length; at += 1) {
        const total = crossing.reduce((sum, counts) => sum + (counts[at] ?? 0), 0);
        if (total < fewest) {
          fewest = total;
          chosen = at;
        }
      }
      run.children.forEach((one, index) => {
        let points = options[index]?.[chosen] ?? [];
        if (detours < MOST_DETOURS && (crossing[index]?.[chosen] ?? 0) > 0) {
          detours += 1;
          const area = { x: Math.min(run.from[0], one.to[0]) - UNIT, y: Math.min(run.from[1], one.to[1]) - UNIT, width: Math.abs(run.from[0] - one.to[0]) + 2 * UNIT, height: Math.abs(run.from[1] - one.to[1]) + 2 * UNIT };
          const round = detour(run.from, one.to, run.entry, among.within(area).filter((other) => other.id !== one.id && !own.has(other.id)));
          points = round ?? points;
        }
        const base = `${family.id}|${one.id}|${one.relationship}`;
        const seen = counts.get(base) ?? 0;
        counts.set(base, seen + 1);
        lines.push({
          id: seen === 0 ? base : `${base}#${seen}`,
          family: family.id,
          child: one.id,
          parents,
          relationship: one.relationship,
          lanes: [],
          points,
        });
      });
    }
  }
  return lines;
}

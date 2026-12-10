import { describe, expect, it } from "vitest";

import { tangled } from "../../tests/generated";
import { indexOf } from "../testing/curie";
import { arrangedLayout } from "./arrangedLayout";
import { rowUnit, UNIT, placeOf, type Place, type Places } from "./arrangement";
import type { Direction, FileGraphLayout, GraphCard, Point } from "./familyLayout/types";
import { runLayout } from "./familyLayout/engine";
import { graphInputOf } from "./fileGraph";
import { buildFileTimeline, type FileTimeline } from "./fileTimeline";

interface Family {
  id: string;
  husb?: string;
  wife?: string;
  children?: string[];
}

function file(people: string[], families: Family[]): FileTimeline {
  const lines = ["0 HEAD", "1 GEDC", "2 VERS 7.0"];
  for (const one of people) {
    const [id = "", sex = "U"] = one.split(":");
    lines.push(`0 @${id}@ INDI`, `1 NAME ${id} /Test/`, `1 SEX ${sex}`);
    for (const family of families) {
      if (family.children?.includes(id)) {
        lines.push(`1 FAMC @${family.id}@`);
      }
      if (family.husb === id || family.wife === id) {
        lines.push(`1 FAMS @${family.id}@`);
      }
    }
  }
  for (const family of families) {
    lines.push(`0 @${family.id}@ FAM`);
    if (family.husb) {
      lines.push(`1 HUSB @${family.husb}@`);
    }
    if (family.wife) {
      lines.push(`1 WIFE @${family.wife}@`);
    }
    for (const child of family.children ?? []) {
      lines.push(`1 CHIL @${child}@`);
    }
  }
  lines.push("0 TRLR", "");
  return buildFileTimeline(indexOf(lines.join("\n")), 2026);
}

const places = (cards: Record<string, Place>, nodes: Record<string, Place> = {}): Places => ({
  cards: new Map(Object.entries(cards).map(([id, place]) => [`@${id}@`, place])),
  nodes: new Map(Object.entries(nodes).map(([id, place]) => [`@${id}@`, place])),
});

const arrange = (model: FileTimeline, given: Places, direction: Direction = "TB", focus?: string): FileGraphLayout =>
  arrangedLayout(model, graphInputOf(model, focus ? { focus } : {}), given, direction);

const card = (layout: FileGraphLayout, id: string): GraphCard => {
  const found = layout.card.get(`@${id}@`);
  if (!found) {
    throw new Error(`no card ${id}`);
  }
  return found;
};

const centre = (box: GraphCard): Point => [box.x + box.width / 2, box.y + box.height / 2];

const FAMILY = file(["A:M", "B:F", "C:M", "D:F"], [{ id: "F1", husb: "A", wife: "B", children: ["C"] }, { id: "F2", husb: "C", wife: "D" }]);
const ALL = { A: [0, 0], B: [1, 0], C: [0.5, 1], D: [1.5, 1] } as const satisfies Record<string, Place>;
const DIRECTIONS: Direction[] = ["TB", "BT", "LR", "RL"];

describe("the cards of an arranged file", () => {
  it("stand at their places from the origin in every direction", () => {
    for (const direction of DIRECTIONS) {
      const layout = arrange(FAMILY, places(ALL), direction);
      const origin = layout.origin as Point;

      for (const [id, place] of Object.entries(ALL)) {
        const [x, y] = placeOf(centre(card(layout, id)), origin, direction);

        expect(x, `${direction} ${id}`).toBeCloseTo(place[0], 6);
        expect(y, `${direction} ${id}`).toBeCloseTo(place[1], 6);
      }
    }
  });

  it("lie between zero and the layout's width and height, and turn without stretching", () => {
    for (const direction of DIRECTIONS) {
      const layout = arrange(FAMILY, places({ ...ALL, A: [-3, -2.5] }), direction);

      for (const one of layout.cards) {
        expect(one.x, direction).toBeGreaterThanOrEqual(0);
        expect(one.y, direction).toBeGreaterThanOrEqual(0);
        expect(one.x + one.width, direction).toBeLessThanOrEqual(layout.width);
        expect(one.y + one.height, direction).toBeLessThanOrEqual(layout.height);
      }
      const [a, b] = [centre(card(layout, "A")), centre(card(layout, "B"))];

      expect(Math.hypot(a[0] - b[0], a[1] - b[1]), direction).toBeCloseTo(Math.hypot(4 * UNIT, 2.5 * rowUnit(direction)), 6);
    }
  });

  it("stand where the record puts them whatever generation they belong to, and overlap where it says", () => {
    const layout = arrange(FAMILY, places({ ...ALL, C: [0.1, 0] }));

    expect(centre(card(layout, "C"))[1]).toBe(centre(card(layout, "A"))[1]);
    expect(Math.abs(centre(card(layout, "C"))[0] - centre(card(layout, "A"))[0])).toBeLessThan(card(layout, "A").width);
  });

  it("stand at least the automatic layout's gap apart between two generations, in every direction", () => {
    for (const direction of DIRECTIONS) {
      const layout = arrange(FAMILY, places({ A: [0, 0], B: [1, 0], C: [0.5, 1], D: [1.5, 1] }), direction);
      const [above, below] = [card(layout, "A"), card(layout, "C")];
      const sideways = direction === "LR" || direction === "RL";
      const gap = sideways
        ? Math.abs(below.x - above.x) - above.width
        : Math.abs(below.y - above.y) - above.height;

      expect(gap, direction).toBeGreaterThanOrEqual(84 - 1e-6);
    }
  });

  it("keep the distances along a row whichever way the graph runs", () => {
    const along = (direction: Direction): number => {
      const layout = arrange(FAMILY, places({ A: [0, 0], B: [3, 0], C: [0.5, 1], D: [1.5, 1] }), direction);
      const [a, b] = [centre(card(layout, "A")), centre(card(layout, "B"))];

      return Math.hypot(a[0] - b[0], a[1] - b[1]);
    };

    for (const direction of DIRECTIONS) {
      expect(along(direction), direction).toBeCloseTo(3 * UNIT, 6);
    }
  });

  it("are listed across the generations, then along them", () => {
    const layout = arrange(FAMILY, places(ALL));

    expect(layout.cards.map((one) => one.id)).toEqual(["@A@", "@B@", "@C@", "@D@"]);
    expect(arrange(FAMILY, places({ ...ALL, A: [0, 2] })).cards.map((one) => one.id)).toEqual(["@B@", "@C@", "@D@", "@A@"]);
  });

  it("are the same on a second run and in a branch", () => {
    const given = places({ A: [0, 0], B: [1, 0], C: [0.5, 1] });
    const first = arrange(FAMILY, given);
    const again = arrange(FAMILY, given);
    const branch = arrange(FAMILY, given, "TB", "@C@");

    expect(again.cards).toEqual(first.cards);
    expect(card(branch, "D").x - card(branch, "C").x).toBe(card(first, "D").x - card(first, "C").x);
    expect(card(branch, "D").y - card(branch, "C").y).toBe(card(first, "D").y - card(first, "C").y);
  });
});

describe("a person the record has no place for", () => {
  const nobody = (given: Record<string, Place>, model = FAMILY): FileGraphLayout => arrange(model, places(given));
  const placeIn = (layout: FileGraphLayout, id: string): Place => placeOf(centre(card(layout, id)), layout.origin as Point, "TB");

  it("stands beside a placed spouse, clear of the others", () => {
    const layout = nobody({ A: [0, 0], B: [1, 0], C: [0.5, 1] });

    expect(placeIn(layout, "D")).toEqual([1.5, 1]);
  });

  it("stands on the side of a spouse away from the spouse's other spouses", () => {
    const model = file(["A:M", "B:F", "E:F"], [{ id: "F1", husb: "A", wife: "B" }, { id: "F2", husb: "A", wife: "E" }]);

    expect(placeIn(nobody({ A: [3, 0], B: [4, 0] }, model), "E")[0]).toBe(2);
  });

  it("stands level with the generation nearest the middle of its parents, clear of the cards there", () => {
    const model = file(["A:M", "B:F", "C:M", "E:M"], [{ id: "F1", husb: "A", wife: "B", children: ["C", "E"] }]);
    const layout = nobody({ A: [0, 0], B: [1, 0], C: [0.5, 2] }, model);

    const [x, y] = placeIn(layout, "E");

    expect(y).toBe(2);
    expect(Math.abs(x - 0.5)).toBe(1);
    expect(layout.cards.every((one) => one.id === "@E@" || Math.abs(centre(one)[0] - centre(card(layout, "E"))[0]) >= one.width || one.y !== card(layout, "E").y)).toBe(true);
  });

  it("stands nearest its children where it has no parents placed", () => {
    const model = file(["A:M", "C:M", "D:F"], [{ id: "F1", husb: "A", children: ["C"] }, { id: "F2", husb: "C", wife: "D" }]);
    const layout = nobody({ C: [4, 2], D: [5, 2] }, model);

    expect(placeIn(layout, "A")[0]).toBe(4);
  });

  it("stands after the last card of its generation where it has no kin placed", () => {
    const model = file(["A:M", "B:M", "X:F"], [{ id: "F1", husb: "A" }, { id: "F2", husb: "B" }]);
    const layout = nobody({ A: [0, 0], B: [3, 0] }, model);

    expect(placeIn(layout, "X")).toEqual([4, 0]);
  });

  it("is moved along its row by whole units until it overlaps nothing", () => {
    const model = file(["A:M", "B:F", "C:M", "E:M"], [{ id: "F1", husb: "A", wife: "B", children: ["C", "E"] }]);
    const layout = nobody({ A: [0, 0], B: [1, 0], C: [0.5, 1] }, model);

    expect(placeIn(layout, "E")).toEqual([1.5, 1]);
  });

  it("is placed the same way in a branch that does not show the people near it", () => {
    const whole = nobody({ A: [0, 0], B: [1, 0], C: [0.5, 1] });
    const branch = arrange(FAMILY, places({ A: [0, 0], B: [1, 0], C: [0.5, 1] }), "TB", "@C@");

    expect(placeOf(centre(card(branch, "D")), branch.origin as Point, "TB")).toEqual(placeIn(whole, "D"));
  });
});

describe("the nodes of an arranged file", () => {
  it("stand at their place where the record has one, with every spouse joined to them", () => {
    const layout = arrange(FAMILY, places(ALL, { F1: [0.5, 2] }));
    const node = layout.node.get("@F1@");

    expect(node && placeOf([node.x, node.y], layout.origin as Point, "TB")).toEqual([0.5, 2]);
    expect(node?.joins).toHaveLength(2);
    for (const join of node?.joins ?? []) {
      expect(join.at(-1)).toEqual([node?.x, node?.y]);
    }
  });

  it("stand halfway between the spouses' facing edges where the record has none, joined at right angles", () => {
    const layout = arrange(FAMILY, places(ALL));
    const node = layout.node.get("@F1@");
    const [a, b] = [card(layout, "A"), card(layout, "B")];

    expect(node?.kind).toBe("pair");
    expect(node?.x).toBeCloseTo((a.x + a.width + b.x) / 2, 6);
    expect(node?.y).toBeCloseTo(a.y + a.height / 2, 6);
    for (const join of node?.joins ?? []) {
      join.forEach((point, at) => {
        const next = join[at + 1];
        expect(!next || point[0] === next[0] || point[1] === next[1]).toBe(true);
      });
    }
  });

  it("stand halfway between spouses two rows apart", () => {
    const layout = arrange(FAMILY, places({ ...ALL, B: [1, 2] }));
    const node = layout.node.get("@F1@");
    const [a, b] = [card(layout, "A"), card(layout, "B")];

    expect(node?.y).toBeCloseTo((a.y + a.height + b.y) / 2, 6);
    expect(node?.joins).toHaveLength(2);
  });
});

describe("the lines of an arranged file", () => {
  const lineOf = (layout: FileGraphLayout, child: string) => {
    const found = layout.lines.find((one) => one.child === `@${child}@`);
    if (!found) {
      throw new Error(`no line to ${child}`);
    }
    return found;
  };

  it("leave the node and meet the child's facing edge at right angles", () => {
    const layout = arrange(FAMILY, places(ALL, { F1: [0.5, 0.5] }));
    const line = lineOf(layout, "C");
    const child = card(layout, "C");
    const node = layout.node.get("@F1@");

    expect(line.points[0]).toEqual([node?.x, node?.y]);
    expect(line.points.at(-1)).toEqual([child.x + child.width / 2, child.y]);
    line.points.forEach((point, at) => {
      const next = line.points[at + 1];
      expect(!next || point[0] === next[0] || point[1] === next[1]).toBe(true);
    });
  });

  it("meet a child above its parents at its lower edge", () => {
    const layout = arrange(FAMILY, places({ ...ALL, C: [0.5, -2] }));
    const child = card(layout, "C");

    expect(lineOf(layout, "C").points.at(-1)).toEqual([child.x + child.width / 2, child.y + child.height]);
  });

  it("meet a child level with the node at its side", () => {
    const layout = arrange(FAMILY, places({ ...ALL, C: [3, 0] }));
    const child = card(layout, "C");

    expect(lineOf(layout, "C").points.at(-1)).toEqual([child.x, child.y + child.height / 2]);
  });

  it("start at the one parent's card for a family with a single parent", () => {
    const model = file(["A:M", "C:M"], [{ id: "F1", husb: "A", children: ["C"] }]);
    const layout = arrange(model, places({ A: [0, 0], C: [2, 2] }));

    expect(layout.node.size).toBe(0);
    expect(lineOf(layout, "C").points[0]).toEqual([card(layout, "A").x + card(layout, "A").width / 2, card(layout, "A").y + card(layout, "A").height]);
  });

  it("share a trunk among the children on one side", () => {
    const model = file(["A:M", "B:F", "C:M", "E:F"], [{ id: "F1", husb: "A", wife: "B", children: ["C", "E"] }]);
    const layout = arrange(model, places({ A: [0, 0], B: [1, 0], C: [-1, 2], E: [2, 2] }));
    const [first, second] = [lineOf(layout, "C").points, lineOf(layout, "E").points];

    expect(first[0]).toEqual(second[0]);
    expect(first[1]).toEqual(second[1]);
  });

  it("keep each child's family, relationship and parents", () => {
    const layout = arrange(FAMILY, places(ALL));
    const line = lineOf(layout, "C");

    expect(line).toMatchObject({ family: "@F1@", child: "@C@", relationship: "unstated", parents: ["@A@", "@B@"] });
  });

  it("are drawn for each of two links between the same two people", () => {
    const model = file(["A:M", "B:F", "C:M"], [{ id: "F1", husb: "A", wife: "B", children: ["C"] }, { id: "F2", husb: "A", wife: "B", children: ["C"] }]);
    const layout = arrange(model, places({ A: [0, 0], B: [1, 0], C: [0.5, 1] }));

    expect(layout.lines.map((one) => one.id)).toEqual(["@F1@|@C@|unstated", "@F2@|@C@|unstated"]);
  });

  it("go round a card that is in the way where a way exists", () => {
    const model = file(["A:M", "B:F", "C:M", "X:M"], [{ id: "F1", husb: "A", wife: "B", children: ["C"] }, { id: "F9", husb: "X" }]);
    const clear = arrange(model, places({ A: [0, 0], B: [1, 0], C: [0.5, 3], X: [10, 10] }));
    const blocked = arrange(model, places({ A: [0, 0], B: [1, 0], C: [0.5, 3], X: [0.5, 1.5] }));
    const crosses = (layout: FileGraphLayout): boolean => {
      const other = card(layout, "X");
      return lineOf(layout, "C").points.some((point, at) => {
        const next = lineOf(layout, "C").points[at + 1];
        if (!next) {
          return false;
        }
        const [left, far] = [Math.min(point[0], next[0]), Math.max(point[0], next[0])];
        const [top, low] = [Math.min(point[1], next[1]), Math.max(point[1], next[1])];
        return left < other.x + other.width && far > other.x && top < other.y + other.height && low > other.y;
      });
    };

    expect(crosses(clear)).toBe(false);
    expect(crosses(blocked)).toBe(false);
  });

  it("are drawn even where no way exists", () => {
    const layout = arrange(FAMILY, places({ A: [0, 0], B: [0.2, 0], C: [0.1, 0], D: [0.3, 0] }));

    expect(layout.lines).toHaveLength(1);
  });
});

describe("larger and larger arranged files", () => {
  const arrangedFrom = (count: number): { model: FileTimeline; input: ReturnType<typeof graphInputOf>; cards: Map<string, Place> } => {
    const model = buildFileTimeline(indexOf(tangled(count)), 2026);
    const input = graphInputOf(model, {});
    const automatic = runLayout(input);
    const root = automatic.card.get(model.rows[0] ?? "");
    const origin: Point = root ? centre(root) : [0, 0];
    return { model, input, cards: new Map(automatic.cards.map((one) => [one.id, placeOf(centre(one), origin, "TB")])) };
  };

  for (const [count, limit] of [[1_000, 500], [10_000, 2_000]] as const) {
    const held = arrangedFrom(count);
    for (const [name, skip] of [["every card placed", () => false], ["a tenth of the cards unplaced", (at: number) => at % 10 === 3]] as const) {
      it(`draws ${count} people with ${name} in under ${limit} ms`, () => {
        const cards = new Map([...held.cards].filter((_, at) => !skip(at)));
        const started = performance.now();
        const layout = arrangedLayout(held.model, held.input, { cards, nodes: new Map() }, "TB");
        const took = performance.now() - started;

        expect(layout.cards).toHaveLength(held.input.cards.length);
        expect(took).toBeLessThan(limit);
      });
    }
  }
}, 60_000);

describe("an arranged file of which little is placed, or turned, or a drag in it", () => {
  const model = buildFileTimeline(indexOf(tangled(10_000)), 2026);
  const input = graphInputOf(model, {});
  const first = model.people.keys().next().value as string;

  it("lays out 10 000 people of whom one has a place in under 1 000 ms", () => {
    const started = performance.now();
    const layout = arrangedLayout(model, input, { cards: new Map([[first, [0, 0]]]), nodes: new Map() }, "TB");

    expect(layout.cards).toHaveLength(input.cards.length);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  it("lays out 3 000 people turned to run sideways about as fast as upright, a drag's families faster still", () => {
    const small = buildFileTimeline(indexOf(tangled(3_000)), 2026);
    const wide = graphInputOf(small, {});
    const automatic = runLayout(wide);
    const root = automatic.card.get(small.rows[0] ?? "");
    const origin: Point = root ? centre(root) : [0, 0];
    const cards = new Map(automatic.cards.map((one) => [one.id, placeOf(centre(one), origin, "TB")]));
    const time = (direction: Direction, only?: ReadonlySet<string>): number => {
      const started = performance.now();
      arrangedLayout(small, wide, { cards, nodes: new Map() }, direction, only);
      return performance.now() - started;
    };

    expect(time("LR")).toBeLessThan(800);
    expect(time("RL")).toBeLessThan(800);
    expect(time("LR", new Set(wide.families.slice(0, 3).map((one) => one.id)))).toBeLessThan(250);
  });

  it("takes no more points than a spread can hold, of 70 000 people", () => {
    const text = ["0 HEAD", ...Array.from({ length: 70_000 }, (_, at) => `0 @P${at}@ INDI`), "0 TRLR", ""].join("\n");
    const huge = buildFileTimeline(indexOf(text), 2026);
    const cards = new Map(Array.from({ length: 70_000 }, (_, at): [string, Place] => [`@P${at}@`, [at % 200, Math.floor(at / 200)]]));

    expect(arrangedLayout(huge, graphInputOf(huge, {}), { cards, nodes: new Map() }, "TB").cards).toHaveLength(70_000);
  }, 120_000);

  it("places a person added since where it does in every direction", () => {
    const given = places({ A: [0, 0], B: [1, 0], C: [0.5, 1] });
    const spots = (["TB", "BT", "LR", "RL"] as const).map((direction) => {
      const layout = arrange(FAMILY, given, direction);
      return placeOf(centre(card(layout, "D")), layout.origin as Point, direction).map((one) => Math.round(one * 1000) / 1000);
    });

    expect(spots.every((one) => one[0] === spots[0]?.[0] && one[1] === spots[0]?.[1])).toBe(true);
  });
});

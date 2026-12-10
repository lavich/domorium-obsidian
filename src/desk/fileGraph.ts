import { arrangedLayout } from "./arrangedLayout";
import type { Places } from "./arrangement";
import type { BranchScope } from "./branchScope";
import { runLayout } from "./familyLayout/engine";
import type { FileTimeline } from "./fileTimeline";
import type { Direction, FileGraphLayout, GraphInput } from "./familyLayout/types";

export { CARD, LANE, ROW_GAP, SWEEPS } from "./familyLayout/types";
export { countCrossings } from "./familyLayout/crossings";
export type {
  FileGraphLayout,
  GraphBand,
  GraphCard,
  GraphInput,
  GraphInputCard,
  GraphInputFamily,
  GraphLine,
  GraphNode,
  Direction,
  NodeKind,
  Point,
} from "./familyLayout/types";

/** Two digits after an apostrophe; nothing for a year before the era, which two digits cannot say. */
export function marriageDigits(year: number): string {
  return year > 0 ? `’${String(year % 100).padStart(2, "0")}` : "";
}

/** The cards and families of a model as a graph input, restricted to the branch of the scope's focus. */
export function graphInputOf(model: FileTimeline, scope: BranchScope): GraphInput {
  const focus = scope.focus !== undefined && model.people.has(scope.focus) ? scope.focus : null;
  const keep = focus === null ? null : model.branch(focus);
  const shown = keep ? model.rows.filter((xref) => keep.has(xref)) : model.rows;
  return {
    cards: shown.map((xref) => ({
      id: xref,
      row: model.generations.get(xref) ?? 0,
      sex: model.people.get(xref)?.sex ?? "U",
      ...bornOf(model, xref),
    })),
    families: [...model.families.values()].map((family) => ({
      id: family.xref,
      spouses: family.spouses,
      children: family.children,
      year: family.marriage?.year ?? null,
      links: family.links,
    })),
    focus,
  };
}

export function layoutFileGraph(
  model: FileTimeline,
  scope: BranchScope,
  clock: () => number = () => performance.now(),
  direction: Direction = "TB",
): FileGraphLayout {
  return layoutGraph(graphInputOf(model, scope), clock, direction);
}

function bornOf(model: FileTimeline, xref: string): { born?: number } {
  const born = model.people.get(xref)?.lifeline?.age?.from;
  return born === undefined ? {} : { born };
}

export function layoutGraph(
  input: GraphInput,
  clock: () => number = () => performance.now(),
  direction: Direction = "TB",
): FileGraphLayout {
  return runLayout(input, { direction }, clock);
}

/** The places the graph draws from: `session` where one is held, else the file's record, none where it names no person of the file or is of a version not known. */
export function placesOf(model: FileTimeline, session: Places | null = null): Places | null {
  const places = session ?? (model.arrangement?.foreign ? null : model.arrangement);
  if (!places) {
    return null;
  }
  for (const xref of places.cards.keys()) {
    if (model.people.has(xref)) {
      return places;
    }
  }
  return null;
}

const LAYOUTS_HELD = 4;
const held = new WeakMap<FileTimeline, { key: string; places: Places | null; layout: FileGraphLayout }[]>();

/** The last few layouts of a model, so going back and forth between a branch and the whole file, or between two directions, costs nothing. */
export function fileGraphOf(
  model: FileTimeline,
  scope: BranchScope,
  direction: Direction = "TB",
  session: Places | null = null,
): FileGraphLayout {
  const focus =
    scope.focus !== undefined && model.people.has(scope.focus) ? scope.focus : "";
  const key = `${direction}:${focus}`;
  const places = placesOf(model, session);
  const list = held.get(model) ?? [];
  const found = list.find((one) => one.key === key && one.places === places);
  const layout =
    found?.layout ??
    (places
      ? arrangedLayout(model, graphInputOf(model, scope), places, direction)
      : layoutFileGraph(model, scope, undefined, direction));
  held.set(model, [{ key, places, layout }, ...list.filter((one) => one !== found)].slice(0, LAYOUTS_HELD));
  return layout;
}

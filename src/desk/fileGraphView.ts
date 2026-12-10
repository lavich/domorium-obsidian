import { searchOver, type FloatingSearch } from "./floatingSearch";
import { BranchScopeBar, readBranchScope, sameBranch, type BranchScope } from "./branchScope";
import { arrangedLayout } from "./arrangedLayout";
import { placeOf, samePlaces, snap, tenth, type Place, type Places } from "./arrangement";
import { fileGraphOf, graphInputOf, placesOf, type Direction, type FileGraphLayout, type Point } from "./fileGraph";
import type { FileTimeline } from "./fileTimeline";
import { paintStyle } from "./surnameHue";
import type { MenuChoice } from "./dom";
import { GRAPH_DIRECTIONS } from "../settingsData";
import {
  GraphCanvas,
  ZOOM,
  type CanvasScene,
  type GraphView,
  type GraphWindow,
  type Opening,
} from "./graphCanvas";
import type { Grab } from "./graphInput";
import type { GraphLine, GraphNode } from "./fileGraph";
import { familyTitle, lifelineYears, personName } from "./labels";
import { plural, t } from "../i18n";

export { polyline, fitText, ZOOM, type GraphView, type GraphWindow } from "./graphCanvas";


export interface GraphState extends BranchScope {
  view?: GraphView;
  /** The direction `view` was taken in; a view saved without one was taken from top to bottom. */
  direction?: Direction;
}

export interface GraphSettings {
  scope: BranchScope;
  around?: string;
  view?: GraphView;
  direction: Direction;
}

export interface FileGraphHost {
  /** A person or a family. */
  select(xref: string): void;
  /** `view` is absent until the canvas has had a size. */
  stateChanged(settings: { scope: BranchScope; view?: GraphView; direction: Direction }): void;
  setIcon(element: HTMLElement, icon: string): void;
  menu(choices: MenuChoice[], at: HTMLElement | { x: number; y: number }): void;
  directionChosen(direction: Direction): void;
  /** Writes the arrangement into the file as one change; whether it was applied. */
  arrange(next: Places): boolean;
  /** Removes the arrangement from the file as one change; whether it was applied. */
  resetArrangement(): boolean;
  /** The picture the person's page shows, where it can be shown. */
}

const WHOLE_FILE: BranchScope = {};
const NUDGE_WAIT = 700;
const PREVIEW_MOST = 3000;

const centreOf = (card: { x: number; y: number; width: number; height: number }): Point => [card.x + card.width / 2, card.y + card.height / 2];

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

export function readGraphState(state: unknown): GraphState {
  const raw = typeof state === "object" && state !== null ? (state as Record<string, unknown>) : {};
  const view = typeof raw.view === "object" && raw.view !== null ? (raw.view as Record<string, unknown>) : null;
  return {
    ...readBranchScope(raw),
    ...(view && finite(view.x) && finite(view.y) && finite(view.k)
      ? { view: { x: view.x, y: view.y, k: Math.min(ZOOM.max, Math.max(ZOOM.min, view.k)) } }
      : {}),
    ...(GRAPH_DIRECTIONS.includes(raw.direction as Direction) ? { direction: raw.direction as Direction } : {}),
  };
}

/** The graph of a file: a scope bar and a canvas with its search and zoom floating over it. */
export class FileGraphBoard {
  private readonly root: HTMLElement;
  private readonly find: FloatingSearch;
  private readonly scopeBar: BranchScopeBar;
  private readonly canvas: GraphCanvas;
  private model: FileTimeline | null = null;
  private scope: BranchScope = readBranchScope(null);
  private shown: unknown = null;
  private direction: Direction = "TB";
  /** Places the graph draws from instead of the file's: a keyboard burst not yet written, or an arrangement the file refused. */
  private local: Places | null = null;
  private refused: { base: Places | null } | null = null;
  private burst: number | null = null;
  private nudging: Grab | null = null;
  /** The cards selected apart from the record, kept by the canvas that draws them. */
  private group: ReadonlySet<string> = new Set();

  constructor(
    parent: HTMLElement,
    private readonly host: FileGraphHost,
  ) {
    this.root = parent.createDiv({ cls: "gedcom-fg" });
    this.scopeBar = new BranchScopeBar(this.root, {
      prefix: "gedcom-fg",
      change: (next) => this.setScope(next),
    });
    this.canvas = new GraphCanvas(this.root, {
      activateCard: (xref) => this.host.select(xref),
      activateFamily: (xref) => this.host.select(xref),
      branch: (xref) => this.setScope({ focus: xref === this.scope.focus ? undefined : xref }),
      viewChanged: (view) => this.host.stateChanged({ scope: scopeOf(this.scope), view, direction: this.direction }),
      movable: () => this.movable(),
      preview: (grab, centre) => this.preview(grab, centre),
      moved: (grab, centre) => this.moved(grab, centre),
      nudged: (grab, dx, dy) => this.nudged(grab, dx, dy),
      choices: (grab) => this.choices(grab),
      grouped: (ids) => {
        this.group = ids;
      },
    }, {
      setIcon: (element, icon) => this.host.setIcon(element, icon),
      menu: (choices, at) => this.host.menu(choices, at),
      directionChosen: (direction) => this.host.directionChosen(direction),
    });
    this.find = searchOver(this.canvas, (element, icon) => this.host.setIcon(element, icon));
  }

  show(model: FileTimeline, settings: GraphSettings): void {
    const scope = scopeOf(settings.scope);
    const { direction } = settings;
    const first = this.model === null;
    this.catchUp(model);
    const scoped = !sameBranch(scope, this.scope);
    const turned = direction !== this.direction;
    if (!first && (scoped || turned)) {
      this.canvas.clearGroup();
    }
    if (!first && !scoped && !turned && model === this.model) {
      return;
    }
    const opening: Opening | null = first
      ? settings.view
        ? { saved: settings.view }
        : { open: settings.around }
      : turned
        ? { open: settings.around }
        : scoped
          ? { centre: scope.focus ?? this.scope.focus }
          : null;
    this.model = model;
    this.scope = scope;
    this.turnTo(direction);
    this.relayout(opening);
    this.find.refresh();
  }

  /**
   * Turns the graph to `direction`. In sight, around the selected person, else the
   * person whose branch is shown, else the person nearest the centre; out of sight,
   * laid out for the rule of a graph never shown, applied once it has a size again.
   */
  setDirection(direction: Direction, inSight: boolean): void {
    const model = this.model;
    if (direction === this.direction || !model) {
      return;
    }
    this.canvas.clearGroup();
    if (!inSight) {
      this.turnTo(direction);
      this.canvas.waitForSize();
      this.relayout({ open: this.canvas.selectedId() ?? undefined });
      this.find.refresh();
      return;
    }
    const layout = fileGraphOf(model, this.scope, direction, this.local);
    const anchor = [this.canvas.selectedId(), this.scope.focus, this.canvas.nearestToCentre()].find(
      (id): id is string => typeof id === "string" && layout.card.has(id),
    );
    this.turnTo(direction);
    this.shown = layout;
    this.canvas.turn(sceneOf(model, layout, this.scope), anchor);
    this.find.refresh();
  }

  resized(size?: { width: number; height: number }): void {
    this.canvas.resized(size);
  }

  cancelHover(): void {
    this.canvas.cancelHover();
  }

  /** Marks a person selected, and with `reveal` centres on them, in their own branch where this one does not hold them; `null` ends it. */
  select(xref: string | null, reveal: boolean): void {
    if (reveal && xref !== null && this.model?.people.has(xref) && !this.canvas.hasCard(xref)) {
      this.setScope({ focus: xref });
    }
    this.canvas.select(xref, reveal);
  }

  openSearch(): void {
    if (this.find.isOpen()) {
      this.find.focus();
    } else {
      this.find.open();
    }
  }

  view(): GraphView | null {
    return this.canvas.view();
  }

  windowOf(): GraphWindow | null {
    return this.canvas.windowOf();
  }

  needsDraw(window: GraphWindow): boolean {
    return this.canvas.needsDraw(window);
  }

  draw(window: GraphWindow): void {
    this.canvas.draw(window);
  }

  highlight(xref: string | null): void {
    this.canvas.highlight(xref);
  }

  setQuery(query: string): void {
    this.canvas.setQuery(query);
  }

  zoomAt(factor: number, cx: number, cy: number): void {
    this.canvas.zoomAt(factor, cx, cy);
  }

  zoomBy(factor: number): void {
    this.canvas.zoomBy(factor);
  }

  fit(): void {
    this.canvas.fit();
  }

  panBy(dx: number, dy: number): void {
    this.canvas.panBy(dx, dy);
  }

  private turnTo(direction: Direction): void {
    this.direction = direction;
    this.canvas.setDirection(direction);
  }

  private setScope(change: Partial<BranchScope>): void {
    const next: BranchScope = { ...this.scope, ...change };
    if (!next.focus) {
      delete next.focus;
    }
    if (sameBranch(next, this.scope)) {
      return;
    }
    const centre = next.focus ?? this.scope.focus;
    this.canvas.clearGroup();
    this.scope = next;
    this.relayout({ centre });
    const view = this.canvas.view();
    this.host.stateChanged({ scope: scopeOf(next), ...(view ? { view } : {}), direction: this.direction });
  }

  private relayout(opening: Opening | null): void {
    const model = this.model;
    if (!model) {
      return;
    }
    const layout = fileGraphOf(model, this.scope, this.direction, this.local);
    const focus = layout.focus === null ? undefined : model.people.get(layout.focus);
    this.scopeBar.draw({
      total: model.people.size,
      shown: layout.cards.length,
      focusName: focus ? personName(focus.row) : null,
    });
    if (this.shown === layout && !opening) {
      return;
    }
    const before = this.shown as FileGraphLayout | null;
    const from = before && this.originOf(before);
    const to = this.originOf(layout);
    const moved: Point | undefined =
      !opening && from && to && (before?.origin || layout.origin) ? [to[0] - from[0], to[1] - from[1]] : undefined;
    this.shown = layout;
    this.canvas.show(sceneOf(model, layout, this.scope), opening, moved);
  }

  dispose(): void {
    this.flush();
    this.canvas.dispose();
  }

  /** Empties the selection of several cards, as another mode or file does. */
  clearGroup(): void {
    this.canvas.clearGroup();
  }

  private originOf(layout: FileGraphLayout): Point | null {
    if (layout.origin) {
      return layout.origin;
    }
    const root = this.model?.rows[0];
    const card = root === undefined ? undefined : layout.card.get(root);
    return card ? centreOf(card) : null;
  }

  /** Lets go of the places the board drew from once a model arrives: after a write it states them, after an undo it states others. A refused write's are kept until the record changes. */
  private catchUp(model: FileTimeline): void {
    if (this.local === null || model === this.model) {
      return;
    }
    if (this.refused) {
      if (samePlaces(this.refused.base, placesOf(model))) {
        return;
      }
    } else if (this.burst !== null) {
      return;
    }
    this.local = null;
    this.refused = null;
  }

  private movable(): boolean {
    const model = this.model;
    return model !== null && this.scope.focus === undefined && model.arrangement?.foreign !== true;
  }

  /** The places of the whole file with `grab` at `centre`: every card where the graph draws it, so that nothing but the grabbed one moves. */
  private placesWith(grab: Grab, centre: Point): Places | null {
    const model = this.model;
    if (!model) {
      return null;
    }
    const layout = fileGraphOf(model, WHOLE_FILE, this.direction, this.local);
    const base = placesOf(model, this.local);
    const origin = base ? layout.origin : this.originOf(layout);
    if (!origin) {
      return null;
    }
    const cards = new Map<string, Place>();
    for (const xref of model.people.keys()) {
      const card = layout.card.get(xref);
      const place = base?.cards.get(xref) ?? (card ? snap(placeOf(centreOf(card), origin, this.direction)) : undefined);
      if (place) {
        cards.set(xref, place);
      }
    }
    const nodes = new Map<string, Place>();
    for (const xref of model.families.keys()) {
      const place = base?.nodes.get(xref);
      if (place) {
        nodes.set(xref, place);
      }
    }
    const moved = snap(placeOf(centre, origin, this.direction));
    const before = cards.get(grab.id);
    if (!grab.node && before && this.group.has(grab.id)) {
      const by: Place = [moved[0] - before[0], moved[1] - before[1]];
      const carry = (place: Place): Place => [tenth(place[0] + by[0]), tenth(place[1] + by[1])];
      for (const xref of this.group) {
        const place = cards.get(xref);
        if (place) {
          cards.set(xref, carry(place));
        }
      }
      for (const [xref, place] of [...nodes]) {
        const spouses = model.families.get(xref)?.spouses ?? [];
        if (spouses.length > 0 && spouses.every((one) => this.group.has(one))) {
          nodes.set(xref, carry(place));
        }
      }
    } else {
      (grab.node ? nodes : cards).set(grab.id, moved);
    }
    return this.inFileOrder({ cards, nodes }, model);
  }

  private inFileOrder(places: Places, model: FileTimeline): Places {
    const order = <T>(keys: Iterable<string>, from: ReadonlyMap<string, T>): Map<string, T> =>
      new Map([...keys].flatMap((key) => (from.has(key) ? [[key, from.get(key) as T] as const] : [])));
    return { cards: order(model.people.keys(), places.cards), nodes: order(model.families.keys(), places.nodes) };
  }

  private preview(grab: Grab, centre: Point): { nodes: GraphNode[]; lines: GraphLine[] } | null {
    const model = this.model;
    const drawn = this.shown as FileGraphLayout | null;
    const next = this.placesWith(grab, centre);
    if (!model || !drawn || !next || model.people.size > PREVIEW_MOST) {
      return null;
    }
    const moving = grab.node ? [] : this.group.has(grab.id) ? [...this.group] : [grab.id];
    const families = new Set(grab.node ? [grab.id] : [...model.families.values()].filter((family) => moving.some((one) => family.spouses.includes(one) || family.children.includes(one))).map((family) => family.xref));
    const layout = arrangedLayout(model, graphInputOf(model, WHOLE_FILE), next, this.direction, families);
    const from = layout.origin;
    const to = this.originOf(drawn);
    if (!from || !to) {
      return null;
    }
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const shift = ([x, y]: Point): Point => [x + dx, y + dy];
    return {
      nodes: layout.nodes.filter((node) => families.has(node.family)).map((node) => ({ ...node, x: node.x + dx, y: node.y + dy, joins: node.joins.map((join) => join.map(shift)) })),
      lines: layout.lines.filter((line) => families.has(line.family)).map((line) => ({ ...line, points: line.points.map(shift) })),
    };
  }

  private moved(grab: Grab, centre: Point): void {
    const next = this.placesWith(grab, centre);
    if (next) {
      this.commit(next);
      this.announceMany(grab);
    }
  }

  private announceMany(grab: Grab): void {
    if (!grab.node && this.group.size >= 2 && this.group.has(grab.id)) {
      this.canvas.announce(plural("fileGraph.movedMany", this.group.size));
    }
  }

  private nudged(grab: Grab, dx: number, dy: number): void {
    const model = this.model;
    const layout = this.shown as FileGraphLayout | null;
    const found = grab.node ? layout?.node.get(grab.id) : layout?.card.get(grab.id);
    if (!model || !found) {
      return;
    }
    const from: Point = "kind" in found ? [found.x, found.y] : centreOf(found);
    const next = this.placesWith(grab, [from[0] + dx, from[1] + dy]);
    if (!next) {
      return;
    }
    const view = this.root.ownerDocument.defaultView ?? window;
    if (this.burst !== null) {
      view.clearTimeout(this.burst);
    }
    this.local = next;
    this.burst = view.setTimeout(() => this.flush(), NUDGE_WAIT);
    this.relayout(null);
    this.nudging = grab;
  }

  /** Says what a keyboard burst moved, once it is written. */
  private announceBurst(grab: Grab): void {
    const model = this.model;
    if (!model) {
      return;
    }
    if (!grab.node && this.group.size >= 2 && this.group.has(grab.id)) {
      this.announceMany(grab);
      return;
    }
    const person = model.people.get(grab.id);
    const family = model.families.get(grab.id);
    const name = person
      ? personName(person.row)
      : familyTitle((family?.spouses ?? []).flatMap((one) => model.people.get(one)?.row.name ?? [])) || grab.id;
    this.canvas.announce(t("fileGraph.moved", { name }));
  }

  /** Writes a keyboard burst now, as a drop would, which an undo or the closing of the tab asks before it goes on. */
  flush(): void {
    if (this.burst === null) {
      return;
    }
    (this.root.ownerDocument.defaultView ?? window).clearTimeout(this.burst);
    this.burst = null;
    const grab = this.nudging;
    this.nudging = null;
    if (this.local) {
      this.commit(this.local);
      if (grab) {
        this.announceBurst(grab);
      }
    }
  }

  private commit(next: Places): void {
    if (this.burst !== null) {
      (this.root.ownerDocument.defaultView ?? window).clearTimeout(this.burst);
      this.burst = null;
    }
    const base = this.model ? placesOf(this.model) : null;
    this.local = next;
    this.refused = null;
    if (!this.host.arrange(next)) {
      this.refused = { base };
    }
    this.relayout(null);
  }

  private reset(): void {
    const held = this.local;
    this.local = null;
    this.refused = null;
    if (this.burst !== null) {
      (this.root.ownerDocument.defaultView ?? window).clearTimeout(this.burst);
      this.burst = null;
    }
    if (this.model && placesOf(this.model, held)) {
      this.host.resetArrangement();
    }
    this.relayout(null);
  }

  private putBack(family: string): void {
    const model = this.model;
    const base = model && placesOf(model, this.local);
    if (!model || !base) {
      return;
    }
    const nodes = new Map(base.nodes);
    nodes.delete(family);
    this.commit(this.inFileOrder({ cards: base.cards, nodes }, model));
  }

  private choices(grab: Grab | null): MenuChoice[] {
    const model = this.model;
    const places = model && placesOf(model, this.local);
    if (!places) {
      return [];
    }
    const found: MenuChoice[] = [];
    if (grab?.node && this.movable() && places.nodes.has(grab.id)) {
      found.push({ title: t("fileGraph.putNodeBack"), icon: "undo-2", checked: false, run: () => this.putBack(grab.id) });
    }
    found.push({ title: t("fileGraph.resetArrangement"), icon: "rotate-ccw", checked: false, run: () => this.reset() });
    return found;
  }

  /** The command's way in: the arrangement of the file reset, where it has one. */
  resetArrangement(): void {
    this.reset();
  }

  hasArrangement(): boolean {
    const model = this.model;
    return model !== null && placesOf(model, this.local) !== null;
  }

}

function sceneOf(
  model: FileTimeline,
  layout: CanvasScene["layout"],
  scope: BranchScope,
): CanvasScene {
  const search = new Map(
    [...model.people.values()].map((person) => [
      person.xref,
      [personName(person.row), ...person.row.otherNames].join(" ").toLowerCase(),
    ]),
  );
  return {
    layout,
    card: (xref) => {
      const person = model.people.get(xref);
      return person
        ? {
            name: personName(person.row),
            years: lifelineYears(person.lifeline),
            paint: paintStyle(person.surname),
            focus: xref === scope.focus,
            branch: true,
            ...(person.row.given && person.row.surname ? { given: person.row.given, surname: person.row.surname } : {}),
          }
        : undefined;
    },
    family: (xref) => {
      const family = model.families.get(xref);
      if (!family) {
        return undefined;
      }
      const marriage = family.marriage?.event;
      return {
        couple: familyTitle(
          family.spouses
            .map((one) => model.people.get(one)?.row.name)
            .filter((name): name is string => name !== undefined),
        ),
        ...(marriage?.date?.text ? { date: marriage.date.text } : {}),
        ...(marriage?.place ? { place: marriage.place } : {}),
        children: family.children.length,
      };
    },
    branch: (xref) => model.branch(xref),
    search: (xref) => search.get(xref) ?? "",
  };
}

function scopeOf({ focus }: BranchScope): BranchScope {
  return focus === undefined ? {} : { focus };
}

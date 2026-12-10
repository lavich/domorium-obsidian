import { plural, t } from "../i18n";
import { GRAPH_DIRECTIONS } from "../settingsData";
import { cardShape, nameMeasure, polyline, svg } from "./cardRender";
import { DIRECTION_ICONS, floatingDock, HoverDelay, placeInside, prefersReducedMotion, putIcon, zoomControls, type MenuChoice } from "./dom";
import { screenUnits } from "./arrangement";
import type { Direction, FileGraphLayout, GraphCard, GraphLine, GraphNode, Point } from "./fileGraph";
import { beginMotion, MOVE, runMotion, type Motion } from "./graphMotion";
import { GraphInput, type Grab } from "./graphInput";
import { buildItems, type Item } from "./sceneItems";

export { polyline, fitText } from "./cardRender";

export const ZOOM = { min: 0.05, max: 3, fit: 1.4, readable: 0.6, opens: 0.55, far: 0.5 } as const;
const MARGIN = 20;
const BUTTON_STEP = 1.2;
const GLIDE_MS = 400;
const GLIDE_REACH = 2.5;

/** Where the view looks: the graph point at the centre of the canvas, and the scale. */
export interface GraphView {
  x: number;
  y: number;
  k: number;
}

/** The part of the graph in view, in graph coordinates. */
export interface GraphWindow {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface CanvasCard {
  name: string;
  years: string;
  paint: string;
  focus?: boolean;
  branch?: boolean;
  /** Set where the name has both, each then on its own line. */
  given?: string;
  surname?: string;
}

export interface CanvasFamily {
  couple: string;
  date?: string;
  place?: string;
  children: number;
}

/** What is drawn: a layout, and what each of its cards and family nodes says. */
export interface CanvasScene {
  layout: FileGraphLayout;
  card(id: string): CanvasCard | undefined;
  family(id: string): CanvasFamily | undefined;
  /** The branch of a person: the cards lit with theirs. */
  branch(id: string): ReadonlySet<string>;
  /** Every card its person stands on, this one among them. */
  copies?(id: string): Iterable<string>;
  /** What a search reads of a card. */
  search?(id: string): string;
}

export interface GraphCanvasHost {
  activateCard(id: string, keyboard: boolean): void;
  activateFamily(id: string): void;
  branch?(id: string): void;
  viewChanged(view: GraphView): void;
  /** Whether a card or a node can be moved; not in a branch, and not in a file whose record is of another version. */
  movable?(): boolean;
  /** The nodes and lines of the grabbed one's families as they run with it at `centre`, in the layout's coordinates. */
  preview?(grab: Grab, centre: Point): { nodes: GraphNode[]; lines: GraphLine[] } | null;
  moved?(grab: Grab, centre: Point): void;
  /** An arrow key moved the grabbed one by this much in the layout's coordinates. */
  nudged?(grab: Grab, dx: number, dy: number): void;
  /** The cards selected apart from the record, as they stand now. */
  grouped?(ids: ReadonlySet<string>): void;
  /** What a secondary click or a long press on a node, or on the background where `grab` is null, offers. */
  choices?(grab: Grab | null): MenuChoice[];
}

/** How the view is first set once the canvas has a size: as saved, as a new view opens, or on a card. */
export type Opening =
  | { saved: GraphView }
  /**
   * `near`: cards of which one, at least, the opening should bring into view
   * with the card it opens on. `fits`: the least scale at which it opens fitted.
   */
  | { open: string | undefined; near?: string[]; fits?: number }
  | { centre: string | undefined; k?: number };

export interface GraphCanvasOptions {
  /** Obsidian's; where none is handed in, the buttons carry a sign. */
  setIcon?(element: HTMLElement, icon: string): void;
  /** Opens a menu of `choices` under `at`; where none is handed in, the Direction button does nothing. */
  menu?(choices: MenuChoice[], at: HTMLElement | { x: number; y: number }): void;
  /** The reader chose another direction from the Direction button. */
  directionChosen?(direction: Direction): void;
}

/** The cards a family joins, each lit with the others: spouses with spouses and children, children with parents. */
export function relatedIn(layout: FileGraphLayout, families: Iterable<{ id: string; spouses: string[]; children: string[] }>): (id: string) => Set<string> {
  const near = new Map<string, Set<string>>();
  const join = (one: string, other: string): void => {
    near.set(one, (near.get(one) ?? new Set([one])).add(other));
  };
  for (const family of families) {
    const spouses = family.spouses.filter((id) => layout.card.has(id));
    const children = family.children.filter((id) => layout.card.has(id));
    for (const spouse of spouses) {
      for (const other of [...spouses, ...children]) {
        join(spouse, other);
        join(other, spouse);
      }
    }
  }
  return (id) => near.get(id) ?? new Set([id]);
}

function sameCard(before: CanvasScene, after: CanvasScene, id: string): boolean {
  const [a, b] = [before.layout.card.get(id), after.layout.card.get(id)];
  return (
    a !== undefined &&
    b !== undefined &&
    a.width === b.width &&
    a.height === b.height &&
    JSON.stringify(before.card(id)) === JSON.stringify(after.card(id))
  );
}

/** Whether two scenes draw the same picture: the same cards at the same places, saying the same, and the same nodes and lines. */
function sameScene(before: CanvasScene, after: CanvasScene): boolean {
  const [a, b] = [before.layout, after.layout];
  if (
    a.direction !== b.direction ||
    a.width !== b.width ||
    a.height !== b.height ||
    a.focus !== b.focus ||
    a.cards.length !== b.cards.length ||
    a.nodes.length !== b.nodes.length ||
    a.lines.length !== b.lines.length
  ) {
    return false;
  }
  const same = (x: unknown, y: unknown): boolean => JSON.stringify(x) === JSON.stringify(y);
  return (
    a.cards.every((card, at) => {
      const other = b.cards[at];
      return other !== undefined && same(card, other) && same(before.card(card.id), after.card(card.id));
    }) &&
    a.nodes.every((node, at) => {
      const other = b.nodes[at];
      return other !== undefined && same(node, other) && same(before.family(node.family), after.family(node.family));
    }) &&
    a.lines.every((line, at) => same(line.points, b.lines[at]?.points) && line.id === b.lines[at]?.id)
  );
}

let canvases = 0;

/**
 * A layout drawn for the window it is handed and one window around it, a
 * quarter far out, moved by dragging, the wheel and pinching. Hovering and
 * searching only change classes on what is drawn.
 */
export class GraphCanvas {
  readonly el: HTMLElement;
  private readonly doc: Document;
  private readonly id = (canvases += 1);
  private readonly svgEl: SVGSVGElement;
  private readonly viewEl: SVGGElement;
  private readonly linesEl: SVGGElement;
  private readonly itemsEl: SVGGElement;
  private readonly tip: HTMLElement;
  private readonly pop: HTMLElement;

  private scene: CanvasScene | null = null;
  private layout: FileGraphLayout | null = null;
  private lineItems: Item[] = [];
  private placedItems: Item[] = [];
  private readonly drawn = new Map<Item, SVGElement>();
  private drawnWindow: GraphWindow | null = null;
  private drawnFar = false;
  private cardOf = new Map<string, Element>();
  private lit: Element[] = [];
  private highlighted: string | null = null;
  private armed: string | null = null;
  private query = "";
  private matches: string[] = [];
  private match = -1;
  private current: string | null = null;
  private selected: string | null = null;
  private selectedIds = new Set<string>();
  private group = new Set<string>();
  private readonly groupEl: HTMLElement;
  private marqueeEl: HTMLElement | null = null;
  private size = { width: 0, height: 0 };
  private transform: { x: number; y: number; k: number } | null = null;
  private glideTimer: number | null = null;
  private pending: Opening | null = null;
  private frame = false;
  private refocusing = false;
  private wantsFocus: string | null = null;
  private readonly hover: HoverDelay<string>;
  readonly dock: HTMLElement;
  private readonly measureName: (text: string) => number;
  private readonly input: GraphInput;
  private direction: Direction = "TB";
  private readonly directionButton: HTMLElement | null;
  /** Cards drawn before a turn, kept drawn wherever they end so that each is seen turning. */
  private travelling: ReadonlySet<string> = new Set();
  private travelTimer: number | null = null;
  private readonly live: HTMLElement;
  private dragged: { grab: Grab; from: Point } | null = null;
  private previewing: { grab: Grab; centre: Point; frame: number } | null = null;
  private spaceDown: Element | null = null;

  /** The canvas joins `root` where it stands; its tooltip and popover are placed inside `root`. */
  constructor(
    private readonly root: HTMLElement,
    private readonly host: GraphCanvasHost,
    private readonly options: GraphCanvasOptions = {},
  ) {
    this.doc = root.ownerDocument;
    this.measureName = nameMeasure(root);
    this.el = root.createDiv({ cls: "gedcom-fg-canvas" });
    this.input = new GraphInput({
      el: this.el,
      mac: /Mac|iPhone|iPad/u.test(this.doc.defaultView?.navigator.platform ?? ""),
      transform: () => this.transform,
      apply: (at) => this.apply(at),
      stopGlide: () => this.stopGlide(),
      zoomAt: (factor, cx, cy) => this.zoomAt(factor, cx, cy),
      panBy: (dx, dy) => this.panBy(dx, dy),
      hideTip: () => this.hideTip(),
      onControls: (target) => this.onControls(target),
      hovered: (event) => {
        this.hover.rest(this.personAt(event.target), this.highlighted);
        const family = this.nodeAt(event.target);
        if (family !== null) {
          this.showTip(family, event);
        } else {
          this.hideTip();
        }
      },
      left: () => {
        this.hover.rest(null, this.highlighted);
        this.hideTip();
      },
      grab: (event) => this.grabAt(event),
      dragged: (grab, dx, dy) => this.drag(grab, dx, dy),
      dropped: (grab, dx, dy) => this.drop(grab, dx, dy),
      cancelled: () => this.putBack(),
      modified: (event) => this.modifiedPress(event),
      toggled: (event) => this.toggleCard(event),
      marquee: (from, to) => this.drawMarquee(from, to),
      marqueed: (from, to) => this.endMarquee(from, to),
      marqueeCancelled: () => this.dropMarquee(),
      escaped: () => this.clearGroup(),
      hasMenu: (event) => this.menuChoices(event).length > 0,
      menu: (event) => this.openMenu(event),
    });
    this.dock = floatingDock(this.el, "gedcom-fg");
    this.groupEl = this.el.createDiv({ cls: "gedcom-fg-group" });
    this.groupEl.toggle(false);
    this.live = this.el.createDiv({ cls: "gedcom-fg-live", attr: { "aria-live": "polite", role: "status" } });
    const controls = zoomControls(this.dock, "gedcom-fg", this.options.setIcon && ((element, icon) => this.options.setIcon?.(element, icon)), {
      out: () => this.zoomBy(1 / BUTTON_STEP),
      in: () => this.zoomBy(BUTTON_STEP),
      fit: () => this.fit(),
      direction: (button) => this.openDirections(button),
    });
    this.directionButton = controls.querySelector<HTMLElement>(".gedcom-fg-direction");
    this.setDirection("TB");
    this.svgEl = svg(this.doc, "svg", "gedcom-fg-svg");
    this.viewEl = svg(this.doc, "g", "gedcom-fg-view");
    this.linesEl = svg(this.doc, "g", "gedcom-fg-lines");
    this.itemsEl = svg(this.doc, "g", "gedcom-fg-items");
    this.viewEl.append(this.linesEl, this.itemsEl);
    this.viewEl.addEventListener("transitionend", (event) => {
      if (event.target === this.viewEl) {
        this.endGlide();
      }
    });
    this.svgEl.append(this.viewEl);
    this.el.append(this.svgEl);
    this.tip = root.createDiv({ cls: "gedcom-fg-tip", attr: { role: "tooltip", id: `gedcom-fg-tip-${this.id}` } });
    this.pop = root.createDiv({ cls: "gedcom-fg-pop" });
    this.hover = new HoverDelay(this.doc.defaultView ?? window, (id) => this.highlight(id));
    this.listen();
  }

  /** Draws a new scene; `opening` sets the view once the canvas has a size, else the view is kept, moved by `moved` where the layout's coordinates moved under it. */
  show(scene: CanvasScene, opening: Opening | null, moved?: Point): void {
    if (opening) {
      this.pending = opening;
    }
    if (!opening && !moved && this.scene && sameScene(this.scene, scene)) {
      this.scene = scene;
      this.layout = scene.layout;
      return;
    }
    const motion = opening && "centre" in opening ? beginMotion(this.doc, this.layout, this.drawn, scene.layout) : null;
    this.replace(scene, motion, () => {
      this.settle();
      const at = this.transform;
      if (moved && !opening && at) {
        this.apply({ x: at.x - moved[0] * at.k, y: at.y - moved[1] * at.k, k: at.k });
      }
    });
  }

  /**
   * Draws the scene of a layout turned to another direction around `anchor`, at
   * the same zoom: its card stays on the screen where it was, the others turning
   * around it, or is brought to the centre, at once, where it was out of view.
   */
  turn(scene: CanvasScene, anchor: string | undefined): void {
    this.stopGlide();
    this.endTravel(false);
    const at = this.transform;
    const before = anchor === undefined ? undefined : this.layout?.card.get(anchor);
    const after = anchor === undefined ? undefined : scene.layout.card.get(anchor);
    if (!at || !before || !after || this.size.width <= 0) {
      this.show(scene, { open: anchor });
      return;
    }
    const centre = (card: GraphCard): Point => [card.x + card.width / 2, card.y + card.height / 2];
    const [bx, by] = centre(before);
    const [ax, ay] = centre(after);
    const [sx, sy] = [at.x + bx * at.k, at.y + by * at.k];
    const inView = sx >= 0 && sx <= this.size.width && sy >= 0 && sy <= this.size.height;
    const [tx, ty] = inView ? [sx, sy] : [this.size.width / 2, this.size.height / 2];
    const motion = inView ? beginMotion(this.doc, this.layout, this.drawn, scene.layout, { x: ax - bx, y: ay - by }) : null;
    this.pending = null;
    this.travelling = new Set(motion?.from.keys());
    this.replace(scene, motion, () => this.apply({ x: tx - ax * at.k, y: ty - ay * at.k, k: at.k }));
    if (motion) {
      this.travelTimer = (this.doc.defaultView ?? window).setTimeout(() => this.endTravel(true), MOVE.ms);
    } else {
      this.travelling = new Set();
    }
  }

  /** Lets go of what the canvas listens to outside itself. */
  dispose(): void {
    this.input.dispose();
  }

  /**
   * Forgets the canvas's size, so the opening last handed in waits for the next
   * real one: a graph laid out while its tab is hidden keeps the size it had
   * before, which a resize meanwhile has made wrong.
   */
  waitForSize(): void {
    this.size = { width: 0, height: 0 };
  }

  /** Lets the cards kept drawn for a turn go, drawing again for the window in view. */
  private endTravel(redraw: boolean): void {
    if (this.travelTimer !== null) {
      (this.doc.defaultView ?? window).clearTimeout(this.travelTimer);
      this.travelTimer = null;
    }
    if (this.travelling.size === 0) {
      return;
    }
    this.travelling = new Set();
    const inView = redraw ? this.windowOf() : null;
    if (inView) {
      this.draw(inView);
    }
  }

  /** The direction the Direction button names and checks. */
  setDirection(direction: Direction): void {
    this.direction = direction;
    const button = this.directionButton;
    if (!button) {
      return;
    }
    button.empty();
    putIcon(button, DIRECTION_ICONS[direction], this.options.setIcon && ((element, icon) => this.options.setIcon?.(element, icon)));
    button.setAttribute("aria-label", t("overview.direction", { direction: t(`graphDirection.${direction}`) }));
  }

  selectedId(): string | null {
    return this.selected;
  }

  /** The person whose card is nearest the point at the centre of the view. */
  nearestToCentre(): string | undefined {
    const layout = this.layout;
    const view = this.view();
    if (!layout || !view) {
      return undefined;
    }
    let nearest: string | undefined;
    let distance = Infinity;
    for (const card of layout.cards) {
      const apart = Math.hypot(card.x + card.width / 2 - view.x, card.y + card.height / 2 - view.y);
      if (apart < distance) {
        distance = apart;
        nearest = card.id;
      }
    }
    return nearest;
  }

  private openDirections(button: HTMLElement): void {
    this.options.menu?.(
      GRAPH_DIRECTIONS.map((direction) => ({
        title: t(`graphDirection.${direction}`),
        icon: DIRECTION_ICONS[direction],
        checked: direction === this.direction,
        run: () => {
          if (direction !== this.direction) {
            this.options.directionChosen?.(direction);
          }
        },
      })),
      button,
    );
  }

  private replace(scene: CanvasScene, motion: Motion | null, place: () => void): void {
    this.hideTip();
    const active = this.doc.activeElement;
    const kept = active && this.el.contains(active)
      ? { id: this.personAt(active), pill: active.hasAttribute("data-branch") }
      : null;
    const before = this.scene;
    this.scene = scene;
    this.layout = scene.layout;
    this.markSelectedIds();
    this.arm(null);
    if ([...this.group].some((id) => !scene.layout.card.has(id))) {
      this.setGroup(new Set([...this.group].filter((id) => scene.layout.card.has(id))));
    }
    this.el.classList.toggle("is-movable", this.host.movable?.() === true);
    const built = buildItems(scene, this.doc, (card, far) =>
      cardShape(this.doc, card.placed, card.shown, far, {
        dim: this.misses(card.placed.id),
        armed: card.placed.id === this.armed,
        current: card.placed.id === this.current,
        selected: this.selectedIds.has(card.placed.id),
        grouped: this.group.has(card.placed.id),
        measure: this.measureName,
      }),
    );
    this.placedItems = built.placed;
    this.lineItems = built.lines;
    const leaving = new Set(motion?.ghosts);
    const carried = new Map<string, SVGElement>();
    for (const [item, element] of this.drawn) {
      if (item.kind === "card" && !motion && before && this.drawnFar === this.far() && sameCard(before, scene, item.id)) {
        carried.set(item.id, element);
      } else if (!leaving.has(element)) {
        this.refocusing = true;
        try {
          element.remove();
        } finally {
          this.refocusing = false;
        }
      }
    }
    this.drawn.clear();
    for (const item of built.placed) {
      const element = item.kind === "card" ? carried.get(item.id) : undefined;
      const card = item.kind === "card" ? scene.layout.card.get(item.id) : undefined;
      if (element && card) {
        element.setAttribute("transform", `translate(${card.x},${card.y})`);
        element.classList.remove("is-moving");
        this.drawn.set(item, element);
        carried.delete(item.id);
      }
    }
    for (const element of carried.values()) {
      element.remove();
    }
    this.drawnWindow = null;
    if (this.highlighted !== null && !scene.layout.card.has(this.highlighted)) {
      this.highlighted = null;
    }
    this.setQuery(this.query);
    place();
    this.redrawIfNeeded();
    if (motion) {
      runMotion(motion, this.drawn, scene.layout);
    }
    if (kept?.id) {
      this.refocus(this.cardOf.get(kept.id), kept.pill);
    }
  }

  resized(size?: { width: number; height: number }): void {
    const next = size ?? { width: this.el.clientWidth, height: this.el.clientHeight };
    if (next.width <= 0 || next.height <= 0) {
      return;
    }
    this.size = next;
    this.settle();
    this.redrawIfNeeded();
  }

  view(): GraphView | null {
    const at = this.transform;
    if (!at) {
      return null;
    }
    return { x: (this.size.width / 2 - at.x) / at.k, y: (this.size.height / 2 - at.y) / at.k, k: at.k };
  }

  windowOf(): GraphWindow | null {
    const at = this.transform;
    if (!at) {
      return null;
    }
    return {
      left: -at.x / at.k,
      top: -at.y / at.k,
      right: (this.size.width - at.x) / at.k,
      bottom: (this.size.height - at.y) / at.k,
    };
  }

  needsDraw(window: GraphWindow): boolean {
    const drawn = this.drawnWindow;
    return (
      drawn === null ||
      this.far() !== this.drawnFar ||
      window.left < drawn.left ||
      window.top < drawn.top ||
      window.right > drawn.right ||
      window.bottom > drawn.bottom
    );
  }

  draw(window: GraphWindow, around?: number): void {
    if (!this.layout) {
      return;
    }
    const far = this.far();
    const width = window.right - window.left;
    const height = window.bottom - window.top;
    const margin = around ?? (far ? 0.25 : 1);
    const range: GraphWindow = {
      left: window.left - width * margin,
      top: window.top - height * margin,
      right: window.right + width * margin,
      bottom: window.bottom + height * margin,
    };
    const active = this.doc.activeElement;
    const focused = active ? this.itemOf(active) : null;
    const focusedPill = active?.hasAttribute("data-branch") ?? false;
    if (far !== this.drawnFar) {
      for (const element of this.drawn.values()) {
        element.remove();
      }
      this.drawn.clear();
    }
    this.drawnFar = far;
    this.drawnWindow = range;
    const inRange = (item: Item): boolean =>
      item === focused ||
      (item.kind === "card" && this.travelling.has(item.id)) ||
      (item.right >= range.left && item.left <= range.right && item.bottom >= range.top && item.top <= range.bottom);
    this.place(this.lineItems, this.linesEl, inRange, far);
    this.place(this.placedItems, this.itemsEl, inRange, far);
    this.mapDrawn();
    for (const element of this.lit) {
      element.classList.remove("is-on", "is-hl");
    }
    this.lit = [];
    this.highlight(this.highlighted, true);
    if (focused) {
      this.refocus(this.drawn.get(focused), focusedPill);
    }
    const wanted = this.wantsFocus === null ? undefined : this.cardOf.get(this.wantsFocus);
    if (wanted) {
      this.wantsFocus = null;
      this.refocus(wanted, false);
    }
  }

  private refocus(element: Element | undefined, pill: boolean): void {
    const target = pill ? element?.querySelector<SVGElement>("[data-branch]") : this.focusTarget(element);
    if (target && target !== this.doc.activeElement) {
      this.refocusing = true;
      try {
        target.focus({ preventScroll: true });
      } finally {
        this.refocusing = false;
      }
    }
  }

  /** Stops a light the pointer has asked for and not yet waited out, as a view closes. */
  cancelHover(): void {
    this.hover.cancel();
  }

  highlight(id: string | null, force = false): void {
    this.hover.cancel();
    if (id === this.highlighted && !force) {
      return;
    }
    this.highlighted = id;
    for (const element of this.lit) {
      element.classList.remove("is-on", "is-hl");
    }
    this.lit = [];
    const scene = this.scene;
    const shown = id !== null && scene !== null && scene.layout.card.has(id);
    this.svgEl.classList.toggle("has-hl", shown);
    if (!shown || id === null || !scene) {
      return;
    }
    const light = (element: Element, self: boolean): void => {
      element.classList.add("is-on");
      if (self) {
        element.classList.add("is-hl");
      }
      this.lit.push(element);
    };
    const selves = new Set(scene.copies?.(id) ?? [id]);
    const branch: ReadonlySet<string> =
      selves.size === 1 ? scene.branch([...selves][0] ?? id) : new Set([...selves].flatMap((self) => [...scene.branch(self)]));
    for (const member of branch) {
      const card = this.cardOf.get(member);
      if (card && !card.classList.contains("is-on")) {
        light(card, selves.has(member));
      }
    }
  }

  hasCard(id: string): boolean {
    return this.layout?.card.has(id) ?? false;
  }

  /** Marks the person's cards as selected until another is, and centres on them only where `reveal` says so; a card not drawn shows the mark once it is. */
  select(id: string | null, reveal: boolean): void {
    this.selected = id;
    this.markSelectedIds();
    for (const [one, element] of this.cardOf) {
      element.classList.toggle("is-selected", this.selectedIds.has(one));
    }
    if (id === null || !reveal) {
      return;
    }
    const k = this.transform && this.transform.k >= ZOOM.far ? this.transform.k : ZOOM.readable;
    if (this.transform && this.size.width > 0) {
      this.centreOn(id, k, true);
    } else {
      this.pending = { centre: id, k };
    }
  }

  private markSelectedIds(): void {
    this.selectedIds = new Set(
      this.selected === null ? [] : (this.scene?.copies?.(this.selected) ?? [this.selected]),
    );
  }

  /** Gives a card the keyboard's focus without moving the view to it, now or once it is drawn. */
  focusCard(id: string): void {
    const card = this.cardOf.get(id);
    if (card) {
      this.refocus(card, false);
      return;
    }
    this.wantsFocus = id;
  }

  setQuery(query: string): void {
    this.query = query.trim().toLowerCase();
    this.match = -1;
    this.current = null;
    this.matches =
      this.query === "" || !this.layout
        ? []
        : this.layout.cards.map((card) => card.id).filter((id) => !this.misses(id));
    for (const [id, element] of this.cardOf) {
      element.classList.toggle("is-dim", this.misses(id));
      element.classList.remove("is-current");
    }
  }

  matchInfo(): { index: number; total: number } {
    return { index: this.match, total: this.matches.length };
  }

  private onControls(target: EventTarget | null): boolean {
    return target instanceof Element && target.closest(".gedcom-fg-dock, .gedcom-fg-group") !== null;
  }

  stepMatch(by: 1 | -1): string | null {
    if (this.matches.length === 0) {
      return null;
    }
    const total = this.matches.length;
    this.match = this.match < 0 ? (by > 0 ? 0 : total - 1) : (this.match + by + total) % total;
    const id = this.matches[this.match] ?? null;
    this.current = id;
    for (const [one, element] of this.cardOf) {
      element.classList.toggle("is-current", one === id);
    }
    if (id !== null) {
      const k = this.transform && this.transform.k >= ZOOM.far ? this.transform.k : ZOOM.readable;
      this.highlight(id);
      this.centreOn(id, k, true);
    }
    return id;
  }

  zoomAt(factor: number, cx: number, cy: number, glide = false): void {
    if (!glide) {
      this.stopGlide();
    }
    const at = this.transform;
    if (!at) {
      return;
    }
    const k = Math.max(ZOOM.min, Math.min(ZOOM.max, at.k * factor));
    this.apply({ x: cx - ((cx - at.x) * k) / at.k, y: cy - ((cy - at.y) * k) / at.k, k }, glide);
  }

  zoomBy(factor: number): void {
    this.zoomAt(factor, this.size.width / 2, this.size.height / 2, true);
  }

  fit(glide = true): void {
    const layout = this.layout;
    if (!layout || this.size.width <= 0) {
      return;
    }
    const k = this.fitScale(layout);
    this.apply(
      {
        x: this.size.width / 2 - (layout.width / 2) * k,
        y: this.size.height / 2 - (layout.height / 2) * k,
        k,
      },
      glide,
    );
  }

  panBy(dx: number, dy: number): void {
    this.stopGlide();
    const at = this.transform;
    if (at) {
      this.apply({ x: at.x + dx, y: at.y + dy, k: at.k });
    }
  }

  private fitScale(layout: FileGraphLayout): number {
    const k = Math.min(
      ZOOM.fit,
      (this.size.width - 2 * MARGIN) / Math.max(layout.width, 1),
      (this.size.height - 2 * MARGIN) / Math.max(layout.height, 1),
    );
    return Math.max(ZOOM.min, k);
  }

  private centreOn(id: string | undefined, k: number, glide = false): boolean {
    const card = id === undefined ? undefined : this.layout?.card.get(id);
    if (!card) {
      return false;
    }
    this.apply(
      {
        x: this.size.width / 2 - (card.x + card.width / 2) * k,
        y: this.size.height / 2 - (card.y + card.height / 2) * k,
        k,
      },
      glide,
    );
    return true;
  }

  private settle(): void {
    const layout = this.layout;
    const pending = this.pending;
    if (!layout || !pending || this.size.width <= 0 || this.size.height <= 0) {
      return;
    }
    this.pending = null;
    if ("saved" in pending) {
      const { x, y, k } = pending.saved;
      this.apply({ x: this.size.width / 2 - x * k, y: this.size.height / 2 - y * k, k });
      return;
    }
    if ("centre" in pending) {
      if (!this.centreOn(pending.centre, pending.k ?? ZOOM.readable, this.transform !== null) && !this.transform) {
        this.fit(false);
      }
      return;
    }
    if (this.fitScale(layout) >= (pending.fits ?? ZOOM.opens)) {
      this.fit();
      return;
    }
    if (pending.open !== undefined && pending.near && pending.near.length > 0 && this.openNear(pending.open, pending.near)) {
      return;
    }
    const first = layout.cards[0]?.id;
    for (const id of [pending.open, layout.focus ?? undefined, first]) {
      if (this.centreOn(id, ZOOM.readable)) {
        return;
      }
    }
    this.fit();
  }

  /** Centred on a card where one of `near` is then in view, else between it and the nearest, zoomed out as far as `far` to show both. */
  private openNear(id: string, near: string[]): boolean {
    const layout = this.layout;
    const from = layout?.card.get(id);
    if (!layout || !from) {
      return false;
    }
    const centre = (card: GraphCard): Point => [card.x + card.width / 2, card.y + card.height / 2];
    const [fx, fy] = centre(from);
    const room = (k: number): [number, number] => [(this.size.width - 2 * MARGIN) / k, (this.size.height - 2 * MARGIN) / k];
    const [w, h] = room(ZOOM.readable);
    let nearest: GraphCard | undefined;
    let distance = Infinity;
    for (const other of near) {
      const card = layout.card.get(other);
      if (!card) {
        continue;
      }
      const [x, y] = centre(card);
      if (Math.abs(x - fx) + card.width / 2 <= w / 2 && Math.abs(y - fy) + card.height / 2 <= h / 2) {
        return this.centreOn(id, ZOOM.readable);
      }
      const apart = Math.hypot(x - fx, y - fy);
      if (apart < distance) {
        distance = apart;
        nearest = card;
      }
    }
    if (!nearest) {
      return false;
    }
    const [nx, ny] = centre(nearest);
    const span = Math.abs(nx - fx) + (from.width + nearest.width) / 2;
    const tall = Math.abs(ny - fy) + (from.height + nearest.height) / 2;
    const k = Math.max(
      ZOOM.far,
      Math.min(ZOOM.readable, (this.size.width - 2 * MARGIN) / span, (this.size.height - 2 * MARGIN) / tall),
    );
    this.apply({ x: this.size.width / 2 - ((fx + nx) / 2) * k, y: this.size.height / 2 - ((fy + ny) / 2) * k, k });
    return true;
  }

  /**
   * A move the reader did not drag glides by a CSS transition, unless they ask for reduced motion or
   * the move is longer than a glide can show without a streak, which jumps as a drag does.
   */
  private apply(at: { x: number; y: number; k: number }, glide = false): void {
    const from = this.visibleTransform() ?? this.transform;
    const gliding = glide && from !== null && !prefersReducedMotion(this.doc) && this.glides(from, at);
    this.transform = at;
    if (gliding && from) {
      this.drawBetween(from, at);
      this.beginGlide();
    } else {
      this.endGlide();
    }
    this.viewEl.style.transform = `translate(${at.x}px, ${at.y}px) scale(${at.k})`;
    this.root.toggleClass("is-far", this.far());
    this.closePop();
    this.scheduleDraw();
    const view = this.view();
    if (view) {
      this.host.viewChanged(view);
    }
  }

  private glides(from: { x: number; y: number }, to: { x: number; y: number }): boolean {
    return (
      this.size.width > 0 &&
      Math.abs(to.x - from.x) <= GLIDE_REACH * this.size.width &&
      Math.abs(to.y - from.y) <= GLIDE_REACH * this.size.height
    );
  }

  /** Both ends of a glide are drawn before it starts, and stay, so nothing appears in the middle of it. */
  private drawBetween(from: { x: number; y: number; k: number }, to: { x: number; y: number; k: number }): void {
    const [a, b] = [from, to].map((at) => ({
      left: -at.x / at.k,
      top: -at.y / at.k,
      right: (this.size.width - at.x) / at.k,
      bottom: (this.size.height - at.y) / at.k,
    }));
    if (a && b) {
      this.draw(
        {
          left: Math.min(a.left, b.left),
          top: Math.min(a.top, b.top),
          right: Math.max(a.right, b.right),
          bottom: Math.max(a.bottom, b.bottom),
        },
        0.25,
      );
    }
  }

  private beginGlide(): void {
    this.viewEl.classList.add("is-gliding");
    this.clearGlideTimer();
    this.glideTimer = (this.doc.defaultView ?? window).setTimeout(() => this.endGlide(), GLIDE_MS + 150);
  }

  private endGlide(): void {
    this.viewEl.classList.remove("is-gliding");
    this.clearGlideTimer();
  }

  private clearGlideTimer(): void {
    if (this.glideTimer !== null) {
      (this.doc.defaultView ?? window).clearTimeout(this.glideTimer);
      this.glideTimer = null;
    }
  }

  /** Where the view is drawn right now, which is between where it was and where it goes while it glides. */
  private visibleTransform(): { x: number; y: number; k: number } | null {
    if (!this.viewEl.classList.contains("is-gliding")) {
      return this.transform;
    }
    const matrix = this.doc.defaultView?.getComputedStyle(this.viewEl).transform ?? "";
    const parts = /^matrix\(([^)]+)\)$/.exec(matrix)?.[1]?.split(",").map(Number);
    const [a, , , , e, f] = parts ?? [];
    return a !== undefined && e !== undefined && f !== undefined && [a, e, f].every(Number.isFinite)
      ? { x: e, y: f, k: a }
      : this.transform;
  }

  /** A drag, the wheel or a key takes over from a glide at the place it has reached, with no jump. */
  private stopGlide(): void {
    if (!this.viewEl.classList.contains("is-gliding")) {
      return;
    }
    const at = this.visibleTransform();
    this.endGlide();
    if (at) {
      this.transform = at;
      this.viewEl.style.transform = `translate(${at.x}px, ${at.y}px) scale(${at.k})`;
      this.scheduleDraw();
    }
  }

  private far(): boolean {
    return (this.transform?.k ?? 1) < ZOOM.far;
  }

  private scheduleDraw(): void {
    if (this.frame) {
      return;
    }
    this.frame = true;
    (this.doc.defaultView ?? window).requestAnimationFrame(() => {
      this.frame = false;
      this.redrawIfNeeded();
    });
  }

  private redrawIfNeeded(): void {
    const window = this.windowOf();
    if (window && this.needsDraw(window)) {
      this.draw(window);
    }
  }

  private place(items: Item[], layer: SVGGElement, inRange: (item: Item) => boolean, far: boolean): void {
    let previous: SVGElement | null = null;
    for (const item of items) {
      const held = this.drawn.get(item);
      if (!inRange(item)) {
        if (held) {
          held.remove();
          this.drawn.delete(item);
        }
        continue;
      }
      if (held) {
        previous = held;
        continue;
      }
      const element = item.make(far);
      if (previous) {
        previous.after(element);
      } else {
        layer.prepend(element);
      }
      this.drawn.set(item, element);
      previous = element;
    }
  }

  private mapDrawn(): void {
    this.cardOf = new Map();
    for (const [item, element] of this.drawn) {
      if (item.kind === "card") {
        this.cardOf.set(item.id, element);
      }
    }
  }

  private itemOf(element: Element): Item | null {
    const holder = element.closest("[data-p], .gedcom-fg-family");
    if (!holder) {
      return null;
    }
    for (const [item, drawn] of this.drawn) {
      if (drawn === holder) {
        return item;
      }
    }
    return null;
  }

  private focusTarget(element: Element | undefined): SVGElement | null {
    return element?.querySelector<SVGElement>("[data-card], [data-node]") ?? null;
  }

  private misses(id: string): boolean {
    return this.query !== "" && !(this.scene?.search?.(id) ?? "").includes(this.query);
  }

  private personAt(target: EventTarget | null): string | null {
    const found = target instanceof Element ? target.closest("[data-p]") : null;
    return found?.getAttribute("data-p") ?? null;
  }

  private nodeAt(target: EventTarget | null): string | null {
    const found = target instanceof Element ? target.closest("[data-node]") : null;
    return found?.getAttribute("data-node") ?? null;
  }

  private listen(): void {
    this.input.listen();
    this.el.addEventListener("click", (event) => {
      if (!this.onControls(event.target)) {
        this.activate(event, false);
      }
    });
    this.el.addEventListener("keydown", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target?.closest("[data-card], [data-branch], [data-node]")) {
        return;
      }
      if (event.key === " ") {
        event.preventDefault();
        this.spaceDown = target;
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        this.activate(event, true);
        return;
      }
      this.nudge(event, target);
    });
    this.el.addEventListener("keyup", (event) => {
      const down = this.spaceDown;
      if (event.key !== " " || !down) {
        return;
      }
      this.spaceDown = null;
      if (event.target === down && !this.input.spaceDragged()) {
        this.activate(event, true);
      }
    });
    this.el.addEventListener("focusin", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) {
        return;
      }
      if (!this.refocusing) {
        this.bringIntoView(target);
      }
      const id = this.personAt(target);
      if (id !== null) {
        this.highlight(id);
      }
      const family = this.nodeAt(target);
      if (family !== null) {
        const box = target.getBoundingClientRect();
        this.showTip(family, { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 });
      }
    });
    this.el.addEventListener("focusout", (event) => {
      this.hideTip();
      const next = event.relatedTarget instanceof Element ? event.relatedTarget : null;
      if (this.refocusing || (next && this.el.contains(next) && this.personAt(next) !== null)) {
        return;
      }
      if (this.armed === null) {
        this.highlight(null);
      }
    });
    this.root.addEventListener("click", (event) => {
      const target = event.target instanceof Node ? event.target : null;
      if (target && !this.pop.contains(target) && !this.el.contains(target)) {
        this.closePop();
      }
    });
  }

  /** The cards selected with a modifier or a marquee, apart from the selected record. */
  grouping(): ReadonlySet<string> {
    return this.group;
  }

  /** Empties the selection; whether there was one. */
  clearGroup(): boolean {
    if (this.group.size === 0) {
      return false;
    }
    this.setGroup(new Set());
    return true;
  }

  private setGroup(next: Set<string>): void {
    const was = this.group.size;
    this.group = next;
    for (const [id, element] of this.cardOf) {
      element.classList.toggle("is-grouped", next.has(id));
    }
    this.groupEl.empty();
    if (next.size >= 2) {
      this.groupEl.createSpan({ text: plural("fileGraph.selected", next.size) });
      const clear = this.groupEl.createEl("button", { cls: "clickable-icon", attr: { type: "button", "aria-label": t("fileGraph.clearSelection") } });
      clear.addEventListener("click", () => this.clearGroup());
      putIcon(clear, "x", this.options.setIcon && ((element, icon) => this.options.setIcon?.(element, icon)));
      this.groupEl.toggle(true);
      this.announce(plural("fileGraph.selected", next.size));
    } else {
      this.groupEl.toggle(false);
      if (was >= 2) {
        this.announce(t("fileGraph.selectionCleared"));
      }
    }
    this.host.grouped?.(next);
  }

  private modifiedPress(event: PointerEvent): "card" | "marquee" | "group" | null {
    const target = event.target instanceof Element ? event.target : null;
    if (!target || this.host.movable?.() !== true || this.onControls(target) || target.closest("[data-branch], [data-node]")) {
      return null;
    }
    const id = this.personAt(target);
    if (id !== null) {
      return this.group.has(id) ? "group" : "card";
    }
    return event.shiftKey ? "marquee" : null;
  }

  private toggleCard(event: { target: EventTarget | null }): void {
    const id = this.personAt(event.target);
    if (id === null) {
      return;
    }
    const next = new Set(this.group);
    if (!next.delete(id)) {
      next.add(id);
    }
    this.setGroup(next);
  }

  private drawMarquee(from: Point, to: Point): void {
    const box = this.el.getBoundingClientRect();
    const element = (this.marqueeEl ??= this.el.createDiv({ cls: "gedcom-fg-marquee" }));
    element.setCssProps({
      left: `${Math.min(from[0], to[0]) - box.left}px`,
      top: `${Math.min(from[1], to[1]) - box.top}px`,
      width: `${Math.abs(from[0] - to[0])}px`,
      height: `${Math.abs(from[1] - to[1])}px`,
    });
  }

  private dropMarquee(): void {
    this.marqueeEl?.remove();
    this.marqueeEl = null;
  }

  private endMarquee(from: Point, to: Point): void {
    this.dropMarquee();
    const at = this.transform;
    const layout = this.layout;
    if (!at || !layout) {
      return;
    }
    const box = this.el.getBoundingClientRect();
    const graph = ([x, y]: Point): Point => [(x - box.left - at.x) / at.k, (y - box.top - at.y) / at.k];
    const [a, b] = [graph(from), graph(to)];
    const [left, right, top, bottom] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    const next = new Set(this.group);
    for (const card of layout.cards) {
      if (card.x <= right && card.x + card.width >= left && card.y <= bottom && card.y + card.height >= top) {
        next.add(card.id);
      }
    }
    this.setGroup(next);
  }

  /** Says what happened to a card, for a reader who cannot see it move. */
  announce(text: string): void {
    this.live.setText(text);
  }

  private grabAt(event: PointerEvent): Grab | null {
    const target = event.target instanceof Element ? event.target : null;
    if (!target || this.host.movable?.() !== true || target.closest("[data-branch]")) {
      return null;
    }
    const node = this.nodeAt(target);
    if (node !== null) {
      return { id: node, node: true };
    }
    const id = this.personAt(target);
    return id === null ? null : { id, node: false };
  }

  private centreOf(grab: Grab): Point | null {
    const layout = this.layout;
    if (grab.node) {
      const node = layout?.node.get(grab.id);
      return node ? [node.x, node.y] : null;
    }
    const card = layout?.card.get(grab.id);
    return card ? [card.x + card.width / 2, card.y + card.height / 2] : null;
  }

  private drag(grab: Grab, dx: number, dy: number): void {
    const from = this.centreOf(grab);
    const k = this.transform?.k ?? 1;
    if (!from) {
      return;
    }
    this.dragged = { grab, from };
    const centre: Point = [from[0] + dx / k, from[1] + dy / k];
    for (const id of grab.node ? [] : this.group.has(grab.id) ? this.group : [grab.id]) {
      const card = this.layout?.card.get(id);
      const element = this.cardOf.get(id);
      if (card && element) {
        element.setAttribute("transform", `translate(${card.x + dx / k},${card.y + dy / k})`);
        element.classList.add("is-moving");
      }
    }
    if (this.previewing) {
      this.previewing.grab = grab;
      this.previewing.centre = centre;
      return;
    }
    const view = this.doc.defaultView ?? window;
    this.previewing = {
      grab,
      centre,
      frame: view.requestAnimationFrame(() => {
        const asked = this.previewing;
        this.previewing = null;
        const made = asked && this.host.preview?.(asked.grab, asked.centre);
        if (made) {
          this.restyle(made);
        }
      }),
    };
  }

  private stopPreview(): void {
    if (this.previewing) {
      (this.doc.defaultView ?? window).cancelAnimationFrame(this.previewing.frame);
      this.previewing = null;
    }
  }

  private restyle({ nodes, lines }: { nodes: GraphNode[]; lines: GraphLine[] }): void {
    const byId = new Map<string, SVGElement>();
    for (const [item, element] of this.drawn) {
      if (item.kind !== "card") {
        byId.set(`${item.kind}:${item.id}`, element);
      }
    }
    for (const node of nodes) {
      const group = byId.get(`node:${node.family}`);
      if (!group) {
        continue;
      }
      const handle = group.querySelector(".gedcom-fg-node");
      group.querySelectorAll(".gedcom-fg-join").forEach((path) => path.remove());
      for (const join of node.joins) {
        group.insertBefore(svg(this.doc, "path", "gedcom-fg-join", { d: polyline(join) }), handle);
      }
      const circle = group.querySelector("circle");
      circle?.setAttribute("cx", String(node.x));
      circle?.setAttribute("cy", String(node.y));
      const year = group.querySelector(".gedcom-fg-node-year");
      year?.setAttribute("x", String(node.x));
      year?.setAttribute("y", String(node.y + 3.5));
    }
    for (const line of lines) {
      byId.get(`line:${line.id}`)?.setAttribute("d", polyline(line.points));
    }
  }

  private drop(grab: Grab, dx: number, dy: number): void {
    const from = this.dragged?.grab.id === grab.id ? this.dragged.from : this.centreOf(grab);
    const k = this.transform?.k ?? 1;
    this.dragged = null;
    if (!from) {
      return;
    }
    const before = this.layout;
    this.stopPreview();
    this.host.moved?.(grab, [from[0] + dx / k, from[1] + dy / k]);
    if (this.layout === before) {
      this.putBack();
    }
  }

  private putBack(): void {
    this.stopPreview();
    this.dragged = null;
    if (this.scene) {
      this.replace(this.scene, null, () => undefined);
    }
  }

  private nudge(event: KeyboardEvent, target: Element): void {
    const [across, down] = screenUnits(this.direction).map((unit) => (event.shiftKey ? unit : unit / 10));
    const by: Partial<Record<string, Point>> = { ArrowLeft: [-(across ?? 0), 0], ArrowRight: [across ?? 0, 0], ArrowUp: [0, -(down ?? 0)], ArrowDown: [0, down ?? 0] };
    const move = by[event.key];
    if (!move || event.altKey || event.ctrlKey || event.metaKey || this.host.movable?.() !== true) {
      return;
    }
    const node = target.closest("[data-node]")?.getAttribute("data-node") ?? null;
    const id = node ?? target.closest("[data-card]")?.getAttribute("data-card") ?? null;
    if (id === null) {
      return;
    }
    event.preventDefault();
    this.host.nudged?.({ id, node: node !== null }, move[0], move[1]);
  }

  private menuChoices(event: { target: EventTarget | null }): MenuChoice[] {
    const target = event.target instanceof Element ? event.target : null;
    if (!target || this.onControls(target)) {
      return [];
    }
    const node = this.nodeAt(target);
    return this.host.choices?.(node === null ? null : { id: node, node: true }) ?? [];
  }

  private openMenu(event: { clientX: number; clientY: number; target: EventTarget | null }): void {
    const choices = this.menuChoices(event);
    if (choices.length > 0) {
      this.hideTip();
      this.options.menu?.(choices, { x: event.clientX, y: event.clientY });
    }
  }

  private activate(event: MouseEvent | KeyboardEvent, keyboard: boolean): void {
    if (!keyboard && this.input.swallows()) {
      event.stopPropagation();
      return;
    }
    this.clearGroup();
    const target = event.target instanceof Element ? event.target : null;
    // A click from the keyboard has no pointer, and is no touch whatever pointer came before it.
    const kind = keyboard
      ? "keyboard"
      : (event as PointerEvent).pointerType || ((event as MouseEvent).detail === 0 ? "keyboard" : this.input.pointer);
    const touch = kind === "touch";
    const branch = target?.closest("[data-branch]")?.getAttribute("data-branch");
    if (branch && (!touch || this.armed === branch)) {
      this.closePop();
      this.host.branch?.(branch);
      return;
    }
    const family = this.nodeAt(target);
    if (family !== null) {
      if (touch) {
        this.arm(null);
        this.openPop(family, event as MouseEvent);
      } else {
        this.host.activateFamily(family);
      }
      return;
    }
    this.closePop();
    const id = this.personAt(target);
    if (id === null) {
      if (touch) {
        this.arm(null);
        this.highlight(null);
      }
      return;
    }
    if (touch && this.armed !== id) {
      this.arm(id);
      this.highlight(id);
      return;
    }
    this.arm(null);
    this.host.activateCard(id, kind === "keyboard");
  }

  private arm(id: string | null): void {
    if (this.armed !== null) {
      this.cardOf.get(this.armed)?.classList.remove("is-armed");
    }
    this.armed = id;
    if (id !== null) {
      this.cardOf.get(id)?.classList.add("is-armed");
    }
  }

  private bringIntoView(target: Element): void {
    const item = this.itemOf(target);
    const window = this.windowOf();
    const at = this.transform;
    if (!item || !window || !at) {
      return;
    }
    const pad = MARGIN / at.k;
    let dx = 0;
    let dy = 0;
    if (item.left - pad < window.left) {
      dx = window.left - (item.left - pad);
    } else if (item.right + pad > window.right) {
      dx = window.right - (item.right + pad);
    }
    if (item.top - pad < window.top) {
      dy = window.top - (item.top - pad);
    } else if (item.bottom + pad > window.bottom) {
      dy = window.bottom - (item.bottom + pad);
    }
    if (dx !== 0 || dy !== 0) {
      this.panBy(dx * at.k, dy * at.k);
    }
  }

  private describe(parent: HTMLElement, id: string): void {
    const family = this.scene?.family(id);
    if (!family) {
      return;
    }
    parent.createDiv({ cls: "gedcom-fg-tip-what", text: family.couple });
    const when = parent.createDiv({
      cls: "gedcom-fg-tip-when",
      text: family.date ? t("fileGraph.married", { date: family.date }) : t("fileGraph.noDate"),
    });
    if (family.place) {
      when.createSpan({ cls: "gedcom-fg-tip-where", text: ` · ${family.place}` });
    }
    parent.createDiv({ cls: "gedcom-fg-tip-where", text: plural("fileGraph.children", family.children) });
  }

  private showTip(id: string, point: { clientX: number; clientY: number }): void {
    this.tip.empty();
    this.describe(this.tip, id);
    this.tip.addClass("is-shown");
    placeInside(this.root, this.tip, point);
  }

  private hideTip(): void {
    this.tip.removeClass("is-shown");
  }

  private openPop(id: string, event: MouseEvent): void {
    this.hideTip();
    this.pop.empty();
    this.describe(this.pop, id);
    this.pop
      .createEl("button", { cls: "gedcom-fg-pop-open", text: t("fileGraph.openFamily"), attr: { type: "button" } })
      .addEventListener("click", () => {
        this.closePop();
        this.host.activateFamily(id);
      });
    this.pop.addClass("is-shown");
    placeInside(this.root, this.pop, event);
  }

  private closePop(): void {
    this.pop.removeClass("is-shown");
  }
}

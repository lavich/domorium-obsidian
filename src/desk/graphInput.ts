import type { Point } from "./fileGraph";
import { ZOOM } from "./graphCanvas";

const DRAG = 4;
const WHEEL_STEP = 1.12;
const TRACKPAD_DELTA = 40;
const GESTURE_GAP = 150;
const LONG_PRESS = 500;
const CLICK_WAIT = 400;

/** What a press grabbed: a person's card or a family's node. */
export interface Grab {
  id: string;
  node: boolean;
}

export interface GraphInputHost {
  readonly el: HTMLElement;
  transform(): { x: number; y: number; k: number } | null;
  apply(at: { x: number; y: number; k: number }): void;
  stopGlide(): void;
  zoomAt(factor: number, cx: number, cy: number): void;
  panBy(dx: number, dy: number): void;
  hideTip(): void;
  onControls(target: EventTarget | null): boolean;
  hovered(event: PointerEvent): void;
  left(): void;
  /** What a press moves instead of the graph, or null where it moves the graph. */
  grab(event: PointerEvent): Grab | null;
  /** The grab has moved by this much on the screen since it began. */
  dragged(grab: Grab, dx: number, dy: number): void;
  dropped(grab: Grab, dx: number, dy: number): void;
  cancelled(grab: Grab): void;
  /** What a press with Shift or Mod held selects instead of moving the graph: a card by a click, or cards by a marquee; null where nothing is selected this way. */
  modified(event: PointerEvent): "card" | "marquee" | "group" | null;
  /** Whether Mod is the Command key, as on macOS, where Control and a click is a secondary click. */
  readonly mac?: boolean;
  /** A modifier click on a card. */
  toggled(event: { target: EventTarget | null }): void;
  /** The marquee runs between two client points, and is drawn. */
  marquee(from: Point, to: Point): void;
  /** The marquee was let go: the cards it touches join the selection. */
  marqueed(from: Point, to: Point): void;
  marqueeCancelled(): void;
  /** Escape with nothing being dragged; whether it cleared a selection. */
  escaped(): boolean;
  /** Whether a secondary click, or a press held without moving, has a menu to open there. */
  hasMenu(event: { target: EventTarget | null }): boolean;
  /** A secondary click, or a press held without moving and then lifted, at this point. */
  menu(event: { clientX: number; clientY: number; target: EventTarget | null }): void;
}

export class GraphInput {
  pointer = "mouse";
  private swallow = false;
  private readonly down = new Map<number, { x: number; y: number }>();
  private drag: { id: number; x: number; y: number; vx: number; vy: number; moving: boolean } | null = null;
  private card: { id: number; grab: Grab; x: number; y: number; moving: boolean; dx: number; dy: number } | null = null;
  private modal: { id: number; kind: "card" | "marquee"; x: number; y: number; moving: boolean; target: EventTarget | null; grab: Grab | null } | null = null;
  private press: number | null = null;
  private pendingMenu: { clientX: number; clientY: number; target: EventTarget | null } | null = null;
  private abort: AbortController | null = null;
  private over = false;
  private space = false;
  private spaceUsed = false;
  private pinch: { distance: number; k: number; mid: Point; vx: number; vy: number } | null = null;
  private wheel: { at: number; pans: boolean } | null = null;

  constructor(private readonly host: GraphInputHost) {}

  swallows(): boolean {
    if (!this.swallow) {
      return false;
    }
    this.swallow = false;
    return true;
  }

  /** Whether Space was used to move the graph since it was last pressed. */
  spaceDragged(): boolean {
    return this.spaceUsed;
  }

  listen(): void {
    const el = this.host.el;
    const view = el.ownerDocument.defaultView;
    this.abort?.abort();
    const { signal } = (this.abort = new AbortController());
    el.addEventListener("pointerdown", (event) => this.pressed(event), { signal });
    el.addEventListener("pointermove", (event) => this.moved(event), { signal });
    el.addEventListener("pointerup", (event) => this.lift(event, false), { signal });
    el.addEventListener("pointercancel", (event) => this.lift(event, true), { signal });
    el.addEventListener("pointerenter", () => {
      this.over = true;
    }, { signal });
    el.addEventListener("pointerleave", (event) => {
      this.over = false;
      if (event.pointerType === "touch" || this.drag || this.card) {
        return;
      }
      this.host.left();
    }, { signal });
    el.addEventListener("contextmenu", (event) => this.contextMenu(event), { signal });
    view?.addEventListener("keydown", (event) => this.keyed(event, true), { signal, capture: true });
    view?.addEventListener("keyup", (event) => this.keyed(event, false), { signal, capture: true });
    el.addEventListener("wheel", (event) => this.wheeled(event), { passive: false, signal });
    for (const type of ["touchstart", "touchmove"] as const) {
      // Obsidian opens a side panel on a swipe it sees; the graph pans on its own.
      el.addEventListener(type, (event) => event.stopPropagation(), { passive: true, signal });
    }
  }

  /** Lets go of the window the keys were heard on, and of a press still waiting. */
  dispose(): void {
    this.abort?.abort();
    this.abort = null;
    this.clearPress();
  }

  /** The click a lifted finger sends lands under the finger, where the menu would be, so the menu waits for it. */
  private openAfterClick(menu: { clientX: number; clientY: number; target: EventTarget | null }): void {
    const view = this.host.el.ownerDocument.defaultView ?? window;
    let waiting: number | null = null;
    const open = (): void => {
      if (waiting !== null) {
        view.clearTimeout(waiting);
        waiting = null;
        this.host.menu(menu);
      }
    };
    waiting = view.setTimeout(open, CLICK_WAIT);
    this.host.el.addEventListener("click", () => view.setTimeout(open, 0), { once: true, capture: true, signal: this.abort?.signal });
  }

  private contextMenu(event: MouseEvent): void {
    if (this.host.onControls(event.target)) {
      return;
    }
    event.preventDefault();
    if (this.down.size > 0 && this.pointer !== "mouse") {
      this.pendingMenu ??= event;
      this.card = null;
      this.drag = null;
      return;
    }
    this.host.menu(event);
  }

  private local(event: { clientX: number; clientY: number }): Point {
    const box = this.host.el.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  }

  private keyed(event: KeyboardEvent, down: boolean): void {
    if (event.key === "Escape" && down && this.card?.moving) {
      event.preventDefault();
      event.stopPropagation();
      this.cancelCard();
      return;
    }
    if (event.key === "Escape" && down && this.modal?.kind === "marquee" && this.modal.moving) {
      event.preventDefault();
      event.stopPropagation();
      this.modal = null;
      this.swallow = true;
      this.host.marqueeCancelled();
      return;
    }
    if (event.key === "Escape" && down && this.escapes(event) && this.host.escaped()) {
      event.preventDefault();
      return;
    }
    if (event.key !== " ") {
      return;
    }
    if (down && !event.repeat) {
      this.spaceUsed = false;
    }
    if (!down) {
      this.space = false;
      this.host.el.removeClass("is-space");
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    if (!this.over || target?.closest("input, textarea, select, [contenteditable]")) {
      return;
    }
    this.space = true;
    this.host.el.addClass("is-space");
  }

  /** Whether this Escape is the graph's: the pointer is over it or the focus is in it, and no field, menu or dialog has a claim on the key. */
  private escapes(event: KeyboardEvent): boolean {
    const el = this.host.el;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("input, textarea, select, [contenteditable]")) {
      return false;
    }
    const doc = el.ownerDocument;
    if (doc.querySelector(".menu, .modal-container, .gedcom-fg-pop.is-shown")) {
      return false;
    }
    const focus = doc.activeElement;
    return this.over || (focus !== null && el.contains(focus));
  }

  private cancelCard(): void {
    const card = this.card;
    this.card = null;
    this.swallow = true;
    this.host.el.removeClass("is-moving");
    if (card) {
      this.host.cancelled(card.grab);
    }
  }

  private clearPress(): void {
    if (this.press !== null) {
      (this.host.el.ownerDocument.defaultView ?? window).clearTimeout(this.press);
      this.press = null;
    }
  }

  private lift(event: PointerEvent, cancelled: boolean): void {
    this.clearPress();
    this.down.delete(event.pointerId);
    const menu = this.pendingMenu;
    this.pendingMenu = null;
    if (menu) {
      this.swallow = true;
      if (!cancelled) {
        this.openAfterClick(menu);
      }
    }
    const modal = this.modal;
    if (modal && modal.id === event.pointerId) {
      this.modal = null;
      this.swallow = true;
      if (cancelled) {
        if (modal.kind === "marquee") {
          this.host.marqueeCancelled();
        }
      } else if (modal.kind === "marquee" && modal.moving) {
        this.host.marqueed([modal.x, modal.y], [event.clientX, event.clientY]);
      } else if (modal.kind === "card" && !modal.moving) {
        this.host.toggled({ target: modal.target });
      }
    }
    const card = this.card;
    if (card && card.id === event.pointerId) {
      this.card = null;
      this.host.el.removeClass("is-moving");
      if (card.moving) {
        this.swallow = true;
        if (cancelled) {
          this.host.cancelled(card.grab);
        } else {
          this.host.dropped(card.grab, card.dx, card.dy);
        }
      }
    }
    if (this.drag?.moving || this.pinch) {
      this.swallow = true;
    }
    if (this.drag?.id === event.pointerId || this.down.size === 0) {
      this.drag = null;
      this.host.el.removeClass("is-dragging");
    }
    if (this.down.size < 2) {
      this.pinch = null;
    }
  }

  private pressed(event: PointerEvent): void {
    if ((event.button !== 0 && event.button !== 1) || this.host.onControls(event.target)) {
      return;
    }
    if (event.button === 1) {
      event.preventDefault();
    }
    this.host.stopGlide();
    this.pointer = event.pointerType || "mouse";
    this.swallow = false;
    this.down.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const at = this.host.transform();
    if (!at) {
      return;
    }
    if (this.down.size === 2) {
      const [one, other] = [...this.down.values()];
      if (this.card?.moving) {
        this.cancelCard();
      }
      if (this.modal?.kind === "marquee") {
        this.host.marqueeCancelled();
      }
      this.modal = null;
      this.card = null;
      this.clearPress();
      if (one && other) {
        const mid = this.local({ clientX: (one.x + other.x) / 2, clientY: (one.y + other.y) / 2 });
        this.pinch = { distance: Math.hypot(one.x - other.x, one.y - other.y) || 1, k: at.k, mid, vx: at.x, vy: at.y };
        this.drag = null;
      }
      return;
    }
    if (this.down.size === 1) {
      const mod = this.host.mac === true ? event.metaKey : event.ctrlKey;
      const modified = event.button === 0 && event.pointerType !== "touch" && !this.space && (event.shiftKey || mod);
      const kind = modified ? this.host.modified(event) : null;
      if (kind) {
        const grab = kind === "group" ? this.host.grab(event) : null;
        this.modal = { id: event.pointerId, kind: kind === "marquee" ? "marquee" : "card", x: event.clientX, y: event.clientY, moving: false, target: event.target, grab };
        return;
      }
      const pans = event.button === 1 || this.space;
      const grab = pans ? null : this.host.grab(event);
      if (grab) {
        this.card = { id: event.pointerId, grab, x: event.clientX, y: event.clientY, moving: false, dx: 0, dy: 0 };
      } else {
        this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, vx: at.x, vy: at.y, moving: false };
      }
      if (event.button === 0 && event.pointerType !== "mouse") {
        const held = { clientX: event.clientX, clientY: event.clientY, target: event.target };
        this.press = (this.host.el.ownerDocument.defaultView ?? window).setTimeout(() => {
          this.press = null;
          const still = !(this.card?.moving || this.drag?.moving);
          if (still && this.down.size === 1 && this.host.hasMenu(held)) {
            this.card = null;
            this.drag = null;
            this.pendingMenu = held;
          }
        }, LONG_PRESS);
      }
    }
  }

  private moved(event: PointerEvent): void {
    if (event.buttons === 0 && this.down.has(event.pointerId)) {
      this.lift(event, false);
    }
    if (this.down.has(event.pointerId)) {
      this.down.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    if (this.down.size >= 2) {
      this.clearPress();
    }
    if (this.pinch && this.down.size >= 2) {
      this.pinchMoved();
      return;
    }
    const modal = this.modal;
    if (modal && modal.id === event.pointerId) {
      const far = Math.hypot(event.clientX - modal.x, event.clientY - modal.y) >= DRAG;
      if (far && modal.grab) {
        this.modal = null;
        this.card = { id: modal.id, grab: modal.grab, x: modal.x, y: modal.y, moving: false, dx: 0, dy: 0 };
      } else {
        if (!modal.moving && far) {
          modal.moving = true;
          this.host.hideTip();
          try {
            this.host.el.setPointerCapture(event.pointerId);
          } catch {
            // A synthetic pointer cannot be captured, and needs no capture to select.
          }
        }
        if (modal.moving && modal.kind === "marquee") {
          this.host.marquee([modal.x, modal.y], [event.clientX, event.clientY]);
        }
        return;
      }
    }
    const card = this.card;
    if (card && card.id === event.pointerId) {
      const dx = event.clientX - card.x;
      const dy = event.clientY - card.y;
      if (!card.moving && Math.hypot(dx, dy) >= DRAG) {
        card.moving = true;
        this.clearPress();
        this.host.el.addClass("is-moving");
        this.host.hideTip();
        try {
          (event.target instanceof Element ? event.target : this.host.el).setPointerCapture(event.pointerId);
        } catch {
          // A synthetic pointer cannot be captured, and needs no capture to drag.
        }
      }
      if (card.moving) {
        card.dx = dx;
        card.dy = dy;
        this.host.dragged(card.grab, dx, dy);
      }
      return;
    }
    const drag = this.drag;
    if (drag && drag.id === event.pointerId) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moving && Math.hypot(dx, dy) >= DRAG) {
        drag.moving = true;
        this.clearPress();
        if (this.space) {
          this.spaceUsed = true;
        }
        this.host.el.addClass("is-dragging");
        this.host.hideTip();
        try {
          this.host.el.setPointerCapture(event.pointerId);
        } catch {
          // A synthetic pointer cannot be captured, and needs no capture to drag.
        }
      }
      if (drag.moving) {
        const k = this.host.transform()?.k ?? 1;
        this.host.apply({ x: drag.vx + dx, y: drag.vy + dy, k });
      }
      return;
    }
    if (event.pointerType === "touch") {
      return;
    }
    this.pointer = event.pointerType || "mouse";
    this.host.hovered(event);
  }

  private pinchMoved(): void {
    const pinch = this.pinch;
    const [one, other] = [...this.down.values()];
    if (!pinch || !one || !other) {
      return;
    }
    const distance = Math.hypot(one.x - other.x, one.y - other.y) || 1;
    const k = Math.max(ZOOM.min, Math.min(ZOOM.max, (pinch.k * distance) / pinch.distance));
    const mid = this.local({ clientX: (one.x + other.x) / 2, clientY: (one.y + other.y) / 2 });
    const [cx, cy] = pinch.mid;
    this.host.apply({
      x: mid[0] - ((cx - pinch.vx) * k) / pinch.k,
      y: mid[1] - ((cy - pinch.vy) * k) / pinch.k,
      k,
    });
  }

  private wheeled(event: WheelEvent): void {
    event.preventDefault();
    this.host.stopGlide();
    const [x, y] = this.local(event);
    if (event.ctrlKey) {
      this.host.zoomAt(Math.exp(-event.deltaY / 100), x, y);
      return;
    }
    const fresh = this.wheel === null || event.timeStamp - this.wheel.at > GESTURE_GAP;
    const pans = fresh
      ? event.deltaX !== 0 || (event.deltaMode === 0 && Math.abs(event.deltaY) < TRACKPAD_DELTA)
      : (this.wheel?.pans ?? false);
    this.wheel = { at: event.timeStamp, pans };
    if (pans) {
      this.host.panBy(-event.deltaX, -event.deltaY);
      return;
    }
    this.host.zoomAt(event.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP, x, y);
  }
}

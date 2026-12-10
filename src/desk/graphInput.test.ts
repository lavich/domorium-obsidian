// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { installObsidianDom } from "../testing/obsidianDom";
import { GraphInput, type Grab, type GraphInputHost } from "./graphInput";

let el: HTMLElement;
let card: HTMLElement;
let view: { x: number; y: number; k: number };
let grabbing: Grab | null;
let fn: Record<"apply" | "dragged" | "dropped" | "cancelled" | "menu" | "hasMenu" | "grab" | "modified" | "toggled" | "marquee" | "marqueed" | "marqueeCancelled" | "escaped", ReturnType<typeof vi.fn>>;
let input: GraphInput;
let mac = false;

const pointer = (type: string, target: Element, init: PointerEventInit = {}): void => {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: "mouse", buttons: type === "pointerup" ? 0 : 1, ...init }));
};
const keys = (type: "keydown" | "keyup", key: string, target: Element = document.body): KeyboardEvent => {
  const event = new KeyboardEvent(type, { bubbles: true, cancelable: true, key });
  target.dispatchEvent(event);
  return event;
};

beforeAll(installObsidianDom);
beforeEach(() => {
  vi.useFakeTimers();
  el = document.createElement("div");
  card = document.createElement("div");
  el.append(card);
  document.body.replaceChildren(el);
  view = { x: 0, y: 0, k: 1 };
  grabbing = null;
  fn = {
    apply: vi.fn((at: typeof view) => {
      view = at;
    }),
    dragged: vi.fn(),
    dropped: vi.fn(),
    cancelled: vi.fn(),
    menu: vi.fn(),
    hasMenu: vi.fn(() => true),
    modified: vi.fn(() => null),
    toggled: vi.fn(),
    marquee: vi.fn(),
    marqueed: vi.fn(),
    marqueeCancelled: vi.fn(),
    escaped: vi.fn(() => false),
    grab: vi.fn((event: PointerEvent) => (event.target === card ? grabbing : null)),
  };
  const host: GraphInputHost = {
    el,
    mac,
    transform: () => view,
    stopGlide: vi.fn(),
    zoomAt: vi.fn(),
    panBy: vi.fn(),
    hideTip: vi.fn(),
    onControls: (target: EventTarget | null) => target instanceof Element && target.closest(".dock") !== null,
    hovered: vi.fn(),
    left: vi.fn(),
    ...fn,
  } as unknown as GraphInputHost;
  input = new GraphInput(host);
  input.listen();
});

afterEach(() => {
  input.dispose();
  vi.useRealTimers();
});

describe("a press on something that can be grabbed", () => {
  beforeEach(() => {
    grabbing = { id: "@I1@", node: false };
  });

  it("moves it and not the graph, and drops it where the pointer is let go", () => {
    pointer("pointerdown", card, { clientX: 10, clientY: 10 });
    pointer("pointermove", card, { clientX: 40, clientY: 30 });
    pointer("pointermove", card, { clientX: 70, clientY: 50 });
    pointer("pointerup", card, { clientX: 70, clientY: 50 });

    expect(fn.dragged).toHaveBeenLastCalledWith(grabbing, 60, 40);
    expect(fn.dropped).toHaveBeenCalledWith(grabbing, 60, 40);
    expect(fn.apply).not.toHaveBeenCalled();
    expect(input.swallows()).toBe(true);
  });

  it("is a click, not a move, below the drag threshold", () => {
    pointer("pointerdown", card, { clientX: 10, clientY: 10 });
    pointer("pointermove", card, { clientX: 12, clientY: 11 });
    pointer("pointerup", card, { clientX: 12, clientY: 11 });

    expect(fn.dragged).not.toHaveBeenCalled();
    expect(fn.dropped).not.toHaveBeenCalled();
    expect(input.swallows()).toBe(false);
  });

  it("is put back by Escape, and nothing is dropped when the pointer is let go", () => {
    pointer("pointerdown", card, { clientX: 10, clientY: 10 });
    pointer("pointermove", card, { clientX: 60, clientY: 10 });
    keys("keydown", "Escape");
    pointer("pointermove", card, { clientX: 90, clientY: 10 });
    pointer("pointerup", card, { clientX: 90, clientY: 10 });

    expect(fn.cancelled).toHaveBeenCalledWith(grabbing);
    expect(fn.dropped).not.toHaveBeenCalled();
    expect(fn.dragged).toHaveBeenCalledTimes(1);
  });

  it("is put back where the pointer is cancelled", () => {
    pointer("pointerdown", card, { clientX: 10, clientY: 10 });
    pointer("pointermove", card, { clientX: 60, clientY: 10 });
    pointer("pointercancel", card);

    expect(fn.cancelled).toHaveBeenCalledWith(grabbing);
    expect(fn.dropped).not.toHaveBeenCalled();
  });

  it("is put back by a second touch, which turns into the pinch", () => {
    pointer("pointerdown", card, { clientX: 10, clientY: 10, pointerType: "touch" });
    pointer("pointermove", card, { clientX: 60, clientY: 10, pointerType: "touch" });
    pointer("pointerdown", el, { clientX: 200, clientY: 100, pointerType: "touch", pointerId: 2 });
    pointer("pointermove", el, { clientX: 300, clientY: 100, pointerType: "touch", pointerId: 2 });

    expect(fn.cancelled).toHaveBeenCalledWith(grabbing);
    expect(fn.apply).toHaveBeenCalled();
    expect(fn.dropped).not.toHaveBeenCalled();
  });

  it("is not grabbed with the middle button, which pans wherever it presses", () => {
    const down = new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", button: 1, buttons: 4, clientX: 10, clientY: 10 });
    card.dispatchEvent(down);
    pointer("pointermove", card, { clientX: 40, clientY: 25, buttons: 4 });

    expect(down.defaultPrevented).toBe(true);
    expect(fn.grab).not.toHaveBeenCalled();
    expect(fn.apply).toHaveBeenLastCalledWith({ x: 30, y: 15, k: 1 });
  });

  it("is not grabbed while Space is held over the graph, which pans from it", () => {
    el.dispatchEvent(new PointerEvent("pointerenter"));
    keys("keydown", " ");
    pointer("pointerdown", card, { clientX: 10, clientY: 10 });
    pointer("pointermove", card, { clientX: 50, clientY: 10 });
    pointer("pointerup", card, { clientX: 50, clientY: 10 });

    expect(fn.grab).not.toHaveBeenCalled();
    expect(fn.apply).toHaveBeenLastCalledWith({ x: 40, y: 0, k: 1 });
    expect(input.spaceDragged()).toBe(true);
    keys("keyup", " ");
  });
});

describe("Space", () => {
  it("is not taken while the pointer is away from the graph, or in a field", () => {
    keys("keydown", " ");
    const field = document.createElement("input");
    el.append(field);
    el.dispatchEvent(new PointerEvent("pointerenter"));
    keys("keydown", " ", field);

    expect(el.classList.contains("is-space")).toBe(false);
  });

  it("marks the graph while held and forgets a drag the last time it was held", () => {
    el.dispatchEvent(new PointerEvent("pointerenter"));
    keys("keydown", " ");
    expect(el.classList.contains("is-space")).toBe(true);
    pointer("pointerdown", el, { clientX: 0, clientY: 0 });
    pointer("pointermove", el, { clientX: 30, clientY: 0 });
    pointer("pointerup", el, { clientX: 30, clientY: 0 });
    keys("keyup", " ");
    expect(el.classList.contains("is-space")).toBe(false);
    expect(input.spaceDragged()).toBe(true);

    keys("keydown", " ");
    expect(input.spaceDragged()).toBe(false);
    keys("keyup", " ");
  });
});

describe("Space and Escape and letting go", () => {
  it("forgets a drag the last time Space was held even where the pointer has left the graph", () => {
    el.dispatchEvent(new PointerEvent("pointerenter"));
    keys("keydown", " ");
    pointer("pointerdown", el, { clientX: 0, clientY: 0 });
    pointer("pointermove", el, { clientX: 30, clientY: 0 });
    pointer("pointerup", el, { clientX: 30, clientY: 0 });
    keys("keyup", " ");
    expect(input.spaceDragged()).toBe(true);
    el.dispatchEvent(new PointerEvent("pointerleave"));

    keys("keydown", " ");
    expect(input.spaceDragged()).toBe(false);
    keys("keyup", " ");
  });

  it("is kept from Obsidian when it puts a card back", () => {
    grabbing = { id: "@I1@", node: false };
    pointer("pointerdown", card, { clientX: 10, clientY: 10 });
    pointer("pointermove", card, { clientX: 60, clientY: 10 });
    const outer = vi.fn();
    document.addEventListener("keydown", outer);
    const event = keys("keydown", "Escape");
    document.removeEventListener("keydown", outer);

    expect(event.defaultPrevented).toBe(true);
    expect(outer).not.toHaveBeenCalled();
  });

  it("stops hearing the window once disposed", () => {
    input.dispose();
    el.dispatchEvent(new PointerEvent("pointerenter"));
    keys("keydown", " ");
    pointer("pointerdown", el, { clientX: 0, clientY: 0 });
    pointer("pointermove", el, { clientX: 30, clientY: 0 });

    expect(el.classList.contains("is-space")).toBe(false);
    expect(fn.apply).not.toHaveBeenCalled();
  });
});

describe("selecting several cards", () => {
  const press = (target: Element, init: PointerEventInit = {}): void => pointer("pointerdown", target, { clientX: 10, clientY: 10, shiftKey: true, ...init });

  it("toggles a card on a modifier click, and moves nothing and pans nothing", () => {
    fn.modified.mockReturnValue("card");
    press(card);
    pointer("pointerup", card, { clientX: 10, clientY: 10 });

    expect(fn.toggled).toHaveBeenCalledWith({ target: card });
    expect(fn.grab).not.toHaveBeenCalled();
    expect(fn.apply).not.toHaveBeenCalled();
    expect(input.swallows()).toBe(true);
  });

  it("toggles on Control, as Mod is there, and not on Command", () => {
    fn.modified.mockReturnValue("card");
    press(card, { shiftKey: false, metaKey: true });
    pointer("pointerup", card, { clientX: 10, clientY: 10 });
    expect(fn.toggled).not.toHaveBeenCalled();
    press(card, { shiftKey: false, ctrlKey: true });
    pointer("pointerup", card, { clientX: 10, clientY: 10 });

    expect(fn.toggled).toHaveBeenCalledTimes(1);
  });

  it("toggles on Command on a Mac, where Control and a click is a secondary click", () => {
    input.dispose();
    mac = true;
    input = new GraphInput({ el, mac, transform: () => view, stopGlide: vi.fn(), zoomAt: vi.fn(), panBy: vi.fn(), hideTip: vi.fn(), onControls: () => false, hovered: vi.fn(), left: vi.fn(), ...fn } as unknown as GraphInputHost);
    input.listen();
    fn.modified.mockReturnValue("card");
    press(card, { shiftKey: false, ctrlKey: true });
    pointer("pointerup", card, { clientX: 10, clientY: 10 });
    expect(fn.toggled).not.toHaveBeenCalled();
    press(card, { shiftKey: false, metaKey: true });
    pointer("pointerup", card, { clientX: 10, clientY: 10 });

    expect(fn.toggled).toHaveBeenCalledTimes(1);
    mac = false;
  });

  it("drags the group from a selected card on a modifier press, and toggles it where it is not moved", () => {
    grabbing = { id: "@I1@", node: false };
    fn.modified.mockReturnValue("group");
    press(card);
    pointer("pointermove", card, { clientX: 60, clientY: 10 });
    pointer("pointerup", card, { clientX: 60, clientY: 10 });
    expect(fn.dropped).toHaveBeenCalledWith(grabbing, 50, 0);
    expect(fn.toggled).not.toHaveBeenCalled();

    press(card);
    pointer("pointerup", card, { clientX: 10, clientY: 10 });
    expect(fn.toggled).toHaveBeenCalledOnce();
  });

  it("is let go where the pointer is let go outside the graph, which captures it for a marquee", () => {
    const capture = vi.fn();
    el.setPointerCapture = capture;
    fn.modified.mockReturnValue("marquee");
    press(el);
    pointer("pointermove", el, { clientX: 60, clientY: 50 });

    expect(capture).toHaveBeenCalledWith(1);
  });

  it("leaves Escape to a field, to a menu and to the graph only where it is the graph's", () => {
    fn.escaped.mockReturnValue(true);
    const field = document.createElement("input");
    el.append(field);
    el.dispatchEvent(new PointerEvent("pointerenter"));
    keys("keydown", "Escape", field);
    expect(fn.escaped).not.toHaveBeenCalled();

    const menu = document.createElement("div");
    menu.className = "menu";
    document.body.append(menu);
    keys("keydown", "Escape");
    expect(fn.escaped).not.toHaveBeenCalled();
    menu.remove();

    const event = keys("keydown", "Escape");
    expect(fn.escaped).toHaveBeenCalledOnce();
    expect(event.defaultPrevented).toBe(true);
  });

  it("clears on Escape with the focus in the graph, though the pointer is elsewhere", () => {
    fn.escaped.mockReturnValue(true);
    const inside = document.createElement("button");
    el.append(inside);
    inside.focus();
    keys("keydown", "Escape", inside);

    expect(fn.escaped).toHaveBeenCalledOnce();
  });

  it("does not toggle a card that a modifier drag moved over", () => {
    fn.modified.mockReturnValue("card");
    press(card);
    pointer("pointermove", card, { clientX: 80, clientY: 10 });
    pointer("pointerup", card, { clientX: 80, clientY: 10 });

    expect(fn.toggled).not.toHaveBeenCalled();
    expect(fn.apply).not.toHaveBeenCalled();
  });

  it("draws a marquee on a Shift drag from the background and hands it over on release", () => {
    fn.modified.mockReturnValue("marquee");
    press(el);
    pointer("pointermove", el, { clientX: 60, clientY: 50 });
    expect(fn.marquee).toHaveBeenLastCalledWith([10, 10], [60, 50]);
    pointer("pointerup", el, { clientX: 70, clientY: 60 });

    expect(fn.marqueed).toHaveBeenCalledWith([10, 10], [70, 60]);
    expect(fn.apply).not.toHaveBeenCalled();
    expect(input.swallows()).toBe(true);
  });

  it("leaves the selection as it was where Escape comes in the middle of a marquee", () => {
    fn.modified.mockReturnValue("marquee");
    press(el);
    pointer("pointermove", el, { clientX: 60, clientY: 50 });
    keys("keydown", "Escape");
    pointer("pointerup", el, { clientX: 70, clientY: 60 });

    expect(fn.marqueeCancelled).toHaveBeenCalledOnce();
    expect(fn.marqueed).not.toHaveBeenCalled();
  });

  it("selects nothing on a touch, even with a modifier", () => {
    fn.modified.mockReturnValue("card");
    press(card, { pointerType: "touch" });
    pointer("pointerup", card, { clientX: 10, clientY: 10, pointerType: "touch" });

    expect(fn.modified).not.toHaveBeenCalled();
    expect(fn.toggled).not.toHaveBeenCalled();
  });

  it("pans on a modifier press where nothing is selected this way", () => {
    press(el);
    pointer("pointermove", el, { clientX: 50, clientY: 10 });

    expect(fn.apply).toHaveBeenLastCalledWith({ x: 40, y: 0, k: 1 });
  });

  it("clears the selection on Escape over the graph, when nothing is being moved", () => {
    el.dispatchEvent(new PointerEvent("pointerenter"));
    fn.escaped.mockReturnValue(true);
    keys("keydown", "Escape");

    expect(fn.escaped).toHaveBeenCalledOnce();
  });
});

describe("a press on the background", () => {
  it("still pans the graph", () => {
    pointer("pointerdown", el, { clientX: 10, clientY: 10 });
    pointer("pointermove", el, { clientX: 40, clientY: 20 });

    expect(fn.apply).toHaveBeenLastCalledWith({ x: 30, y: 10, k: 1 });
  });
});

describe("the menu", () => {
  it("opens on a secondary click, with no browser menu", () => {
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 6 });
    card.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(fn.menu).toHaveBeenCalledWith(event);
  });

  it("opens on a touch held without moving only when the finger is lifted, and the lift is no click", () => {
    pointer("pointerdown", card, { clientX: 10, clientY: 10, pointerType: "touch" });
    vi.advanceTimersByTime(600);
    expect(fn.menu).not.toHaveBeenCalled();
    pointer("pointerup", card, { clientX: 10, clientY: 10, pointerType: "touch" });
    expect(fn.menu).not.toHaveBeenCalled();
    card.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    vi.advanceTimersByTime(1);

    expect(fn.menu).toHaveBeenCalledOnce();
    expect(fn.menu).toHaveBeenCalledWith(expect.objectContaining({ clientX: 10, clientY: 10, target: card }));
    expect(input.swallows()).toBe(true);
  });

  it("opens the menu after a wait where no click follows the lift", () => {
    pointer("pointerdown", card, { clientX: 10, clientY: 10, pointerType: "touch" });
    vi.advanceTimersByTime(600);
    pointer("pointerup", card, { clientX: 10, clientY: 10, pointerType: "touch" });
    vi.advanceTimersByTime(300);
    expect(fn.menu).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);

    expect(fn.menu).toHaveBeenCalledOnce();
  });

  it("opens once where the browser's own context menu follows a long press, and not before the lift", () => {
    pointer("pointerdown", card, { clientX: 10, clientY: 10, pointerType: "touch" });
    vi.advanceTimersByTime(600);
    const native = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 10, clientY: 10 });
    card.dispatchEvent(native);
    expect(native.defaultPrevented).toBe(true);
    expect(fn.menu).not.toHaveBeenCalled();
    pointer("pointerup", card, { clientX: 10, clientY: 10, pointerType: "touch" });
    vi.advanceTimersByTime(500);

    expect(fn.menu).toHaveBeenCalledOnce();
  });

  it("opens on a browser menu for a touch that has not yet waited out the press, at the lift", () => {
    pointer("pointerdown", card, { clientX: 10, clientY: 10, pointerType: "touch" });
    card.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    expect(fn.menu).not.toHaveBeenCalled();
    pointer("pointerup", card, { clientX: 10, clientY: 10, pointerType: "touch" });
    vi.advanceTimersByTime(500);

    expect(fn.menu).toHaveBeenCalledOnce();
  });

  it("leaves the press alone where there is no menu, so a pan held for a while goes on", () => {
    fn.hasMenu.mockReturnValue(false);
    pointer("pointerdown", el, { clientX: 10, clientY: 10, pointerType: "touch" });
    vi.advanceTimersByTime(600);
    pointer("pointermove", el, { clientX: 40, clientY: 10, pointerType: "touch" });
    pointer("pointerup", el, { clientX: 40, clientY: 10, pointerType: "touch" });

    expect(fn.apply).toHaveBeenLastCalledWith({ x: 30, y: 0, k: 1 });
    expect(fn.menu).not.toHaveBeenCalled();
  });

  it("leaves a card drag alone where there is no menu", () => {
    fn.hasMenu.mockReturnValue(false);
    grabbing = { id: "@I1@", node: false };
    pointer("pointerdown", card, { clientX: 10, clientY: 10, pointerType: "touch" });
    vi.advanceTimersByTime(600);
    pointer("pointermove", card, { clientX: 60, clientY: 10, pointerType: "touch" });
    pointer("pointerup", card, { clientX: 60, clientY: 10, pointerType: "touch" });

    expect(fn.dropped).toHaveBeenCalledWith(grabbing, 50, 0);
  });

  it("leaves the menu of a control alone", () => {
    const dock = document.createElement("div");
    dock.className = "dock";
    const field = document.createElement("input");
    dock.append(field);
    el.append(dock);
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    field.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(fn.menu).not.toHaveBeenCalled();
  });

  it("does not open on a touch that moves, or that is let go in time", () => {
    pointer("pointerdown", card, { clientX: 10, clientY: 10, pointerType: "touch" });
    pointer("pointermove", card, { clientX: 60, clientY: 10, pointerType: "touch" });
    vi.advanceTimersByTime(600);
    pointer("pointerup", card, { clientX: 60, clientY: 10, pointerType: "touch" });
    pointer("pointerdown", card, { clientX: 10, clientY: 10, pointerType: "touch" });
    pointer("pointerup", card, { clientX: 10, clientY: 10, pointerType: "touch" });
    vi.advanceTimersByTime(600);

    expect(fn.menu).not.toHaveBeenCalled();
  });
});

it("keeps a touch on the graph from reaching the workspace that opens the side panels", () => {
  const outer = document.createElement("div");
  outer.appendChild(el);
  const seen = vi.fn();
  outer.addEventListener("touchstart", seen);
  outer.addEventListener("touchmove", seen);

  el.dispatchEvent(new Event("touchstart", { bubbles: true }));
  el.dispatchEvent(new Event("touchmove", { bubbles: true }));

  expect(seen).not.toHaveBeenCalled();
});

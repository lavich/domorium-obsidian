// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { GedcomLanguageService } from "@domorium/language-service";

import { resetLanguage, setLanguage } from "../i18n";
import { CURIE, curieIndex, indexOf } from "../testing/curie";
import { installObsidianDom } from "../testing/obsidianDom";
import { TextTab } from "../testing/textTab";
import { arrangementEdit, readArrangement, resetEdit } from "./arrangement";
import { HOVER_DELAY } from "./dom";
import type { BranchScope } from "./branchScope";
import { generated } from "../../tests/generated";
import { CARD, fileGraphOf, type Direction } from "./fileGraph";
import { MOVE } from "./graphMotion";
import { fileTimelineOf, type FileTimeline } from "./fileTimeline";
import { GraphCanvas, type CanvasScene } from "./graphCanvas";
import {
  FileGraphBoard,
  fitText,
  readGraphState,
  ZOOM,
  type FileGraphHost,
  type GraphSettings,
  type GraphView,
} from "./fileGraphView";

const WIDE = { width: 1400, height: 900 };
const NARROW = { width: 390, height: 600 };
const WHOLE: BranchScope = {};

let container: HTMLElement;
let host: {
  select: ReturnType<typeof vi.fn<(xref: string) => void>>;
  stateChanged: ReturnType<typeof vi.fn<FileGraphHost["stateChanged"]>>;
  setIcon: ReturnType<typeof vi.fn<(element: HTMLElement, icon: string) => void>>;
  menu: ReturnType<typeof vi.fn<NonNullable<FileGraphHost["menu"]>>>;
  directionChosen: ReturnType<typeof vi.fn<NonNullable<FileGraphHost["directionChosen"]>>>;
  arrange: ReturnType<typeof vi.fn<FileGraphHost["arrange"]>>;
  resetArrangement: ReturnType<typeof vi.fn<FileGraphHost["resetArrangement"]>>;
};

beforeAll(installObsidianDom);
afterEach(resetLanguage);
beforeEach(() => {
  container = document.createElement("div");
  document.body.replaceChildren(container);
  host = {
    select: vi.fn(),
    stateChanged: vi.fn(),
    setIcon: vi.fn((element: HTMLElement, icon: string) => {
      element.setAttribute("data-icon", icon);
    }),
    menu: vi.fn(),
    directionChosen: vi.fn(),
    arrange: vi.fn(() => true),
    resetArrangement: vi.fn(() => true),
  };
});

const curie = (): FileTimeline => fileTimelineOf(curieIndex());

function board(
  model: FileTimeline = curie(),
  settings: Partial<GraphSettings> = {},
  size: { width: number; height: number } | null = WIDE,
): FileGraphBoard {
  const drawn = new FileGraphBoard(container, host satisfies FileGraphHost);
  drawn.show(model, { scope: WHOLE, direction: "TB", ...settings });
  if (size) {
    drawn.resized(size);
  }
  return drawn;
}

const all = (selector: string) => [...container.querySelectorAll(selector)].filter((one) => !one.closest("[inert]"));
const drawnPeople = (): string[] => all(".gedcom-fg-person").map((card) => card.getAttribute("data-p") ?? "");
const person = (xref: string) => container.querySelector<SVGElement>(`.gedcom-fg-person[data-p="${xref}"]`);
const card = (xref: string) => container.querySelector<SVGElement>(`[data-card="${xref}"]`);
const pill = (xref: string) => container.querySelector<SVGElement>(`[data-branch="${xref}"]`);
const node = (family: string) => container.querySelector<SVGElement>(`[data-node="${family}"]`);
const scopeText = () => container.querySelector(".gedcom-fg-scope")?.textContent ?? "";

function centreOf(model: FileTimeline, xref: string, scope: BranchScope = WHOLE, direction: Direction = "TB"): [number, number] {
  const placed = fileGraphOf(model, scope, direction).card.get(xref);
  return [(placed?.x ?? NaN) + CARD.width / 2, (placed?.y ?? NaN) + (placed?.height ?? NaN) / 2];
}

function expectCentredOn(view: GraphView | null, at: [number, number], k?: number): void {
  expect(view?.x).toBeCloseTo(at[0], 3);
  expect(view?.y).toBeCloseTo(at[1], 3);
  if (k !== undefined) {
    expect(view?.k).toBeCloseTo(k, 6);
  }
}

function pointer(type: string, target: Element | null | undefined, init: PointerEventInit = {}): void {
  target?.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: "mouse", ...init }));
}

function click(target: Element | null | undefined, detail = 1): void {
  target?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail }));
}

function tap(target: Element | null | undefined): void {
  pointer("pointerdown", target, { pointerType: "touch" });
  pointer("pointerup", target, { pointerType: "touch" });
  target?.dispatchEvent(Object.assign(new MouseEvent("click", { bubbles: true, detail: 1 }), { pointerType: "touch" }));
}

function key(target: Element | null | undefined, which: string): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: which });
  target?.dispatchEvent(event);
  return event;
}

function keyUp(target: Element | null | undefined, which: string): void {
  target?.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, cancelable: true, key: which }));
}

const frame = () => new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));

describe("drawing the graph of a file", () => {
  it("draws a card for each person in view, with the name and the years", () => {
    board();

    expect(drawnPeople()).toHaveLength(17);
    expect([...(card("@I1@")?.querySelectorAll(".gedcom-fg-card-name") ?? [])].map((line) => line.textContent)).toEqual([
      "Marie",
      "Skłodowska-Curie",
    ]);
    expect(card("@I1@")?.querySelector(".gedcom-fg-card-years")?.textContent).toBe("1867–1934");
    expect(card("@I15@")?.querySelector(".gedcom-fg-card-name")?.textContent).toBe("Henry Richardson");
    expect(card("@I15@")?.getAttribute("aria-label")).toBe("Henry Richardson Labouisse, 1904–1987");
    expect(container.querySelector("title")).toBeNull();
    expect(container.querySelector(".gedcom-fg-title, .gedcom-fg-summary, .gedcom-fg-head")).toBeNull();
  });

  it("draws no picture on a card, whatever media the person has", () => {
    board();

    expect(container.querySelector(".gedcom-fg-avatar, .gedcom-fg-avatar-holder, .gedcom-fg-card img")).toBeNull();
    expect(Number(card("@I1@")?.querySelector(".gedcom-fg-card-bg")?.getAttribute("height"))).toBe(CARD.height);
  });

  it("floats −, + and Fit over the canvas, right after the search, without starting a drag or a touch", () => {
    const drawn = board();
    const controls = container.querySelector(".gedcom-fg-dock > .gedcom-fg-controls");
    const k = drawn.view()?.k ?? 1;

    expect(container.querySelector(".gedcom-fg-canvas")?.firstElementChild).toBe(container.querySelector(".gedcom-fg-dock"));
    expect(container.querySelector(".gedcom-fg-dock")?.firstElementChild).toBe(container.querySelector(".gedcom-fg-find"));
    expect(container.querySelector(".gedcom-fg-find")?.nextElementSibling).toBe(controls);
    expect([...(controls?.querySelectorAll("button") ?? [])].map((one) => one.getAttribute("aria-label"))).toEqual([
      "Zoom out",
      "Zoom in",
      "Fit",
      "Direction: Top to bottom",
    ]);
    const zoomIn = controls?.querySelector<HTMLElement>(".gedcom-fg-zoom-in");
    pointer("pointerdown", zoomIn, { clientX: 10, clientY: 10 });
    pointer("pointermove", zoomIn, { buttons: 1, clientX: 60, clientY: 60 });
    pointer("pointerup", zoomIn);
    zoomIn?.click();
    expect(drawn.view()?.k).toBeCloseTo(k * 1.2, 6);
    expect(host.select).not.toHaveBeenCalled();
  });

  it("tints a card by its person's surname with no stripe, its lines centred", () => {
    board();

    expect(container.querySelector(".gedcom-fg-card-side")).toBeNull();
    const lines = [...(card("@I1@")?.querySelectorAll("text") ?? [])];
    expect(lines.map((line) => [line.getAttribute("x"), line.getAttribute("text-anchor")])).toEqual(
      lines.map(() => [String(CARD.width / 2), "middle"]),
    );
  });

  it("gives the cards of one surname the same tint, and of unlike surnames different ones", () => {
    board(fileTimelineOf(indexOf([
      "0 HEAD", "1 GEDC", "2 VERS 7.0",
      "0 @A@ INDI", "1 NAME Ivan /Лобанов/", "0 @B@ INDI", "1 NAME Anna /Лобанова/", "0 @C@ INDI", "1 NAME Olga /Сидорова/",
      "0 @D@ INDI", "1 NAME John", "0 TRLR", "",
    ].join("\n"))));

    const fill = (xref: string) => person(xref)?.getAttribute("style")?.match(/--gedcom-surname-fill-light:\s*hsl\(([\d.]+)/u)?.[1];
    expect(Math.abs(Number(fill("@A@")) - Number(fill("@B@")))).toBeLessThan(3);
    expect(Math.abs(Number(fill("@A@")) - Number(fill("@C@")))).toBeGreaterThan(50);
    expect(person("@D@")?.getAttribute("style")).toContain("hsl(0 0%");
    expect(person("@A@")?.getAttribute("class")).not.toMatch(/is-[fmu]\b/u);
  });

  it("writes a name with no surname on one line", () => {
    board(fileTimelineOf(indexOf(["0 HEAD", "1 GEDC", "2 VERS 7.0", "0 @I1@ INDI", "1 NAME John", "0 TRLR", ""].join("\n"))));

    expect([...(card("@I1@")?.querySelectorAll(".gedcom-fg-card-name") ?? [])].map((line) => line.textContent)).toEqual([
      "John",
    ]);
  });

  it("builds the drawing as elements, with no markup handed in", () => {
    board();

    expect(container.querySelector("svg")?.namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(container.querySelector(".gedcom-fg-card-bg")?.namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(all(".gedcom-fg-line")).toHaveLength(11);
    expect(node("@F3@")?.textContent).toBe("’95");
    expect(node("@F2@")?.getAttribute("class")).toContain("is-undated");
    expect(node("@F2@")?.textContent).toBe("");
  });

  it("draws only the cards meeting the window and one window around it", () => {
    const drawn = board();
    const window = { left: 0, top: 0, right: 300, bottom: 60 };
    drawn.draw(window);
    const layout = fileGraphOf(curie(), WHOLE);
    const expected = layout.cards
      .filter((one) => one.x <= 600 && one.x + CARD.width >= -300 && one.y <= 120 && one.y + CARD.height >= -60)
      .map((one) => one.id);

    expect(drawnPeople()).toEqual(expected);
    expect(expected.length).toBeLessThan(17);
  });

  it("keeps the element of a card still in range as the window moves", () => {
    const drawn = board();
    drawn.draw({ left: 0, top: 0, right: 400, bottom: 200 });
    const kept = person("@I9@");
    drawn.draw({ left: 100, top: 0, right: 500, bottom: 200 });

    expect(person("@I9@")).toBe(kept);
  });

  it("puts a card drawn later at its place in row order", () => {
    const drawn = board();
    const layout = fileGraphOf(curie(), WHOLE);
    drawn.draw({ left: 1600, top: 0, right: 1700, bottom: 10 });
    drawn.draw({ left: 0, top: 0, right: 2000, bottom: 500 });

    expect(drawnPeople()).toEqual(layout.cards.map((one) => one.id));
  });

  it("draws no text far out", () => {
    board(curie(), { view: { x: 900, y: 200, k: 0.2 } });

    expect(drawnPeople()).toHaveLength(17);
    expect(all(".gedcom-fg-items text")).toHaveLength(0);
    expect(all("[data-branch]")).toHaveLength(0);
  });

  it("shows no scope line for the whole file", () => {
    board();

    expect(container.querySelector('[class*="legend"]')).toBeNull();
    expect(scopeText()).toBe("");
    expect(container.querySelector<HTMLElement>(".gedcom-fg-scope")?.style.display).toBe("none");
    expect(container.querySelector(".gedcom-fg-tools")).toBeNull();
  });

  it("lights every card of Marie's branch, and no line or family node, replacing nothing", () => {
    const drawn = board();
    const before = all(".gedcom-fg-view *");
    drawn.highlight("@I1@");

    const lit = all(".gedcom-fg-person.is-on").map((one) => one.getAttribute("data-p"));
    expect(lit.sort()).toEqual(
      ["@I1@", "@I12@", "@I13@", "@I14@", "@I15@", "@I16@", "@I17@", "@I2@", "@I3@", "@I4@"].sort(),
    );
    expect(person("@I1@")?.classList.contains("is-hl")).toBe(true);
    expect(all(".gedcom-fg-line.is-on, .gedcom-fg-family.is-on")).toHaveLength(0);
    expect(container.querySelector(".gedcom-fg-svg")?.classList.contains("has-hl")).toBe(true);
    expect(all(".gedcom-fg-view *")).toEqual(before);
  });

  it("lights Hélène's ancestors and fades Ève", () => {
    const drawn = board();
    drawn.highlight("@I16@");

    const lit = all(".gedcom-fg-person.is-on").map((one) => one.getAttribute("data-p"));
    expect(lit.sort()).toEqual(["@I1@", "@I10@", "@I12@", "@I14@", "@I16@", "@I2@", "@I3@", "@I4@", "@I9@"].sort());
    expect(person("@I13@")?.classList.contains("is-on")).toBe(false);
  });

  it("lights a person once the pointer has rested, only the last of a sweep, and puts the light out after the same rest", () => {
    vi.useFakeTimers();
    try {
      board();
      pointer("pointermove", card("@I1@"));
      vi.advanceTimersByTime(HOVER_DELAY / 2);
      pointer("pointermove", card("@I2@"));
      vi.advanceTimersByTime(HOVER_DELAY - 1);
      expect(all(".is-on")).toHaveLength(0);

      vi.advanceTimersByTime(1);
      expect(person("@I2@")?.classList.contains("is-hl")).toBe(true);
      expect(person("@I1@")?.classList.contains("is-hl")).toBe(false);
      pointer("pointerleave", container.querySelector(".gedcom-fg-canvas"));
      expect(person("@I2@")?.classList.contains("is-hl")).toBe(true);
      vi.advanceTimersByTime(HOVER_DELAY);
      expect(all(".is-on")).toHaveLength(0);

      card("@I12@")?.focus();
      expect(person("@I12@")?.classList.contains("is-hl")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("puts the light out as the pointer moves off a card within the canvas, or the focus leaves the cards", () => {
    board();
    pointer("pointermove", card("@I2@"));
    pointer("pointermove", container.querySelector(".gedcom-fg-svg"));

    expect(all(".is-on")).toHaveLength(0);
    card("@I1@")?.focus();
    card("@I2@")?.focus();
    expect(person("@I2@")?.classList.contains("is-hl")).toBe(true);
    container.querySelector<HTMLInputElement>(".gedcom-fg-search")?.focus();
    expect(all(".is-on")).toHaveLength(0);
  });

  it("shows a family node's spouses, marriage and children", () => {
    board();
    pointer("pointermove", node("@F3@")?.querySelector("circle"));
    const tip = container.querySelector(".gedcom-fg-tip");

    expect(tip?.classList.contains("is-shown")).toBe(true);
    expect(tip?.textContent).toContain("Pierre Curie ⚭ Marie Skłodowska-Curie");
    expect(tip?.textContent).toContain("Married 26 JUL 1895");
    expect(tip?.textContent).toContain("Sceaux, France");
    expect(tip?.textContent).toContain("2 children");

    pointer("pointermove", node("@F2@")?.querySelector("circle"));
    expect(tip?.textContent).toContain("No marriage date");
  });
});

describe("the view", () => {
  it("zooms between 0.05 and 3", () => {
    const drawn = board();
    drawn.zoomAt(1000, 0, 0);
    expect(drawn.view()?.k).toBe(ZOOM.max);
    drawn.zoomAt(0.00001, 0, 0);
    expect(drawn.view()?.k).toBe(ZOOM.min);
  });

  it("fits at most at 1.4, and at the floor stops centred on the scope", () => {
    const layout = fileGraphOf(curie(), WHOLE);
    const roomy = board(curie(), {}, { width: 20_000, height: 20_000 });
    roomy.fit();
    expectCentredOn(roomy.view(), [layout.width / 2, layout.height / 2], ZOOM.fit);

    const tiny = board(curie(), {}, { width: 60, height: 60 });
    tiny.fit();
    expectCentredOn(tiny.view(), [layout.width / 2, layout.height / 2], ZOOM.min);
  });

  it("opens fitted where that can be read, and waits for the canvas to have a size", () => {
    const drawn = board(curie(), {}, null);
    expect(drawn.view()).toBeNull();
    drawn.resized({ width: 0, height: 0 });
    expect(drawn.view()).toBeNull();
    drawn.resized(WIDE);

    const layout = fileGraphOf(curie(), WHOLE);
    expectCentredOn(drawn.view(), [layout.width / 2, layout.height / 2]);
    expect(drawn.view()?.k).toBeGreaterThanOrEqual(ZOOM.opens);
  });

  it("opens readable on the person of the tab, else the branch's person, else the first card of the top row", () => {
    const model = curie();
    expectCentredOn(board(model, { around: "@I1@" }, NARROW).view(), centreOf(model, "@I1@"), ZOOM.readable);

    const branch = { focus: "@I12@" };
    expectCentredOn(
      board(model, { scope: branch, around: "@F1@" }, { width: 300, height: 600 }).view(),
      centreOf(model, "@I12@", branch),
      ZOOM.readable,
    );
    const first = fileGraphOf(model, WHOLE).cards[0]?.id ?? "";
    expectCentredOn(board(model, {}, NARROW).view(), centreOf(model, first), ZOOM.readable);
  });

  it("restores a saved view as its centre and zoom", () => {
    const drawn = board(curie(), { view: { x: 500, y: 200, k: 0.8 } }, NARROW);

    expectCentredOn(drawn.view(), [500, 200], 0.8);
  });

  it("keeps the view for a new reading of the file with the same scope", () => {
    const drawn = board();
    drawn.zoomAt(1.5, 100, 100);
    drawn.panBy(40, -30);
    const before = drawn.view();
    drawn.show(fileTimelineOf(curieIndex()), { direction: "TB", scope: WHOLE, around: "@I17@" });

    expect(drawn.view()).toEqual(before);
  });

  it("centres a new branch on its person, and the whole file on the person just left", () => {
    const model = curie();
    const drawn = board(model, { around: "@I1@" });
    pill("@I12@")?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));

    const branch = { focus: "@I12@" };
    expect(scopeText()).toContain("Branch of Irène Joliot-Curie · 10 of 17 people");
    expectCentredOn(drawn.view(), centreOf(model, "@I12@", branch), ZOOM.readable);
    expect(host.stateChanged.mock.lastCall?.[0].scope).toEqual(branch);
    expect(host.stateChanged.mock.lastCall?.[0].view?.k).toBeCloseTo(ZOOM.readable, 6);

    container.querySelector<HTMLElement>(".gedcom-fg-whole")?.click();
    expect(drawnPeople()).toHaveLength(17);
    expectCentredOn(drawn.view(), centreOf(model, "@I12@"), ZOOM.readable);
  });

  it("zooms at the pointer with a mouse wheel or Ctrl, and pans with a trackpad's scroll", () => {
    const drawn = board();
    const canvas = container.querySelector(".gedcom-fg-canvas");
    let time = 0;
    const wheel = ({ ctrlKey = false, ...init }: WheelEventInit, after = 1000) => {
      const event = Object.assign(new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init }), {
        clientX: 200,
        clientY: 100,
        ctrlKey,
      });
      time += after;
      Object.defineProperty(event, "timeStamp", { value: time });
      canvas?.dispatchEvent(event);
      return event;
    };
    const before = drawn.view();
    const k = before?.k ?? 1;

    expect(wheel({ deltaY: 100 }).defaultPrevented).toBe(true);
    expect(drawn.view()?.k).toBeCloseTo(k / 1.12, 6);
    wheel({ deltaY: -100 });
    expect(drawn.view()?.k).toBeCloseTo(k, 6);
    expect(drawn.view()?.x).toBeCloseTo(before?.x ?? 0, 6);

    wheel({ deltaY: 10 });
    expect(drawn.view()?.k).toBeCloseTo(k, 6);
    expect(drawn.view()?.y).toBeCloseTo((before?.y ?? 0) + 10 / k, 6);
    wheel({ deltaX: 30, deltaY: 0 });
    expect(drawn.view()?.x).toBeCloseTo((before?.x ?? 0) + 30 / k, 6);

    wheel({ deltaY: -10, ctrlKey: true });
    expect(drawn.view()?.k).toBeGreaterThan(k);

    const scale = drawn.view()?.k ?? 1;
    wheel({ deltaY: 10 });
    wheel({ deltaY: 120 }, 20);
    expect(drawn.view()?.k).toBe(scale);
    wheel({ deltaY: 120 }, 400);
    expect(drawn.view()?.k).toBeLessThan(scale);
  });

  it("ends a drag whose button was let go outside the canvas, and drags with no other button", () => {
    const drawn = board(curie(), { scope: { focus: "@I12@" } });
    const target = card("@I12@");
    pointer("pointerdown", target, { clientX: 100, clientY: 100 });
    pointer("pointermove", target, { buttons: 1, clientX: 140, clientY: 100 });
    const dragged = drawn.view();
    pointer("pointermove", target, { buttons: 0, clientX: 300, clientY: 300 });

    expect(drawn.view()).toEqual(dragged);
    pointer("pointerdown", target, { button: 2, buttons: 2, clientX: 100, clientY: 100 });
    pointer("pointermove", target, { buttons: 2, clientX: 200, clientY: 200 });
    expect(drawn.view()).toEqual(dragged);
  });

  it("offers no stepper for a number of generations on the scope line", () => {
    board(curie(), { scope: { focus: "@I12@" } });

    expect(scopeText()).toContain("10 of 17 people");
    expect(container.querySelector("[data-step]")).toBeNull();
    expect(container.querySelectorAll(".gedcom-fg-scope button")).toHaveLength(1);
  });

  it("opens a saved state with numbers of generations on the branch of its focus, and saves it again without them", () => {
    const saved = readGraphState({ focus: "@I1@", up: 0, down: 0 });
    const drawn = board(curie(), { scope: saved });

    expect(scopeText()).toContain("Branch of Marie Skłodowska-Curie · 10 of 17 people");
    expect(drawnPeople()).toHaveLength(10);
    drawn.resized({ width: 1200, height: 900 });
    pill("@I1@")?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    expect(drawnPeople()).toHaveLength(17);
    expect(JSON.stringify(host.stateChanged.mock.calls)).not.toMatch(/"(up|down)"/);
  });

  it("zooms around the middle of a pinch, and opens nothing after it", () => {
    const drawn = board();
    const target = card("@I1@");
    const k = drawn.view()?.k ?? 1;
    pointer("pointerdown", target, { pointerId: 1, pointerType: "touch", clientX: 100, clientY: 100 });
    pointer("pointerdown", target, { pointerId: 2, pointerType: "touch", clientX: 200, clientY: 100 });
    const graphAt = (x: number, y: number): [number, number] => {
      const view = drawn.view();
      const scale = view?.k ?? 1;
      return [(x - (WIDE.width / 2 - (view?.x ?? 0) * scale)) / scale, (y - (WIDE.height / 2 - (view?.y ?? 0) * scale)) / scale];
    };
    const under = graphAt(150, 100);
    pointer("pointermove", target, { pointerId: 2, pointerType: "touch", buttons: 1, clientX: 300, clientY: 100 });

    expect(drawn.view()?.k).toBeCloseTo(k * 2, 6);
    expect(graphAt(200, 100)[0]).toBeCloseTo(under[0], 6);
    expect(graphAt(200, 100)[1]).toBeCloseTo(under[1], 6);
    pointer("pointerup", target, { pointerId: 2, pointerType: "touch" });
    pointer("pointerup", target, { pointerId: 1, pointerType: "touch" });
    click(target);
    expect(host.select).not.toHaveBeenCalled();
    expect(person("@I1@")?.classList.contains("is-armed")).toBe(false);
  });

  it("reads a saved state, keeping its scope and view within bounds", () => {
    expect(readGraphState({ focus: "@I1@", up: 12, down: -3, view: { x: 1, y: 2, k: 9 } })).toEqual({
      focus: "@I1@",
      view: { x: 1, y: 2, k: ZOOM.max },
    });
    expect(readGraphState({ focus: "", view: { x: 1 } })).toEqual({});
  });
});

describe("the search", () => {
  it("fades the cards that do not match", () => {
    const drawn = board();
    drawn.setQuery("joliot");

    const kept = all(".gedcom-fg-person:not(.is-dim)").map((one) => one.getAttribute("data-p"));
    expect(kept.sort()).toEqual(["@I12@", "@I14@", "@I16@", "@I17@"]);
  });

  it("moves the view to each match in turn on Enter, drawing a card not drawn before", async () => {
    const model = curie();
    board(model, { view: { x: 0, y: 0, k: 2 } }, { width: 200, height: 150 });
    const search = container.querySelector<HTMLInputElement>(".gedcom-fg-search");
    if (search) {
      search.value = "joliot";
      search.dispatchEvent(new Event("input"));
    }
    expect(person("@I17@")).toBeNull();

    for (const xref of ["@I14@", "@I12@", "@I16@", "@I17@", "@I14@"]) {
      key(search, "Enter");
      await frame();
      expect(drawnPeopleCentre(), xref).toEqual(centreOf(model, xref).map((value) => Math.round(value)));
      expect(person(xref)?.classList.contains("is-hl"), xref).toBe(true);
    }
  });

  it("has no native tooltip on its buttons, and asks Obsidian's to stand clear of the group", () => {
    board();
    const buttons = [...container.querySelectorAll(".gedcom-fg-controls button, .gedcom-fg-find button, .gedcom-fg-pill")];

    expect(buttons.length).toBeGreaterThanOrEqual(7);
    for (const button of buttons.filter((one) => one.tagName === "BUTTON")) {
      expect(button.hasAttribute("title"), button.className).toBe(false);
      expect(button.getAttribute("aria-label"), button.className).toBeTruthy();
      expect(button.getAttribute("data-tooltip-position"), button.className).toBe(
        "bottom",
      );
    }
    expect(container.querySelector("title, [title]")).toBeNull();
  });

  describe("gliding to a match", () => {
    const view = () => container.querySelector<SVGElement>(".gedcom-fg-view");
    const gliding = () => view()?.classList.contains("is-gliding");
    const search = (text: string) => {
      container.querySelector<HTMLElement>(".gedcom-fg-find-toggle")?.click();
      const field = container.querySelector<HTMLInputElement>(".gedcom-fg-search");
      if (field) {
        field.value = text;
        field.dispatchEvent(new Event("input"));
      }
    };

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("moves by a transition for a step to a match, and stops where it is when a drag begins", () => {
      board(curie(), { view: { x: 0, y: 0, k: 0.6 } });
      expect(gliding()).toBe(false);
      search("joliot");
      container.querySelector<HTMLElement>(".gedcom-fg-find-next")?.click();

      expect(gliding()).toBe(true);
      expect(view()?.style.transform).toMatch(/^translate\(.+\) scale\(.+\)$/);
      pointer("pointerdown", container.querySelector(".gedcom-fg-canvas"), { clientX: 10, clientY: 10 });
      expect(gliding()).toBe(false);
    });

    it("jumps for a move too long to show, and for a drag, the wheel and a first view", () => {
      board(curie(), { view: { x: 0, y: 0, k: 0.6 } }, { width: 60, height: 40 });
      expect(gliding()).toBe(false);
      search("joliot");
      container.querySelector<HTMLElement>(".gedcom-fg-find-next")?.click();
      expect(gliding()).toBe(false);
    });

    it("does not glide when the reader asks for reduced motion", () => {
      vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), media: query }));
      board(curie(), { view: { x: 0, y: 0, k: 0.6 } });
      search("joliot");
      container.querySelector<HTMLElement>(".gedcom-fg-find-next")?.click();

      expect(gliding()).toBe(false);
    });
  });

  describe("the search over the canvas", () => {
    const find = () => container.querySelector<HTMLElement>(".gedcom-fg-find");
    const input = () => container.querySelector<HTMLInputElement>(".gedcom-fg-search");
    const type = (text: string) => {
      const field = input();
      if (field) {
        field.value = text;
        field.dispatchEvent(new Event("input"));
      }
    };
    const click = (selector: string) => container.querySelector<HTMLElement>(selector)?.click();

    it("floats inside the canvas, first in its order, as an icon that opens into a field", () => {
      board();

      expect(find()?.parentElement?.parentElement?.classList.contains("gedcom-fg-canvas")).toBe(true);
      expect(find()?.nextElementSibling?.classList.contains("gedcom-fg-controls")).toBe(true);
      expect(find()?.classList.contains("is-open")).toBe(false);
      expect(input()?.tabIndex).toBe(-1);
      click(".gedcom-fg-find-toggle");
      expect(find()?.classList.contains("is-open")).toBe(true);
      expect(input()?.tabIndex).toBe(0);
      const toggle = container.querySelector<HTMLElement>(".gedcom-fg-find-toggle");
      expect(toggle?.getAttribute("aria-expanded")).toBe("true");
      expect(toggle?.tabIndex).toBe(-1);
      expect(document.activeElement).toBe(input());
      key(input(), "Escape");
      expect(toggle?.getAttribute("aria-expanded")).toBe("false");
      expect(toggle?.tabIndex).toBe(0);
      expect(document.activeElement).toBe(toggle);
    });

    it("clears with the cross and stays open, then closes on the cross of an empty field", () => {
      board();
      click(".gedcom-fg-find-toggle");
      type("joliot");
      expect(all(".gedcom-fg-person:not(.is-dim)")).toHaveLength(4);

      click(".gedcom-fg-find-clear");
      expect(input()?.value).toBe("");
      expect(find()?.classList.contains("is-open")).toBe(true);
      expect(all(".gedcom-fg-person.is-dim")).toHaveLength(0);

      click(".gedcom-fg-find-clear");
      expect(find()?.classList.contains("is-open")).toBe(false);
    });

    it("clears on Escape, then closes on Escape of an empty field, and keeps a query open when focus leaves", async () => {
      board();
      click(".gedcom-fg-find-toggle");
      type("joliot");
      key(input(), "Escape");
      expect(input()?.value).toBe("");
      expect(find()?.classList.contains("is-open")).toBe(true);
      key(input(), "Escape");
      expect(find()?.classList.contains("is-open")).toBe(false);

      click(".gedcom-fg-find-toggle");
      type("joliot");
      input()?.blur();
      await new Promise((resolve) => window.setTimeout(resolve, 0));
      expect(find()?.classList.contains("is-open")).toBe(true);
      expect(all(".gedcom-fg-person:not(.is-dim)")).toHaveLength(4);
      type("");
      input()?.focus();
      input()?.blur();
      await new Promise((resolve) => window.setTimeout(resolve, 0));
      expect(find()?.classList.contains("is-open")).toBe(false);
    });

    it("counts the matches, steps with the arrows in the cards' order, wraps, and says when there are none", () => {
      board();
      const count = () => container.querySelector(".gedcom-fg-find-count")?.textContent;
      const next = container.querySelector<HTMLButtonElement>(".gedcom-fg-find-next");
      const previous = container.querySelector<HTMLButtonElement>(".gedcom-fg-find-prev");
      click(".gedcom-fg-find-toggle");
      expect(next?.disabled).toBe(true);

      type("joliot");
      expect(count()).toBe("4 matches");
      expect(next?.disabled).toBe(false);
      next?.click();
      expect(count()).toBe("1 / 4");
      expect(person("@I14@")?.classList.contains("is-current")).toBe(true);
      previous?.click();
      expect(count()).toBe("4 / 4");
      expect(person("@I17@")?.classList.contains("is-current")).toBe(true);
      expect(person("@I14@")?.classList.contains("is-current")).toBe(false);
      next?.click();
      expect(count()).toBe("1 / 4");
      expect(all(".gedcom-fg-person.is-current")).toHaveLength(1);
      expect(all(".gedcom-fg-person:not(.is-dim)")).toHaveLength(4);

      type("zzz");
      expect(count()).toBe("No results");
      expect(next?.disabled).toBe(true);
      expect(previous?.disabled).toBe(true);
      type("");
      expect(count()).toBe("");
    });

    it("goes back to the previous match on Shift+Enter", async () => {
      const model = curie();
      board(model, { view: { x: 0, y: 0, k: 2 } }, { width: 200, height: 150 });
      type("joliot");
      key(input(), "Enter");
      key(input(), "Enter");
      const back = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "Enter", shiftKey: true });
      input()?.dispatchEvent(back);
      await frame();

      expect(person("@I14@")?.classList.contains("is-hl")).toBe(true);
    });
  });

  function drawnPeopleCentre(): number[] {
    const changed = host.stateChanged.mock.lastCall?.[0].view;
    return [Math.round(changed?.x ?? NaN), Math.round(changed?.y ?? NaN)];
  }
});

describe("activating", () => {
  it("opens a person from their card and a family from its node, and shows a branch from its pill", () => {
    board();
    click(card("@I12@")?.querySelector(".gedcom-fg-card-bg"));
    click(node("@F3@")?.querySelector("circle"));

    expect(host.select.mock.calls).toEqual([["@I12@"], ["@F3@"]]);
    click(pill("@I12@")?.querySelector("rect"));
    expect(scopeText()).toContain("Branch of Irène Joliot-Curie");
    expect(drawnPeople()).toHaveLength(10);
  });

  it("drags a branch from a card once it has moved four pixels, and opens nothing after the drag", () => {
    const drawn = board(curie(), { scope: { focus: "@I12@" } });
    const target = card("@I12@");
    const before = drawn.view();
    pointer("pointerdown", target, { clientX: 100, clientY: 100 });
    pointer("pointermove", target, { buttons: 1, clientX: 102, clientY: 101 });
    expect(drawn.view()).toEqual(before);
    pointer("pointermove", target, { buttons: 1, clientX: 130, clientY: 120 });
    pointer("pointerup", target, { clientX: 130, clientY: 120 });
    click(target);

    expect(drawn.view()?.x).toBeCloseTo((before?.x ?? 0) - 30 / (before?.k ?? 1), 6);
    expect(host.select).not.toHaveBeenCalled();

    pointer("pointerdown", target, { clientX: 100, clientY: 100 });
    pointer("pointermove", target, { buttons: 1, clientX: 102, clientY: 101 });
    pointer("pointerup", target, { clientX: 102, clientY: 101 });
    click(target);
    expect(host.select).toHaveBeenCalledWith("@I12@");
  });

  it("on a touch, lights the person and offers the branch first, and opens them on the second", () => {
    board();
    tap(card("@I1@"));

    expect(person("@I1@")?.classList.contains("is-hl")).toBe(true);
    expect(person("@I1@")?.classList.contains("is-armed")).toBe(true);
    expect(host.select).not.toHaveBeenCalled();
    tap(card("@I1@"));
    expect(host.select).toHaveBeenCalledWith("@I1@");
  });

  it("returns to the whole file on Branch again, centred on the person, by mouse, keyboard and touch", () => {
    const model = curie();
    const drawn = board(model);
    click(pill("@I12@")?.querySelector("rect"));
    expect(pill("@I12@")?.getAttribute("aria-pressed")).toBe("true");
    expect(pill("@I14@")?.getAttribute("aria-pressed")).toBe("false");

    click(pill("@I12@")?.querySelector("rect"));
    expect(drawnPeople()).toHaveLength(17);
    expect(scopeText()).toBe("");
    expectCentredOn(drawn.view(), centreOf(model, "@I12@"), ZOOM.readable);
    expect(host.stateChanged.mock.lastCall?.[0].scope).toEqual({});

    pill("@I12@")?.focus();
    key(pill("@I12@"), "Enter");
    expect(drawnPeople()).toHaveLength(10);
    key(document.activeElement, "Enter");
    expect(drawnPeople()).toHaveLength(17);
    expect(document.activeElement?.getAttribute("data-branch")).toBe("@I12@");

    click(pill("@I12@")?.querySelector("rect"));
    tap(pill("@I12@")?.querySelector("rect"));
    expect(drawnPeople()).toHaveLength(10);
    expect(person("@I12@")?.classList.contains("is-armed")).toBe(true);
    tap(pill("@I12@")?.querySelector("rect"));
    expect(drawnPeople()).toHaveLength(17);
  });

  it("on a touch, takes the hidden branch of a card not yet lit for the card", () => {
    board();
    tap(pill("@I12@")?.querySelector("rect"));

    expect(drawnPeople()).toHaveLength(17);
    expect(person("@I12@")?.classList.contains("is-armed")).toBe(true);
    tap(pill("@I12@")?.querySelector("rect"));
    expect(drawnPeople()).toHaveLength(10);
  });

  it("cuts a name too wide for its card by its measured width, between code points", () => {
    const measure = (text: string) => Array.from(text).length * 10;

    expect(fitText("Short", 100, measure)).toBe("Short");
    expect(fitText("ЖЖЖЖЖЖЖЖЖЖЖЖ", 100, measure)).toBe("ЖЖЖЖЖЖЖЖЖ…");
    expect(fitText("👪👪👪👪👪👪👪👪👪👪👪", 50, measure)).toBe("👪👪👪👪…");
  });

  it("on a touch of a family node, shows it with the way to the family's page", () => {
    board();
    tap(node("@F3@")?.querySelector("circle"));
    const pop = container.querySelector(".gedcom-fg-pop");

    expect(pop?.classList.contains("is-shown")).toBe(true);
    expect(pop?.textContent).toContain("Married 26 JUL 1895");
    expect(host.select).not.toHaveBeenCalled();
    container.querySelector<HTMLElement>(".gedcom-fg-pop-open")?.click();
    expect(host.select).toHaveBeenCalledWith("@F3@");
  });

  it("on a touch of empty space, puts the light out", () => {
    board();
    tap(card("@I1@"));
    tap(container.querySelector(".gedcom-fg-svg"));

    expect(all(".is-on")).toHaveLength(0);
    tap(card("@I1@"));
    expect(host.select).not.toHaveBeenCalled();
  });

  it("opens a person from a keyboard's click even after a touch", () => {
    board();
    tap(card("@I2@"));
    click(card("@I1@"), 0);

    expect(host.select).toHaveBeenCalledWith("@I1@");
  });
});

describe("the keyboard", () => {
  it("reaches cards, their branch and family nodes in row order, each node after its left spouse", () => {
    board();
    const order = all("[tabindex]").filter((one) => !one.closest(".gedcom-fg-find")).map(
      (one) =>
        one.getAttribute("data-card") ??
        (one.hasAttribute("data-branch") ? `branch ${one.getAttribute("data-branch")}` : one.getAttribute("data-node")),
    );
    const layout = fileGraphOf(curie(), WHOLE);
    const expected = layout.cards.flatMap((one) => [
      one.id,
      `branch ${one.id}`,
      ...layout.nodes.filter((family) => family.spouses[0] === one.id).map((family) => family.family),
    ]);

    expect(order).toEqual(expected);
    expect(order.indexOf("@F3@")).toBe(order.indexOf("branch @I2@") + 1);
    expect(card("@I1@")?.getAttribute("aria-label")).toBe("Marie Skłodowska-Curie, 1867–1934");
    expect(card("@I1@")?.getAttribute("role")).toBe("button");
    expect(node("@F3@")?.getAttribute("aria-label")).toBe(
      "Family of Pierre Curie ⚭ Marie Skłodowska-Curie, married in 1895",
    );
    expect(node("@F2@")?.getAttribute("aria-label")).toBe(
      "Family of Eugène Curie ⚭ Sophie-Claire Depouilly, no marriage date",
    );
  });

  it("places the node of a third marriage and of a marriage across rows after the left or upper spouse", () => {
    const people = (...ids: string[]) =>
      ids.flatMap((id) => {
        const [xref = "", sex = "", ...links] = id.split(" ");
        return [`0 @${xref}@ INDI`, `1 NAME ${xref} /T/`, `1 SEX ${sex}`, ...links.map((one) => `1 ${one.replace(":", " @")}@`)];
      });
    const families = (...ids: string[]) =>
      ids.flatMap((id) => {
        const [xref = "", husb = "", wife = "", ...children] = id.split(" ");
        return [`0 @${xref}@ FAM`, `1 HUSB @${husb}@`, `1 WIFE @${wife}@`, ...children.map((child) => `1 CHIL @${child}@`)];
      });
    const text = (...lines: string[]) => ["0 HEAD", "1 GEDC", "2 VERS 7.0", ...lines, "0 TRLR", ""].join("\n");
    const followsSpouse = (model: FileTimeline, kind: string): void => {
      container.replaceChildren();
      board(model);
      const found = fileGraphOf(model, WHOLE).nodes.find((family) => family.kind === kind);
      const order = all("[data-card], [data-node]").map((one) => one.getAttribute("data-card") ?? one.getAttribute("data-node"));
      const spouse = order.indexOf(found?.spouses[0] ?? "");
      const nextCard = order.findIndex((one, index) => index > spouse && one?.startsWith("@I"));
      expect(found, kind).toBeDefined();
      expect(order.slice(spouse + 1, nextCard < 0 ? undefined : nextCard), kind).toContain(found?.family);
    };

    followsSpouse(
      fileTimelineOf(
        indexOf(
          text(
            ...people("IA M FAMS:F1 FAMS:F2 FAMS:F3", "IB F FAMS:F1", "IC F FAMS:F2", "ID F FAMS:F3"),
            ...families("F1 IA IB", "F2 IA IC", "F3 IA ID"),
          ),
        ),
      ),
      "below",
    );
    followsSpouse(
      fileTimelineOf(
        indexOf(
          text(
            ...people("IM M FAMS:F1 FAMS:F3", "IW F FAMS:F1", "IC M FAMC:F1 FAMS:F2", "IV F FAMS:F2", "IG F FAMC:F2 FAMS:F3"),
            ...families("F1 IM IW IC", "F2 IC IV IG", "F3 IM IG"),
          ),
        ),
      ),
      "across",
    );
  });

  it("activates a focused card, branch or node on Enter or Space, without scrolling", () => {
    board();
    card("@I1@")?.focus();
    expect(key(card("@I1@"), "Enter").defaultPrevented).toBe(true);
    expect(key(node("@F3@"), " ").defaultPrevented).toBe(true);
    expect(host.select.mock.calls).toEqual([["@I1@"]]);
    keyUp(node("@F3@"), " ");

    expect(host.select.mock.calls).toEqual([["@I1@"], ["@F3@"]]);
    pill("@I12@")?.focus();
    key(pill("@I12@"), " ");
    keyUp(pill("@I12@"), " ");
    expect(drawnPeople()).toHaveLength(10);
    expect(document.activeElement?.getAttribute("data-branch")).toBe("@I12@");
  });

  it("lights the person whose card takes the focus, and keeps the focus through a redraw", () => {
    const drawn = board();
    card("@I1@")?.focus();

    expect(person("@I1@")?.classList.contains("is-hl")).toBe(true);
    drawn.draw({ left: 5000, top: 5000, right: 5100, bottom: 5100 });
    expect(document.activeElement?.getAttribute("data-card")).toBe("@I1@");
    drawn.zoomAt(0.1, 0, 0);
    drawn.draw(drawn.windowOf() ?? { left: 0, top: 0, right: 1, bottom: 1 });
    expect(document.activeElement?.getAttribute("data-card")).toBe("@I1@");
  });

  it("brings a focused card into view", () => {
    const model = curie();
    const placed = fileGraphOf(model, WHOLE).card.get("@I3@");
    const drawn = board(model, { view: { x: (placed?.x ?? 0) - 100, y: 100, k: 1 } }, { width: 400, height: 300 });
    expect(drawn.windowOf()?.right).toBeLessThan((placed?.x ?? 0) + CARD.width);
    card("@I3@")?.focus();
    const window = drawn.windowOf();

    expect(window?.right).toBeGreaterThanOrEqual((placed?.x ?? 0) + CARD.width);
    expect(window?.left).toBeLessThanOrEqual(placed?.x ?? 0);
  });
});

describe("the graph in Russian", () => {
  it("counts the branch's people and the family's children in the form the number takes", () => {
    setLanguage("ru");
    board(curie(), { scope: { focus: "@I12@" } });

    expect(scopeText()).toContain("10 из 17 человек");
    pointer("pointermove", node("@F3@")?.querySelector("circle"));
    expect(container.querySelector(".gedcom-fg-tip")?.textContent).toContain("2 ребёнка");
  });
});

describe("the selected card", () => {
  const selected = () => all(".gedcom-fg-person.is-selected").map((one) => one.getAttribute("data-p"));

  it("marks one person's card and no other, and centres on it", () => {
    const model = curie();
    const drawn = board(model);
    drawn.select("@I2@", true);

    expect(selected()).toEqual(["@I2@"]);
    expectCentredOn(drawn.view(), centreOf(model, "@I2@"));
  });

  it("marks a card and leaves the view where it was when asked not to reveal, also after a resize", () => {
    const drawn = board();
    const before = drawn.view();
    drawn.select("@I2@", false);

    expect(selected()).toEqual(["@I2@"]);
    expect(drawn.view()).toEqual(before);
    const untouched = board();
    drawn.resized({ width: 1000, height: 700 });
    untouched.resized({ width: 1000, height: 700 });
    expect(drawn.view()).toEqual(untouched.view());
  });

  it("glides as before when asked to reveal", () => {
    const model = curie();
    const drawn = board(model);
    drawn.select("@I1@", false);
    drawn.select("@I2@", true);

    expectCentredOn(drawn.view(), centreOf(model, "@I2@"));
  });

  it("leaves a saved view alone when marked before the first draw without a reveal, and marks the card once drawn", () => {
    const saved = { x: 10, y: 20, k: 1 };
    const drawn = board(curie(), { view: saved }, null);
    drawn.select("@I2@", false);
    drawn.resized(WIDE);

    expect(drawn.view()).toEqual(saved);
    expect(selected()).toEqual(["@I2@"]);
  });

  it("changes no scope for a person outside the scope selected without a reveal, and marks nothing until the card is drawn", () => {
    const model = curie();
    const narrow = { focus: "@I15@" };
    const drawn = board(model, { scope: narrow });
    host.stateChanged.mockClear();

    drawn.select("@I2@", false);

    expect(host.stateChanged).not.toHaveBeenCalled();
    expect(selected()).toEqual([]);
    drawn.show(model, { direction: "TB", scope: WHOLE });
    expect(selected()).toEqual(["@I2@"]);
  });

  it("is a mark of its own, kept through pointing at another and through a search, beside the search's ring", async () => {
    const drawn = board();
    drawn.select("@I2@", true);
    drawn.highlight("@I1@");
    expect(selected()).toEqual(["@I2@"]);
    expect(person("@I2@")?.classList.contains("is-hl")).toBe(false);

    container.querySelector<HTMLElement>(".gedcom-fg-find-toggle")?.click();
    const search = container.querySelector<HTMLInputElement>(".gedcom-fg-search");
    if (search) {
      search.value = "pierre";
      search.dispatchEvent(new Event("input"));
    }
    key(search, "Enter");
    await frame();

    expect(person("@I2@")?.classList.contains("is-current")).toBe(true);
    expect(selected()).toEqual(["@I2@"]);
  });

  it("is replaced by the next person selected, and ended by null", () => {
    const drawn = board();
    drawn.select("@I2@", true);
    drawn.select("@I12@", true);
    expect(selected()).toEqual(["@I12@"]);

    drawn.select(null, true);
    expect(selected()).toEqual([]);
  });

  it("is on a card that goes out of the drawn window and comes back", () => {
    const drawn = board(curie(), { view: { x: 0, y: 0, k: 2 } }, { width: 200, height: 150 });
    drawn.select("@I2@", true);
    drawn.panBy(100_000, 0);
    drawn.draw(drawn.windowOf() ?? { left: 0, top: 0, right: 1, bottom: 1 });
    expect(person("@I2@")).toBeNull();

    drawn.panBy(-100_000, 0);
    drawn.draw(drawn.windowOf() ?? { left: 0, top: 0, right: 1, bottom: 1 });
    expect(selected()).toEqual(["@I2@"]);
  });

  it("is on the card after a new reading of the file, and nowhere where the person is gone from it", () => {
    const drawn = board();
    drawn.select("@I2@", true);
    drawn.show(fileTimelineOf(curieIndex()), { direction: "TB", scope: WHOLE });
    expect(selected()).toEqual(["@I2@"]);

    const small = fileTimelineOf(indexOf("0 HEAD\n0 @I1@ INDI\n1 NAME Marie /Curie/\n0 TRLR\n"));
    expect(() => drawn.show(small, { direction: "TB", scope: WHOLE })).not.toThrow();
    expect(selected()).toEqual([]);
  });

  it("is on the card again once a scope narrowed by hand is widened", () => {
    const model = curie();
    const drawn = board(model);
    const narrow = { focus: "@I15@" };
    expect(fileGraphOf(model, narrow).card.has("@I2@")).toBe(false);
    drawn.select("@I2@", true);

    drawn.show(model, { direction: "TB", scope: narrow });
    expect(selected()).toEqual([]);
    drawn.show(model, { direction: "TB", scope: WHOLE });
    expect(selected()).toEqual(["@I2@"]);
  });

  it("changes the scope to the person's own branch where the branch shown does not hold them", () => {
    const model = curie();
    const narrow = { focus: "@I15@" };
    const drawn = board(model, { scope: narrow });
    expect(person("@I2@")).toBeNull();

    drawn.select("@I2@", true);

    expect(host.stateChanged.mock.lastCall?.[0].scope.focus).toBe("@I2@");
    expect(selected()).toEqual(["@I2@"]);
    expect(scopeText()).toContain("Branch of Pierre Curie");
  });

  it("keeps the view as it was where the canvas is told it has no size", () => {
    const drawn = board();
    const before = drawn.view();
    drawn.resized({ width: 0, height: 0 });

    expect(drawn.view()).toEqual(before);
  });

  describe("on the canvas", () => {
    function scene(): CanvasScene {
      const layout = fileGraphOf(curie(), WHOLE);
      return {
        layout,
        card: (id) => ({ name: id, years: "", paint: "" }),
        family: () => undefined,
        branch: () => new Set(),
        copies: (id) => (id === "@I2@" ? ["@I2@", "@I1@"] : [id]),
      };
    }

    it("marks every copy of a person drawn more than once", () => {
      const canvas = new GraphCanvas(container, { activateCard: vi.fn(), activateFamily: vi.fn(), viewChanged: vi.fn() });
      canvas.show(scene(), { open: undefined });
      canvas.resized(WIDE);
      canvas.select("@I2@", true);

      expect(all(".gedcom-fg-person.is-selected").map((one) => one.getAttribute("data-p")).sort()).toEqual(["@I1@", "@I2@"]);
    });

    it("centres on the person once the canvas has a size, when selected before it had one", () => {
      const canvas = new GraphCanvas(container, { activateCard: vi.fn(), activateFamily: vi.fn(), viewChanged: vi.fn() });
      canvas.show(scene(), { open: undefined });
      canvas.select("@I2@", true);
      canvas.resized(WIDE);

      const [x, y] = centreOf(curie(), "@I2@");
      expect(canvas.view()?.x).toBeCloseTo(x, 3);
      expect(canvas.view()?.y).toBeCloseTo(y, 3);
      expect(all(".gedcom-fg-person.is-selected").map((one) => one.getAttribute("data-p")).sort()).toEqual(["@I1@", "@I2@"]);
    });
  });
});

describe("the search of the graph, opened from outside", () => {
  it("replaces the icon with a focused field", () => {
    const drawn = board();
    drawn.openSearch();

    expect(container.querySelector(".gedcom-fg-find")?.classList.contains("is-open")).toBe(true);
    expect(document.activeElement).toBe(container.querySelector(".gedcom-fg-search"));
  });

  it("keeps what is typed and takes the focus back, where it is open already", () => {
    const drawn = board();
    drawn.openSearch();
    const field = container.querySelector<HTMLInputElement>(".gedcom-fg-search");
    if (field) {
      field.value = "joliot";
      field.dispatchEvent(new Event("input"));
    }
    (document.activeElement as HTMLElement | null)?.blur();
    drawn.openSearch();

    expect(field?.value).toBe("joliot");
    expect(document.activeElement).toBe(field);
  });
});

describe("the path of a line", () => {
  it("turns a corner with a rounded bend and never an S", async () => {
    const { polyline } = await import("./cardRender");
    const d = polyline([[0, 0], [0, 100], [200, 100], [200, 300]]);

    expect(d).toBe("M0 0 L0 90 Q0 100 10 100 L190 100 Q200 100 200 110 L200 300");
    expect(d).not.toContain("C");
    expect(polyline([[5, 5], [5, 9]])).toBe("M5 5 L5 9");
  });
});

describe("a change of scope moves the cards", () => {
  interface Played {
    element: Element;
    keyframes: Record<string, unknown>;
    finish: { onfinish: (() => void) | null };
  }
  let played: Played[] = [];

  beforeEach(() => {
    played = [];
    vi.spyOn(window.Element.prototype, "animate").mockImplementation(function (
      this: Element,
      keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
    ) {
      const finish = { onfinish: null as (() => void) | null };
      played.push({ element: this, keyframes: keyframes as Record<string, unknown>, finish });
      return finish as unknown as Animation;
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const moved = () => played.filter((one) => Array.isArray(one.keyframes.transform));
  const leaving = () => [...container.querySelectorAll("[inert]")].map((one) => one.getAttribute("data-p"));
  const chooseIrene = () => pill("@I12@")?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));

  it("moves nothing when the graph is first shown", () => {
    board(curie(), { around: "@I1@" });

    expect(played).toHaveLength(0);
    expect(leaving()).toEqual([]);
  });

  it("glides the cards that stay when Branch is chosen, and lets the others fade where they stood, out of reach", () => {
    const model = curie();
    board(model, { around: "@I1@" });
    chooseIrene();

    const branch = fileGraphOf(model, { focus: "@I12@" });
    const staying = new Set(branch.cards.map((one) => one.id));
    expect(moved().length).toBeGreaterThan(0);
    for (const one of moved()) {
      expect(staying.has(one.element.getAttribute("data-p") ?? "")).toBe(true);
    }
    expect(leaving().sort()).toEqual(fileGraphOf(model, WHOLE).cards.map((one) => one.id).filter((id) => !staying.has(id)).sort());
    expect(drawnPeople().sort()).toEqual([...staying].sort());

    for (const one of played.filter((fade) => fade.element.hasAttribute("inert"))) {
      one.finish.onfinish?.();
    }
    expect(leaving()).toEqual([]);
  });

  it("fades the cards back in, and glides those that stay, on returning to the whole file", () => {
    board(curie(), { around: "@I1@" });
    chooseIrene();
    played = [];
    container.querySelector<HTMLElement>(".gedcom-fg-whole")?.click();

    expect(drawnPeople()).toHaveLength(17);
    expect(moved().length).toBeGreaterThan(0);
    expect(played.filter((one) => Array.isArray(one.keyframes.opacity) && one.element.hasAttribute("data-p")).length).toBeGreaterThan(0);
  });

  it("changes at once, with nothing fading, where the reader asks for reduced motion", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), media: query }));
    board(curie(), { around: "@I1@" });
    chooseIrene();

    expect(played).toHaveLength(0);
    expect(leaving()).toEqual([]);
    expect(drawnPeople()).toHaveLength(10);
  });
});

describe("turning the graph", () => {
  const W = WIDE.width;
  const H = WIDE.height;
  const directionButton = () => container.querySelector<HTMLElement>(".gedcom-fg-direction");
  const onScreen = (view: GraphView | null, [x, y]: [number, number]): [number, number] => [
    W / 2 + (x - (view?.x ?? NaN)) * (view?.k ?? NaN),
    H / 2 + (y - (view?.y ?? NaN)) * (view?.k ?? NaN),
  ];
  const zoomedOn = (model: FileTimeline, xref: string): FileGraphBoard => {
    const drawn = board(model, { around: xref });
    drawn.zoomBy(1.2);
    return drawn;
  };

  it("names the current direction on its button and offers the four in a menu, the current one checked", () => {
    const drawn = board();
    click(directionButton());
    const [choices, at] = host.menu.mock.calls[0] ?? [];

    expect(directionButton()?.getAttribute("data-icon")).toBe("arrow-down-from-line");
    expect(at).toBe(directionButton());
    expect(choices?.map((one) => [one.title, one.icon, one.checked])).toEqual([
      ["Top to bottom", "arrow-down-from-line", true],
      ["Bottom to top", "arrow-up-from-line", false],
      ["Left to right", "arrow-right-from-line", false],
      ["Right to left", "arrow-left-from-line", false],
    ]);
    choices?.[0]?.run();
    expect(host.directionChosen).not.toHaveBeenCalled();
    choices?.[2]?.run();
    expect(host.directionChosen).toHaveBeenCalledWith("LR");

    drawn.setDirection("LR", true);
    expect(directionButton()?.getAttribute("aria-label")).toBe("Direction: Left to right");
    expect(directionButton()?.getAttribute("data-icon")).toBe("arrow-right-from-line");
  });

  it("names the direction in Russian", () => {
    setLanguage("ru");
    board();

    expect(directionButton()?.getAttribute("aria-label")).toBe("Направление: Сверху вниз");
  });

  it("keeps the selected person's card where it stood on the screen, at the same zoom", () => {
    const model = curie();
    const drawn = zoomedOn(model, "@I1@");
    drawn.select("@I1@", false);
    drawn.panBy(250, -120);
    const before = drawn.view();
    const was = onScreen(before, centreOf(model, "@I1@"));

    drawn.setDirection("RL", true);
    const after = drawn.view();
    const is = onScreen(after, centreOf(model, "@I1@", WHOLE, "RL"));
    expect(is[0]).toBeCloseTo(was[0], 3);
    expect(is[1]).toBeCloseTo(was[1], 3);
    expect(after?.k).toBeCloseTo(before?.k ?? NaN, 6);
    expect(person("@I1@")?.classList.contains("is-selected")).toBe(true);
    expect(host.stateChanged.mock.calls.at(-1)?.[0].direction).toBe("RL");
  });

  it("turns around the person whose branch is shown where no one is selected, keeping the branch", () => {
    const model = curie();
    const drawn = board(model, { scope: { focus: "@I12@" }, around: "@I12@" });
    const was = onScreen(drawn.view(), centreOf(model, "@I12@", { focus: "@I12@" }));

    drawn.setDirection("LR", true);
    const is = onScreen(drawn.view(), centreOf(model, "@I12@", { focus: "@I12@" }, "LR"));
    expect(is[0]).toBeCloseTo(was[0], 3);
    expect(is[1]).toBeCloseTo(was[1], 3);
    expect(drawnPeople()).toHaveLength(10);
  });

  it("turns around the card nearest the centre where there is neither", () => {
    const model = curie();
    const drawn = zoomedOn(model, "@I3@");
    const view = drawn.view();
    const nearest = fileGraphOf(model, WHOLE).cards
      .map((one) => ({ id: one.id, apart: Math.hypot(one.x + one.width / 2 - (view?.x ?? 0), one.y + one.height / 2 - (view?.y ?? 0)) }))
      .sort((a, b) => a.apart - b.apart)[0]?.id ?? "";
    const was = onScreen(view, centreOf(model, nearest));

    drawn.setDirection("BT", true);
    const is = onScreen(drawn.view(), centreOf(model, nearest, WHOLE, "BT"));
    expect(is[0]).toBeCloseTo(was[0], 3);
    expect(is[1]).toBeCloseTo(was[1], 3);
  });

  it("brings the anchor to the centre where its card was out of view", () => {
    const model = curie();
    const drawn = board(model, { around: "@I9@" });
    drawn.select("@I15@", false);
    drawn.panBy(2 * W, 0);
    const out = onScreen(drawn.view(), centreOf(model, "@I15@"));
    expect(out[0] < 0 || out[0] > W || out[1] < 0 || out[1] > H).toBe(true);

    drawn.setDirection("LR", true);
    expectCentredOn(drawn.view(), centreOf(model, "@I15@", WHOLE, "LR"));
  });

  it("keeps the query and its matches", () => {
    const drawn = board();
    drawn.setQuery("joliot");
    const lit = () => all(".gedcom-fg-person:not(.is-dim)").map((one) => one.getAttribute("data-p")).sort();
    const before = lit();

    drawn.setDirection("LR", true);
    expect(lit()).toEqual(before);
    expect(before.length).toBeGreaterThan(0);
  });

  it("does nothing for the direction it already runs in", () => {
    const drawn = board();
    const view = drawn.view();
    host.stateChanged.mockClear();

    drawn.setDirection("TB", true);
    expect(drawn.view()).toEqual(view);
    expect(host.stateChanged).not.toHaveBeenCalled();
  });

  it("opens a graph shown again in another direction by the rule for a graph never shown", () => {
    const model = curie();
    const drawn = zoomedOn(model, "@I1@");

    drawn.show(model, { scope: WHOLE, around: "@I1@", direction: "LR" });
    expect(drawnPeople()).toHaveLength(17);
    expect(drawn.view()?.k).toBeLessThan(ZOOM.fit + 1e-9);
    expect(directionButton()?.getAttribute("aria-label")).toBe("Direction: Left to right");
  });

  it("lets the cards kept drawn for the turn go once they have moved", async () => {
    vi.spyOn(window.Element.prototype, "animate").mockImplementation(() => ({ onfinish: null }) as unknown as Animation);
    const model = fileTimelineOf(indexOf(generated(2000)));
    const drawn = board(model, { around: "@I1@" });
    drawn.zoomBy(4);
    drawn.select("@I1@", false);
    drawn.setDirection("LR", true);
    const during = drawnPeople().length;
    const other = document.body.createDiv();
    const fresh = new FileGraphBoard(other, host satisfies FileGraphHost);
    fresh.show(model, { scope: WHOLE, direction: "LR", view: drawn.view() ?? { x: 0, y: 0, k: 1 } });
    fresh.resized(WIDE);
    const settled = other.querySelectorAll(".gedcom-fg-person").length;

    expect(during).toBeGreaterThan(settled);
    await new Promise((resolve) => setTimeout(resolve, MOVE.ms + 50));
    expect(drawnPeople()).toHaveLength(settled);
    vi.restoreAllMocks();
  });

  it("reads the direction of a saved view, and ignores an unknown one", () => {
    expect(readGraphState({ view: { x: 1, y: 2, k: 0.5 }, direction: "LR" }).direction).toBe("LR");
    expect(readGraphState({ view: { x: 1, y: 2, k: 0.5 }, direction: "up" })).not.toHaveProperty("direction");
  });
});

describe("moving cards", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  let tab: TextTab;
  let drawn: FileGraphBoard;
  let settings: GraphSettings;

  const open = (text = CURIE, direction: Direction = "TB", deliver = true): FileGraphBoard => {
    tab = new TextTab(text);
    settings = { scope: WHOLE, direction };
    const written = (edit: Parameters<TextTab["apply"]>[0]): boolean => {
      const ok = tab.apply(edit);
      if (ok && deliver) {
        drawn.show(fileTimelineOf(indexOf(tab.text)), settings);
      }
      return ok;
    };
    host.arrange.mockImplementation((next) => written(arrangementEdit(tab.text, tab.version, readArrangement(tab.service().getDocumentSymbols()), next)));
    host.resetArrangement.mockImplementation(() => {
      const current = readArrangement(tab.service().getDocumentSymbols());
      return current !== null && written(resetEdit(tab.text, tab.version, current));
    });
    drawn = new FileGraphBoard(container, host satisfies FileGraphHost);
    drawn.show(fileTimelineOf(indexOf(tab.text)), settings);
    drawn.resized(WIDE);
    return drawn;
  };

  const placed = (xref: string): readonly [number, number] | undefined =>
    readArrangement(new GedcomLanguageService(tab.text).getDocumentSymbols())?.cards.get(xref);

  const screen = (xref: string): [number, number] | null => {
    const found = /translate\(([-\d.e]+),\s*([-\d.e]+)\)/u.exec(person(xref)?.getAttribute("transform") ?? "");
    const view = drawn.view();
    return found && view ? [(Number(found[1]) - view.x) * view.k, (Number(found[2]) - view.y) * view.k] : null;
  };

  const screens = (): Map<string, [number, number]> =>
    new Map(drawnPeople().flatMap((xref) => [[xref, screen(xref)] as const]).filter((entry): entry is [string, [number, number]] => entry[1] !== null));

  const drag = (target: Element | null | undefined, dx: number, dy: number, release = true): void => {
    pointer("pointerdown", target, { clientX: 500, clientY: 400 });
    pointer("pointermove", target, { buttons: 1, clientX: 500 + dx / 2, clientY: 400 + dy / 2 });
    pointer("pointermove", target, { buttons: 1, clientX: 500 + dx, clientY: 400 + dy });
    if (release) {
      pointer("pointerup", target, { clientX: 500 + dx, clientY: 400 + dy });
    }
  };

  const stay = (before: Map<string, [number, number]>, except: string[], first = false): void => {
    const room = first ? 8 * Math.SQRT2 * (drawn.view()?.k ?? 1) + 0.01 : 0.5;
    for (const [xref, was] of before) {
      const now = screen(xref);
      if (!now || except.includes(xref)) {
        continue;
      }
      expect(Math.hypot(now[0] - was[0], now[1] - was[1]), xref).toBeLessThan(room);
    }
  };

  it("moves the card dragged and no other, writing the record the first time and rewriting a line after", () => {
    open();
    const before = screens();
    const k = drawn.view()?.k ?? 1;
    drag(card("@I12@"), 240 * k, -80 * k);

    expect(tab.text).toContain("0 @DMR_LAYOUT@ _DMR_LAYOUT");
    expect(tab.text.match(/1 _CARD /gu)).toHaveLength(17);
    stay(before, ["@I12@"], true);
    const [x, y] = screen("@I12@") ?? [0, 0];
    expect(x - (before.get("@I12@")?.[0] ?? 0)).toBeCloseTo(240 * k, -1);
    expect(y - (before.get("@I12@")?.[1] ?? 0)).toBeCloseTo(-80 * k, -1);
    expect(host.select).not.toHaveBeenCalled();

    const text = tab.text;
    const second = screens();
    drag(card("@I12@"), 160 * k, 0);
    const changed = tab.text.split("\n").filter((line, at) => line !== text.split("\n")[at]);

    expect(changed).toHaveLength(1);
    stay(second, ["@I12@"]);
  });

  it("writes the place read along the turned axes, and the same record turned", () => {
    open(CURIE, "LR");
    const k = drawn.view()?.k ?? 1;
    const before = placed("@I12@");
    drag(card("@I12@"), 0, 160 * k);
    const first = placed("@I12@");
    drawn.setDirection("TB", true);

    expect(before).toBeUndefined();
    expect(first).toBeDefined();
    expect(tab.text).toContain("_DMR_LAYOUT");
    const written = tab.text;
    drawn.setDirection("LR", true);
    expect(tab.text).toBe(written);
  });

  it("draws a graph turned sideways with a generation a card and the gap apart, and writes a drop in it where it shows, the record unchanged by the turn", () => {
    open(CURIE, "LR");
    const k = drawn.view()?.k ?? 1;
    drag(card("@I12@"), 0, 160 * k);
    const second = placed("@I12@") ?? [NaN, NaN];
    const first = placed("@I2@") ?? [NaN, NaN];
    drag(card("@I12@"), 208 * k * 2, 160 * k);
    const after = placed("@I12@") ?? [NaN, NaN];

    expect(after[1] - second[1]).toBeCloseTo(2, 6);
    expect(after[0] - second[0]).toBeCloseTo(1, 6);
    const offset = (): [number, number] => {
      const [a, b] = [screen("@I12@") ?? [NaN, NaN], screen("@I2@") ?? [NaN, NaN]];
      return [(a[0] - b[0]) / (drawn.view()?.k ?? 1), (a[1] - b[1]) / (drawn.view()?.k ?? 1)];
    };
    const sideways = offset();
    expect(sideways[0]).toBeCloseTo((after[1] - first[1]) * 208, 1);
    expect(sideways[1]).toBeCloseTo((after[0] - first[0]) * 160, 1);

    const written = tab.text;
    drawn.setDirection("TB", true);
    expect(tab.text).toBe(written);
    const upright = offset();
    expect(upright[0]).toBeCloseTo((after[0] - first[0]) * 160, 1);
    expect(upright[1]).toBeCloseTo((after[1] - first[1]) * 160, 1);
  });

  it("keeps every other card within half a tenth of a unit of where an automatic graph turned sideways had it, when the first move freezes it", () => {
    open(CURIE, "LR");
    const before = screens();
    const k = drawn.view()?.k ?? 1;
    drag(card("@I12@"), 208 * k, 0);

    for (const [xref, was] of before) {
      const now = screen(xref);
      if (now && xref !== "@I12@") {
        expect(Math.abs(now[0] - was[0]), xref).toBeLessThan(10.4 * k + 0.01);
        expect(Math.abs(now[1] - was[1]), xref).toBeLessThan(8 * k + 0.01);
      }
    }
  });

  it("moves a card by a tenth of the generation unit with the arrow keys along the screen's horizontal in a graph turned sideways", () => {
    vi.useFakeTimers();
    open(CURIE, "LR");
    const k = drawn.view()?.k ?? 1;
    drag(card("@I12@"), 0, 160 * k);
    const before = placed("@I12@") ?? [NaN, NaN];
    const target = card("@I12@");
    target?.focus();
    for (let at = 0; at < 10; at += 1) {
      key(target, "ArrowRight");
    }
    vi.advanceTimersByTime(800);
    const after = placed("@I12@") ?? [NaN, NaN];

    expect(after[1] - before[1]).toBeCloseTo(1, 6);
    expect(after[0]).toBeCloseTo(before[0], 6);
  });

  it("moves a family's node on its own, writing a _FAM for it", () => {
    open();
    const before = screens();
    const k = drawn.view()?.k ?? 1;
    drag(node("@F3@"), 0, 160 * k);

    expect(tab.text).toContain("1 _FAM @F3@");
    expect(tab.text).not.toContain("_FAM @F1@");
    stay(before, [], true);
    expect(node("@F3@")).not.toBeNull();
  });

  it("puts a node back between its spouses from the node's menu, removing its _FAM", () => {
    open();
    const k = drawn.view()?.k ?? 1;
    drag(node("@F3@"), 0, 160 * k);
    node("@F3@")?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));
    const choices = host.menu.mock.calls.at(-1)?.[0] ?? [];

    expect(choices.map((one) => one.title)).toEqual(["Put the node back between the spouses", "Reset arrangement"]);
    choices[0]?.run();
    expect(tab.text).not.toContain("_FAM");
    expect(tab.text).toContain("_DMR_LAYOUT");
  });

  it("keeps every card where it stands after an edit adds a person, and writes them where they stand on the next drop", () => {
    open();
    const k = drawn.view()?.k ?? 1;
    drag(card("@I12@"), 80 * k, 0);
    const edited = tab.text.replace("0 TRLR", "0 @I99@ INDI\n1 NAME Nouvelle /Curie/\n1 FAMC @F4@\n0 TRLR").replace("1 CHIL @I12@", "1 CHIL @I12@\n1 CHIL @I99@");
    const before = screens();
    drawn.show(fileTimelineOf(indexOf(edited)), settings);

    stay(before, []);
    expect(person("@I99@") === null || screen("@I99@") !== null).toBe(true);
    tab.replace(edited);
    drag(card("@I12@"), 80 * k, 0);
    expect(placed("@I99@")).toBeDefined();
  });

  it("keeps the others still when the drop is past the bounds, in a graph running bottom to top", () => {
    open(CURIE, "BT");
    const before = screens();
    const k = drawn.view()?.k ?? 1;
    drag(card("@I12@"), 0, -3000 * k);

    stay(before, ["@I12@"], true);
    expect(tab.text).toContain("_DMR_LAYOUT");
  });

  it("holds the arrangement for the session after the file refuses it, with the card where it was moved", () => {
    open();
    host.arrange.mockImplementation(() => false);
    const before = screens();
    const k = drawn.view()?.k ?? 1;
    drag(card("@I12@"), 240 * k, 0);

    expect(tab.text).toBe(CURIE);
    expect((screen("@I12@")?.[0] ?? 0) - (before.get("@I12@")?.[0] ?? 0)).toBeCloseTo(240 * k, -1);
    stay(before, ["@I12@"], true);
    drawn.show(fileTimelineOf(indexOf(CURIE)), settings);
    expect((screen("@I12@")?.[0] ?? 0) - (before.get("@I12@")?.[0] ?? 0)).toBeCloseTo(240 * k, -1);
    drawn.show(fileTimelineOf(indexOf(CURIE.replace("0 TRLR", "0 @DMR_LAYOUT@ _DMR_LAYOUT\n1 _VERS 1\n1 _CARD @I12@\n2 _POS 0 0\n0 TRLR"))), settings);
    expect(screen("@I12@")?.[0]).toBeDefined();
  });

  it("writes ten right arrows as one move a unit further on, after 700 ms without a key", () => {
    vi.useFakeTimers();
    open();
    drag(card("@I12@"), 0, 0.001);
    const target = card("@I12@");
    target?.focus();
    const base = host.arrange.mock.calls.length;
    for (let at = 0; at < 10; at += 1) {
      key(target, "ArrowRight");
    }
    expect(host.arrange.mock.calls.length).toBe(base);
    vi.advanceTimersByTime(699);
    expect(host.arrange.mock.calls.length).toBe(base);
    vi.advanceTimersByTime(2);

    expect(host.arrange.mock.calls.length).toBe(base + 1);
    expect(container.querySelector(".gedcom-fg-live")?.textContent).toBe("Irène Joliot-Curie moved");
  });

  it("moves by a whole unit with Shift", () => {
    vi.useFakeTimers();
    open();
    const k = drawn.view()?.k ?? 1;
    drag(card("@I12@"), 0, 160 * k);
    const was = placed("@I12@") ?? [0, 0];
    const target = card("@I12@");
    target?.focus();
    target?.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "ArrowDown", shiftKey: true }));
    vi.advanceTimersByTime(800);

    expect(placed("@I12@")?.[1]).toBeCloseTo(was[1] + 1, 6);
    expect(placed("@I12@")?.[0]).toBe(was[0]);
  });

  it("pans, selecting nothing and writing nothing, where Space is held over the graph", () => {
    open();
    const canvas = container.querySelector(".gedcom-fg-canvas");
    canvas?.dispatchEvent(new PointerEvent("pointerenter"));
    document.body.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: " " }));
    const before = drawn.view();
    drag(card("@I12@"), 100, 0);
    click(card("@I12@"));
    document.body.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, key: " " }));

    expect(drawn.view()?.x).not.toBe(before?.x);
    expect(host.arrange).not.toHaveBeenCalled();
    expect(host.select).not.toHaveBeenCalled();
  });

  it("is put back by Escape before release", () => {
    open();
    const before = screens();
    drag(card("@I12@"), 200, 0, false);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }));
    pointer("pointerup", card("@I12@"), { clientX: 700, clientY: 400 });

    expect(host.arrange).not.toHaveBeenCalled();
    stay(before, []);
  });

  it("draws the lines of the dragged card's families with it before the drop, once a frame", async () => {
    open();
    const line = (): string | null => container.querySelector(".gedcom-fg-line[data-child='@I12@']")?.getAttribute("d") ?? null;
    const was = line();
    drag(card("@I12@"), 0, 300, false);
    await frame();

    expect(was).not.toBeNull();
    expect(line()).not.toBe(was);
    expect(host.arrange).not.toHaveBeenCalled();
  });

  it("redraws the joins of a node dragged with the card in an unarranged file, as many as the node has spouses", async () => {
    open();
    const joins = (): number => container.querySelectorAll('.gedcom-fg-family[data-f="@F3@"] .gedcom-fg-join').length;
    expect(joins()).toBe(1);
    drag(card("@I1@"), 0, 200, false);
    await frame();

    expect(joins()).toBe(2);
    expect(container.querySelector('.gedcom-fg-family[data-f="@F3@"]')?.lastElementChild?.classList.contains("gedcom-fg-node")).toBe(true);
  });

  it("marks the canvas movable in the graph of the whole file only", () => {
    open();
    const canvas = container.querySelector(".gedcom-fg-canvas");
    expect(canvas?.classList.contains("is-movable")).toBe(true);
    drawn.show(fileTimelineOf(indexOf(tab.text)), { scope: { focus: "@I12@" }, direction: "TB" });

    expect(canvas?.classList.contains("is-movable")).toBe(false);
  });

  it("opens the menu with Reset arrangement only in an arranged file, and resets from it", () => {
    open();
    const canvas = container.querySelector(".gedcom-fg-canvas");
    canvas?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));
    expect(host.menu).not.toHaveBeenCalled();

    const k = drawn.view()?.k ?? 1;
    drag(card("@I12@"), 100 * k, 0);
    canvas?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));
    const choices = host.menu.mock.calls.at(-1)?.[0] ?? [];
    expect(choices.map((one) => one.title)).toEqual(["Reset arrangement"]);
    choices[0]?.run();

    expect(tab.text).toBe(CURIE);
  });

  it("keeps the card elements and the light on them when a model draws the same picture", () => {
    open();
    drawn.highlight("@I1@");
    const svg = container.querySelector(".gedcom-fg-svg");
    const [marie, pierre] = [person("@I1@"), person("@I2@")];
    const lit = [marie?.getAttribute("class"), pierre?.getAttribute("class")];
    drawn.show(fileTimelineOf(indexOf(tab.text)), settings);
    drawn.show(fileTimelineOf(indexOf(tab.text)), settings);

    expect(person("@I1@")).toBe(marie);
    expect(person("@I2@")).toBe(pierre);
    expect([person("@I1@")?.getAttribute("class"), person("@I2@")?.getAttribute("class")]).toEqual(lit);
    expect(svg?.classList.contains("has-hl")).toBe(true);
  });

  it("keeps the elements of the cards that did not move when one is dropped, the light on, and no card marked as held", () => {
    open();
    drawn.highlight("@I1@");
    const svg = container.querySelector(".gedcom-fg-svg");
    const others = ["@I1@", "@I2@", "@I9@"].map((xref) => [xref, person(xref)] as const);
    const k = drawn.view()?.k ?? 1;
    drag(card("@I12@"), 100 * k, 0);

    for (const [xref, element] of others) {
      expect(person(xref), xref).toBe(element);
    }
    expect(svg?.classList.contains("has-hl")).toBe(true);
    expect(container.querySelector(".is-moving")).toBeNull();
    expect(screen("@I12@")).not.toBeNull();
  });

  it("keeps the light on while a card that changed is drawn again", () => {
    open();
    drawn.highlight("@I2@");
    const renamed = CURIE.replace("1 NAME Marie /Skłodowska-Curie/", "1 NAME Marya /Skłodowska-Curie/");
    drawn.show(fileTimelineOf(indexOf(renamed)), settings);

    expect(container.querySelector(".gedcom-fg-svg")?.classList.contains("has-hl")).toBe(true);
    expect(person("@I2@")?.classList.contains("is-hl")).toBe(true);
    expect(container.textContent).toContain("Marya");
  });

  it("shows the text an undo brings back at once, though the model of the write never came", () => {
    open(CURIE, "TB", false);
    const before = screens();
    const k = drawn.view()?.k ?? 1;
    drag(card("@I12@"), 240 * k, 0);
    expect((screen("@I12@")?.[0] ?? 0) - (before.get("@I12@")?.[0] ?? 0)).toBeCloseTo(240 * k, -1);

    drawn.show(fileTimelineOf(indexOf(CURIE)), settings);

    stay(before, [], true);
  });

  it("resets an arrangement just written, though the model that holds it has not arrived", () => {
    open(CURIE, "TB", false);
    const k = drawn.view()?.k ?? 1;
    drag(card("@I12@"), 100 * k, 0);
    container.querySelector(".gedcom-fg-canvas")?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));
    host.menu.mock.calls.at(-1)?.[0][0]?.run();

    expect(host.resetArrangement).toHaveBeenCalledOnce();
    expect(tab.text).toBe(CURIE);
  });

  it("writes a keyboard burst when asked, once, and not again when the wait is over", () => {
    vi.useFakeTimers();
    open();
    const k = drawn.view()?.k ?? 1;
    drag(card("@I12@"), 0, 160 * k);
    const target = card("@I12@");
    target?.focus();
    key(target, "ArrowRight");
    key(target, "ArrowRight");
    const base = host.arrange.mock.calls.length;
    drawn.flush();
    vi.advanceTimersByTime(2000);

    expect(host.arrange.mock.calls.length).toBe(base + 1);
  });

  it("moves a focused family node by the arrow keys too", () => {
    vi.useFakeTimers();
    open();
    const target = node("@F3@");
    target?.focus();
    key(target, "ArrowDown");
    vi.advanceTimersByTime(800);

    expect(tab.text).toContain("1 _FAM @F3@");
  });

  it("stops listening to the window once the board is disposed", () => {
    open();
    const canvas = container.querySelector(".gedcom-fg-canvas");
    drawn.dispose();
    canvas?.dispatchEvent(new PointerEvent("pointerenter"));
    document.body.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: " " }));

    expect(canvas?.classList.contains("is-space")).toBe(false);
  });

  it("offers the menu with Reset arrangement in a branch of an arranged file, and no node to put back", () => {
    open();
    const k = drawn.view()?.k ?? 1;
    drag(card("@I12@"), 100 * k, 0);
    drawn.show(fileTimelineOf(indexOf(tab.text)), { scope: { focus: "@I12@" }, direction: "TB" });
    container.querySelector(".gedcom-fg-canvas")?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));

    expect(host.menu.mock.calls.at(-1)?.[0].map((one) => one.title)).toEqual(["Reset arrangement"]);
  });

  it("does not let a card of a branch be moved", () => {
    open();
    drawn.show(fileTimelineOf(indexOf(tab.text)), { scope: { focus: "@I12@" }, direction: "TB" });
    drag(card("@I12@"), 100, 0);

    expect(host.arrange).not.toHaveBeenCalled();
  });

  describe("several cards at once", () => {
    const click = (xref: string, modifier: "shiftKey" | "metaKey" | "ctrlKey" | null = null, touch = false): void => {
      const target = card(xref);
      const init = { clientX: 300, clientY: 300, ...(modifier ? { [modifier]: true } : {}), ...(touch ? { pointerType: "touch" } : {}) };
      pointer("pointerdown", target, init);
      pointer("pointerup", target, init);
      target?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1, ...(modifier ? { [modifier]: true } : {}) }));
    };
    const grouped = (): string[] => [...container.querySelectorAll(".is-grouped")].map((one) => one.getAttribute("data-p") ?? "").sort();
    const count = (): string => container.querySelector(".gedcom-fg-group")?.textContent ?? "";
    const arrangedFirst = (): void => {
      open();
      const k = drawn.view()?.k ?? 1;
      drag(card("@I9@"), 40 * k, 0);
      host.select.mockClear();
      host.arrange.mockClear();
    };
    const places = (): Record<string, readonly [number, number]> =>
      Object.fromEntries(["@I1@", "@I2@", "@I12@", "@I9@"].map((xref) => [xref, placed(xref) ?? [NaN, NaN]]));

    it("adds a card on Shift and a click and another on Mod, selecting no record and saying how many", () => {
      open();
      click("@I2@", "shiftKey");
      expect(grouped()).toEqual(["@I2@"]);
      expect(count()).toBe("");
      click("@I12@", "ctrlKey");

      expect(grouped()).toEqual(["@I12@", "@I2@"]);
      expect(count()).toContain("2 selected");
      expect(host.select).not.toHaveBeenCalled();
      click("@I12@", "shiftKey");
      expect(grouped()).toEqual(["@I2@"]);
    });

    it("marks them apart from the selected record", () => {
      open();
      drawn.select("@I1@", false);
      click("@I2@", "shiftKey");

      expect(person("@I1@")?.classList.contains("is-selected")).toBe(true);
      expect(person("@I1@")?.classList.contains("is-grouped")).toBe(false);
      expect(person("@I2@")?.classList.contains("is-selected")).toBe(false);
      expect(person("@I2@")?.classList.contains("is-grouped")).toBe(true);
    });

    it("selects the cards a Shift drag across the background touches, without moving the graph", () => {
      open();
      const before = drawn.view();
      const canvas = container.querySelector(".gedcom-fg-canvas");
      pointer("pointerdown", canvas, { shiftKey: true, clientX: 0, clientY: 0 });
      pointer("pointermove", canvas, { buttons: 1, clientX: 700, clientY: 450 });
      expect(container.querySelector(".gedcom-fg-marquee")).not.toBeNull();
      pointer("pointerup", canvas, { clientX: 1400, clientY: 900 });

      expect(grouped().length).toBe(17);
      expect(container.querySelector(".gedcom-fg-marquee")).toBeNull();
      expect(drawn.view()).toEqual(before);
    });

    it("clears on a plain click, selecting that card's record, and on a click on the background", () => {
      open();
      click("@I2@", "shiftKey");
      click("@I12@", "shiftKey");
      click("@I9@");
      expect(grouped()).toEqual([]);
      expect(host.select).toHaveBeenCalledWith("@I9@");

      click("@I2@", "shiftKey");
      click("@I12@", "shiftKey");
      const canvas = container.querySelector(".gedcom-fg-canvas");
      pointer("pointerdown", canvas, { clientX: 5, clientY: 5 });
      pointer("pointerup", canvas, { clientX: 5, clientY: 5 });
      canvas?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
      expect(grouped()).toEqual([]);
    });

    it("clears on Escape over the graph and by its control", () => {
      open();
      const canvas = container.querySelector(".gedcom-fg-canvas");
      canvas?.dispatchEvent(new PointerEvent("pointerenter"));
      click("@I2@", "shiftKey");
      click("@I12@", "shiftKey");
      document.body.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }));
      expect(grouped()).toEqual([]);

      click("@I2@", "shiftKey");
      click("@I12@", "shiftKey");
      container.querySelector<HTMLElement>(".gedcom-fg-group button")?.click();
      expect(grouped()).toEqual([]);
      expect(count()).toBe("");
    });

    it("clears on a turn, a branch and when the board is told the mode changed, and selects nothing in a branch or on a touch", () => {
      open();
      click("@I2@", "shiftKey");
      click("@I12@", "shiftKey");
      drawn.setDirection("LR", true);
      expect(grouped()).toEqual([]);

      click("@I2@", "shiftKey");
      click("@I12@", "shiftKey");
      drawn.clearGroup();
      expect(grouped()).toEqual([]);

      click("@I2@", "shiftKey", true);
      expect(grouped()).toEqual([]);

      click("@I2@", "shiftKey");
      click("@I12@", "shiftKey");
      drawn.show(fileTimelineOf(indexOf(tab.text)), { scope: { focus: "@I12@" }, direction: "LR" });
      expect(grouped()).toEqual([]);
      click("@I12@", "shiftKey");
      expect(grouped()).toEqual([]);
    });

    it("moves all by one offset, keeping their distances exactly and every other card where it stood, in one call that writes only their lines", () => {
      arrangedFirst();
      click("@I2@", "shiftKey");
      click("@I12@", "shiftKey");
      click("@I9@", "shiftKey");
      const before = places();
      const text = tab.text;
      const others = screens();
      const k = drawn.view()?.k ?? 1;
      drag(card("@I12@"), 160 * k * 2, 80 * k);

      const after = places();
      expect(host.arrange).toHaveBeenCalledOnce();
      for (const xref of ["@I2@", "@I12@", "@I9@"]) {
        expect(after[xref]?.[0], xref).toBeCloseTo((before[xref]?.[0] ?? 0) + 2, 6);
        expect(after[xref]?.[1], xref).toBeCloseTo((before[xref]?.[1] ?? 0) + 0.5, 6);
      }
      expect(after["@I1@"]).toEqual(before["@I1@"]);
      const changed = tab.text.split("\n").filter((line, at) => line !== text.split("\n")[at]);
      expect(changed).toHaveLength(3);
      expect(container.querySelector(".gedcom-fg-live")?.textContent).toBe("3 cards moved");
      stay(others, ["@I2@", "@I12@", "@I9@"]);
      expect(grouped()).toEqual(["@I12@", "@I2@", "@I9@"]);
    });

    it("lets a node with a place of its own follow when all its spouses are selected, and not otherwise", () => {
      open();
      const k = drawn.view()?.k ?? 1;
      drag(node("@F3@"), 0, 60 * k);
      const record = (): ReadonlyMap<string, readonly [number, number]> => readArrangement(new GedcomLanguageService(tab.text).getDocumentSymbols())?.nodes ?? new Map();
      const was = record().get("@F3@") ?? [NaN, NaN];
      click("@I12@", "shiftKey");
      click("@I2@", "shiftKey");
      drag(card("@I2@"), 160 * k, 0);
      expect(record().get("@F3@")).toEqual(was);

      click("@I1@", "shiftKey");
      drag(card("@I2@"), 160 * k, 0);
      expect(record().get("@F3@")?.[0]).toBeCloseTo(was[0] + 1, 6);
      expect(record().get("@F3@")?.[1]).toBeCloseTo(was[1], 6);
    });

    it("says how many cards are selected, and when the selection is cleared", () => {
      open();
      click("@I2@", "shiftKey");
      click("@I12@", "shiftKey");
      expect(container.querySelector(".gedcom-fg-live")?.textContent).toBe("2 selected");
      container.querySelector<HTMLElement>(".gedcom-fg-group button")?.click();

      expect(container.querySelector(".gedcom-fg-live")?.textContent).toBe("Selection cleared");
    });

    it("drags the whole group from a selected card on a Shift press, and only the card from one that is not selected, keeping the selection", () => {
      arrangedFirst();
      click("@I2@", "shiftKey");
      click("@I12@", "shiftKey");
      const before = places();
      const k = drawn.view()?.k ?? 1;
      const target = card("@I12@");
      pointer("pointerdown", target, { clientX: 500, clientY: 400, shiftKey: true });
      pointer("pointermove", target, { buttons: 1, clientX: 500 + 80 * k, clientY: 400, shiftKey: true });
      pointer("pointermove", target, { buttons: 1, clientX: 500 + 160 * k, clientY: 400, shiftKey: true });
      pointer("pointerup", target, { clientX: 500 + 160 * k, clientY: 400, shiftKey: true });

      const moved = places();
      expect(host.arrange).toHaveBeenCalledOnce();
      expect((moved["@I12@"]?.[0] ?? 0) - (before["@I12@"]?.[0] ?? 0)).toBeCloseTo(1, 6);
      expect((moved["@I2@"]?.[0] ?? 0) - (before["@I2@"]?.[0] ?? 0)).toBeCloseTo(1, 6);
      expect(grouped()).toEqual(["@I12@", "@I2@"]);

      drag(card("@I9@"), 160 * k, 0);
      const alone = places();
      expect((alone["@I9@"]?.[0] ?? 0) - (moved["@I9@"]?.[0] ?? 0)).toBeCloseTo(1, 6);
      expect(alone["@I2@"]).toEqual(moved["@I2@"]);
      expect(alone["@I12@"]).toEqual(moved["@I12@"]);
      expect(grouped()).toEqual(["@I12@", "@I2@"]);
    });

    it("moves the node of a family with one parent with that parent, where the node has a place", () => {
      const text = [
        "0 HEAD", "1 GEDC", "2 VERS 7.0",
        "0 @A@ INDI", "1 NAME A /Z/", "1 FAMS @F1@",
        "0 @C@ INDI", "1 NAME C /Z/", "1 FAMC @F1@",
        "0 @F1@ FAM", "1 HUSB @A@", "1 CHIL @C@",
        "0 @DMR_LAYOUT@ _DMR_LAYOUT", "1 _VERS 1", "1 _CARD @A@", "2 _POS 0 0", "1 _CARD @C@", "2 _POS 0 2", "1 _FAM @F1@", "2 _POS 2 1",
        "0 TRLR", "",
      ].join("\n");
      open(text);
      click("@A@", "shiftKey");
      const k = drawn.view()?.k ?? 1;
      drag(card("@A@"), 160 * k, 0);
      const nodes = readArrangement(new GedcomLanguageService(tab.text).getDocumentSymbols())?.nodes;

      expect(nodes?.get("@F1@")?.[0]).toBeCloseTo(3, 6);
      expect(nodes?.get("@F1@")?.[1]).toBeCloseTo(1, 6);
    });

    it("says how many cards a burst of arrow keys moved once, when it is written", () => {
      vi.useFakeTimers();
      arrangedFirst();
      click("@I2@", "shiftKey");
      click("@I12@", "shiftKey");
      const target = card("@I12@");
      target?.focus();
      key(target, "ArrowRight");
      key(target, "ArrowRight");
      expect(container.querySelector(".gedcom-fg-live")?.textContent).toBe("2 selected");
      vi.advanceTimersByTime(800);

      expect(container.querySelector(".gedcom-fg-live")?.textContent).toBe("2 cards moved");
    });

    it("puts every card back on Escape before the release, writing nothing", () => {
      arrangedFirst();
      click("@I2@", "shiftKey");
      click("@I12@", "shiftKey");
      const before = screens();
      drag(card("@I12@"), 200, 0, false);
      document.body.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }));
      pointer("pointerup", card("@I12@"), { clientX: 700, clientY: 400 });

      expect(host.arrange).not.toHaveBeenCalled();
      stay(before, []);
      expect(container.querySelector(".is-moving")).toBeNull();
    });

    it("moves every selected card by the arrow keys, written once, and says how many", () => {
      vi.useFakeTimers();
      arrangedFirst();
      click("@I2@", "shiftKey");
      click("@I12@", "shiftKey");
      const before = places();
      const target = card("@I12@");
      target?.focus();
      for (let at = 0; at < 3; at += 1) {
        key(target, "ArrowRight");
      }
      vi.advanceTimersByTime(800);

      expect(host.arrange).toHaveBeenCalledOnce();
      const after = places();
      expect(after["@I12@"]?.[0]).toBeCloseTo((before["@I12@"]?.[0] ?? 0) + 0.3, 6);
      expect(after["@I2@"]?.[0]).toBeCloseTo((before["@I2@"]?.[0] ?? 0) + 0.3, 6);
      expect(after["@I9@"]).toEqual(before["@I9@"]);
      expect(container.querySelector(".gedcom-fg-live")?.textContent).toBe("2 cards moved");
    });
  });
});


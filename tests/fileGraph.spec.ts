import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import type { GraphOptions } from "../harness/fileGraph";
import { expectNameLines } from "./cardText";
import { generated, tangled } from "./generated";

async function mountGraph(page: Page, options: GraphOptions = {}): Promise<number> {
  await page.goto(pathToFileURL(resolve("harness/fileGraph.html")).href);
  const took = await page.evaluate((graphOptions) => window.graph.mount(graphOptions), options);
  await page.waitForSelector(".gedcom-fg-person");
  return took;
}

const person = (page: Page, xref: string) => page.locator(`.gedcom-fg-person[data-p="${xref}"]`);
const card = (page: Page, xref: string) => page.locator(`[data-card="${xref}"]`);
const node = (page: Page, family: string) => page.locator(`[data-node="${family}"]`);
const text = (page: Page) => page.evaluate(() => window.graph.text());
const opened = (page: Page) => page.evaluate(() => window.graph.calls.opened);
const zoom = (page: Page) => page.evaluate(() => window.graph.board?.view()?.k ?? NaN);

async function centreOf(page: Page, selector: string): Promise<{ x: number; y: number }> {
  const box = await page.locator(selector).boundingBox();
  return { x: (box?.x ?? NaN) + (box?.width ?? 0) / 2, y: (box?.y ?? NaN) + (box?.height ?? 0) / 2 };
}

test.describe("the graph of a file", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  test("names Marie with her years on a card, with no stripe on it", async ({ page }) => {
    await mountGraph(page);

    await expectNameLines(card(page, "@I1@"), "Marie", "Skłodowska");
    await expect(card(page, "@I1@").locator(".gedcom-fg-card-years")).toHaveText("1867–1934");
    await expect(page.locator(".gedcom-fg-card-side")).toHaveCount(0);
    for (const xref of ["@I1@", "@I17@", "@I9@", "@I8@"]) {
      await expect(card(page, xref).locator(".gedcom-fg-card-name").first()).toBeInViewport();
    }
    await expect(page.locator(".gedcom-fg")).not.toContainText("Generation");
  });

  test("shows Marie's given name, her surname and her years in that order, with no picture on any card", async ({ page }) => {
    await mountGraph(page);
    const marie = card(page, "@I1@");
    await expectNameLines(marie, "Marie", "Skłodowska");
    const [given, surname] = await marie.locator(".gedcom-fg-card-name").all();
    const tops = await Promise.all(
      [given, surname, marie.locator(".gedcom-fg-card-years")].map(async (part) => (await part?.boundingBox())?.y ?? NaN),
    );
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);
    await expect(page.locator(".gedcom-fg-avatar, .gedcom-fg-card img")).toHaveCount(0);
    const heights = await page.locator(".gedcom-fg-card-bg").evaluateAll((shapes) => shapes.map((shape) => shape.getBoundingClientRect().height));
    expect(new Set(heights.map((height) => Math.round(height))).size).toBe(1);
  });

  test("cuts a long name to the width of its card", async ({ page }) => {
    const name = "АЛЕКСАНДРА ВЛАДИМИРОВНА /ЩЕРБАТСКАЯ-ВОЛКОНСКАЯ/";
    await mountGraph(page, {
      doc: ["0 HEAD", "1 GEDC", "2 VERS 7.0", "0 @I1@ INDI", `1 NAME ${name}`, "1 SEX F", "0 TRLR", ""].join("\n"),
    });
    const lines = page.locator('[data-card="@I1@"] .gedcom-fg-card-name');

    await expect(lines).toHaveText([/^АЛЕКСАНДРА.*…$/, /^ЩЕРБАТСКАЯ.*…$/]);
    const card = await page.locator('[data-card="@I1@"] .gedcom-fg-card-bg').boundingBox();
    for (const line of await lines.all()) {
      const written = await line.boundingBox();
      expect((written?.x ?? 0) + (written?.width ?? 0)).toBeLessThan((card?.x ?? 0) + (card?.width ?? 0) - 4);
    }
  });

  test("tints each card by its person's surname and keeps the lines readable on it, in both schemes", async ({ page }) => {
    const fills: string[] = [];
    for (const dark of [false, true]) {
      await mountGraph(page, { dark });

      const found = await page.locator(".gedcom-fg-person").evaluateAll((people) => {
        const channels = (value: string) => (value.match(/[\d.]+/gu) ?? []).slice(0, 3).map(Number);
        const luminance = ([r = 0, g = 0, b = 0]: number[]) => {
          const linear = (channel: number) => {
            const unit = channel / 255;
            return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
          };
          return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
        };
        return people.map((one) => {
          const fill = getComputedStyle(one.querySelector(".gedcom-fg-card-bg") as Element).fill;
          const ratios = [".gedcom-fg-card-name", ".gedcom-fg-card-years"].map((selector) => {
            const ink = getComputedStyle(one.querySelector(selector) as Element).fill;
            const [light = 0, deep = 0] = [luminance(channels(ink)), luminance(channels(fill))].sort((x, y) => y - x);
            return (light + 0.05) / (deep + 0.05);
          });
          return { xref: one.getAttribute("data-p"), fill, worst: Math.min(...ratios) };
        });
      });
      expect(found.length).toBeGreaterThan(10);
      for (const one of found) {
        expect(one.worst, `${one.xref} ${one.fill} (${dark ? "dark" : "light"})`).toBeGreaterThanOrEqual(4.5);
      }
      const fillOf = (xref: string) => found.find((one) => one.xref === xref)?.fill;
      expect(fillOf("@I1@")).not.toBe(fillOf("@I2@"));
      fills.push(fillOf("@I1@") ?? "");
    }
    expect(fills[0]).not.toBe(fills[1]);
  });

  test("stands Pierre Curie left of Marie with ’95 between them, and draws Eugène's marriage hollow", async ({ page }) => {
    await mountGraph(page);
    const pierre = await card(page, "@I2@").boundingBox();
    const marie = await card(page, "@I1@").boundingBox();
    const curies = await node(page, "@F3@").boundingBox();

    expect((pierre?.x ?? 0) + (pierre?.width ?? 0)).toBeLessThan(curies?.x ?? 0);
    expect((curies?.x ?? 0) + (curies?.width ?? 0)).toBeLessThan(marie?.x ?? 0);
    await expect(node(page, "@F3@")).toHaveText("’95");
    expect(await node(page, "@F2@").locator("circle").evaluate((circle) => getComputedStyle(circle).fill)).toBe(
      "rgb(255, 255, 255)",
    );
  });

  test("lights Marie's branch when the pointer is on her, and tells the Curies' marriage", async ({ page }) => {
    await mountGraph(page);
    await card(page, "@I1@").hover();

    await expect(person(page, "@I1@")).toHaveClass(/is-hl/);
    await expect(page.locator(".gedcom-fg-person.is-on")).toHaveCount(10);
    await expect.poll(() => person(page, "@I11@").evaluate((group) => getComputedStyle(group).opacity)).toBe("0.18");
    expect(await person(page, "@I2@").evaluate((group) => getComputedStyle(group).opacity)).toBe("1");

    await node(page, "@F3@").hover();
    await expect(page.locator(".gedcom-fg-tip.is-shown")).toContainText("Married 26 JUL 1895 · Sceaux, France");
    await expect(page.locator(".gedcom-fg-tip.is-shown")).toContainText("2 children");
  });

  test("fades who does not match a search, and goes to each match on Enter", async ({ page }) => {
    await mountGraph(page);
    await page.locator(".gedcom-fg-find-toggle").click();
    await page.locator(".gedcom-fg-search").fill("joliot");

    await expect(page.locator(".gedcom-fg-person:not(.is-dim)")).toHaveCount(4);
    const canvas = await centreOf(page, ".gedcom-fg-canvas");
    for (const xref of ["@I14@", "@I12@", "@I16@"]) {
      await page.locator(".gedcom-fg-search").press("Enter");
      await expect(person(page, xref)).toHaveClass(/is-hl/);
      await expect
        .poll(async () => {
          const at = await centreOf(page, `[data-card="${xref}"] .gedcom-fg-card-bg`);
          return Math.max(Math.abs(at.x - canvas.x), Math.abs(at.y - canvas.y));
        })
        .toBeLessThan(2);
    }
  });

  test("shows Irène's branch, ten of the file's seventeen, and returns to the whole file", async ({ page }) => {
    await mountGraph(page);
    await card(page, "@I12@").hover();
    await page.locator('[data-branch="@I12@"]').click();

    await expect(page.locator(".gedcom-fg-scope")).toContainText("Branch of Irène Joliot-Curie · 10 of 17 people");
    await expect(page.locator(".gedcom-fg-person")).toHaveCount(10);
    await page.locator(".gedcom-fg-whole").click();
    await expect(page.locator(".gedcom-fg-person")).toHaveCount(17);
    await expect
      .poll(async () => {
        const canvas = await centreOf(page, ".gedcom-fg-canvas");
        const irene = await centreOf(page, '[data-card="@I12@"] .gedcom-fg-card-bg');
        return Math.abs(irene.x - canvas.x);
      })
      .toBeLessThan(2);
  });

  test("moves the cards of a branch to their places, fades the others where they stood, and leaves nothing behind", async ({ page }) => {
    await mountGraph(page);
    const started = await page.evaluate(() => {
      document.querySelector('[data-branch="@I12@"]')?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
      return {
        animations: document.getAnimations().length,
        ghosts: document.querySelectorAll(".gedcom-fg-person[inert]").length,
        reachable: [...document.querySelectorAll(".gedcom-fg-person[inert]")].every(
          (ghost) => getComputedStyle(ghost).pointerEvents === "none",
        ),
        focusable: document.querySelectorAll('.gedcom-fg-person[inert] [tabindex="0"]').length,
      };
    });

    expect(started.animations).toBeGreaterThan(0);
    expect(started.ghosts).toBe(7);
    expect(started.reachable).toBe(true);
    expect(started.focusable).toBe(0);
    await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
    await expect(page.locator(".gedcom-fg-person")).toHaveCount(10);
    await expect(page.locator(".gedcom-fg-person[inert]")).toHaveCount(0);
  });

  test("changes at once, with nothing moving, where the reader asks for reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mountGraph(page);
    const started = await page.evaluate(() => {
      document.querySelector('[data-branch="@I12@"]')?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
      return { animations: document.getAnimations().length, people: document.querySelectorAll(".gedcom-fg-person").length };
    });

    expect(started).toEqual({ animations: 0, people: 10 });
  });

  test("returns to the whole file on Branch again, which reads pressed while the branch is shown", async ({ page }) => {
    await mountGraph(page);
    await card(page, "@I12@").hover();
    await page.locator('[data-branch="@I12@"]').click();
    await page.mouse.move(5, 5);

    const pill = page.locator('[data-branch="@I12@"]');
    await expect(pill).toHaveAttribute("aria-pressed", "true");
    expect(await pill.evaluate((element) => getComputedStyle(element).opacity)).toBe("1");
    await pill.click();
    await expect(page.locator(".gedcom-fg-person")).toHaveCount(17);
    await expect(page.locator(".gedcom-fg-scope")).toBeHidden();
  });

  test("zooms with the wheel and the buttons, fits, and draws cards without text far out", async ({ page }) => {
    await mountGraph(page);
    const fitted = await zoom(page);
    const canvas = await centreOf(page, ".gedcom-fg-canvas");
    await page.mouse.move(canvas.x, canvas.y);
    await page.mouse.wheel(0, 100);
    await expect.poll(() => zoom(page)).toBeLessThan(fitted);

    for (let step = 0; step < 10 && (await zoom(page)) >= 0.35; step += 1) {
      await page.locator(".gedcom-fg-zoom-out").click();
    }
    await expect.poll(() => zoom(page)).toBeLessThan(0.35);
    await expect(page.locator(".gedcom-fg-person")).toHaveCount(17);
    await expect(page.locator(".gedcom-fg-items text")).toHaveCount(0);

    await page.locator(".gedcom-fg-fit").click();
    expect(await zoom(page)).toBeCloseTo(fitted, 6);
    await expect(page.locator(".gedcom-fg-card-years")).toHaveCount(17);
  });

  test("fades and lights smoothly, and at once where the reader asks for less motion", async ({ page }) => {
    await mountGraph(page);
    const transition = () =>
      person(page, "@I1@").evaluate((group) => {
        const style = getComputedStyle(group);
        return { property: style.transitionProperty, duration: style.transitionDuration };
      });

    expect(await transition()).toEqual({
      property: "opacity, fill, stroke, stroke-width, background-color",
      duration: "0.15s, 0.15s, 0.15s, 0.15s, 0.15s",
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect((await transition()).property).toBe("none");
  });

  test("floats the zoom buttons in the canvas's top corner, where they stay as the graph moves", async ({ page }) => {
    await mountGraph(page);
    const controls = page.locator(".gedcom-fg-controls");
    const canvas = await page.locator(".gedcom-fg-canvas").boundingBox();
    const before = await controls.boundingBox();

    expect(before?.x ?? 0).toBeGreaterThan(canvas?.x ?? Infinity);
    expect((before?.x ?? 0) + (before?.width ?? 0)).toBeLessThanOrEqual((canvas?.x ?? 0) + (canvas?.width ?? 0));
    expect((before?.y ?? 0) + (before?.height ?? 0)).toBeLessThanOrEqual((canvas?.y ?? 0) + (canvas?.height ?? 0));
    expect(before?.y ?? 0).toBeLessThan((canvas?.y ?? 0) + (canvas?.height ?? 0) / 2);
    await page.mouse.move((canvas?.x ?? 0) + 300, (canvas?.y ?? 0) + 300);
    await page.mouse.down();
    await page.mouse.move((canvas?.x ?? 0) + 200, (canvas?.y ?? 0) + 150, { steps: 4 });
    await page.mouse.up();
    expect(await controls.boundingBox()).toEqual(before);
    const k = await zoom(page);
    await controls.locator(".gedcom-fg-zoom-in").click();
    expect(await zoom(page)).toBeCloseTo(k * 1.2, 6);
  });

  test("moves with a drag begun on the background, and opens nothing", async ({ page }) => {
    await mountGraph(page);
    const before = await card(page, "@I1@").locator(".gedcom-fg-card-bg").boundingBox();
    const canvas = await page.locator(".gedcom-fg-canvas").boundingBox();
    const at = { x: (canvas?.x ?? 0) + 6, y: (canvas?.y ?? 0) + (canvas?.height ?? 0) - 6 };
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x + 60, at.y - 40, { steps: 5 });
    await page.mouse.up();

    const after = await card(page, "@I1@").locator(".gedcom-fg-card-bg").boundingBox();
    const middle = (box: typeof before) => (box?.x ?? 0) + (box?.width ?? 0) / 2;
    expect(middle(after) - middle(before)).toBeCloseTo(60, 0);
    expect(await opened(page)).toEqual([]);
    await card(page, "@I1@").click();
    expect(await opened(page)).toEqual(["@I1@"]);
  });

  test("moves a branch with a drag begun on a card", async ({ page }) => {
    await mountGraph(page, { scope: { focus: "@I12@" } });
    const before = await card(page, "@I12@").locator(".gedcom-fg-card-bg").boundingBox();
    const at = { x: (before?.x ?? 0) + 20, y: (before?.y ?? 0) + 10 };
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x + 60, at.y + 40, { steps: 5 });
    await page.mouse.up();

    const after = await card(page, "@I12@").locator(".gedcom-fg-card-bg").boundingBox();
    expect((after?.x ?? 0) - (before?.x ?? 0)).toBeCloseTo(60, 0);
    expect(await text(page)).not.toContain("_DMR_LAYOUT");
  });

  test("opens a card, its branch and a family node from the keyboard", async ({ page }) => {
    await mountGraph(page);
    await card(page, "@I1@").focus();
    await page.keyboard.press("Enter");
    await node(page, "@F3@").focus();
    await page.keyboard.press("Space");
    expect(await opened(page)).toEqual(["@I1@", "@F3@"]);

    await card(page, "@I12@").focus();
    await page.keyboard.press("Tab");
    await expect(page.locator('[data-branch="@I12@"]')).toBeFocused();
    expect(
      await page.locator('[data-branch="@I12@"]').evaluate((pill) => getComputedStyle(pill).opacity),
    ).toBe("1");
    await page.keyboard.press("Enter");
    await expect(page.locator(".gedcom-fg-person")).toHaveCount(10);
    await expect(page.locator('[data-branch="@I12@"]')).toBeFocused();
  });
});

test.describe("turning the graph", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  const direction = (page: Page) => page.locator(".gedcom-fg-direction");
  const settled = (page: Page) => expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
  const choose = async (page: Page, title: string) => {
    await direction(page).click();
    await page.locator(".harness-menu .menu-item", { hasText: title }).click();
    await settled(page);
  };

  test("offers the four directions after Fit, the current one checked, and turns the generations into columns", async ({ page }) => {
    await mountGraph(page);
    const before = await card(page, "@I1@").boundingBox();

    await expect(page.locator(".gedcom-fg-fit + .gedcom-fg-direction")).toHaveCount(1);
    await expect(direction(page)).toHaveAttribute("aria-label", "Direction: Top to bottom");
    await direction(page).click();
    await expect(page.locator(".harness-menu .menu-item")).toHaveText(["Top to bottom", "Bottom to top", "Left to right", "Right to left"]);
    await expect(page.locator('.harness-menu [aria-checked="true"]')).toHaveText("Top to bottom");
    await page.locator(".harness-menu .menu-item", { hasText: "Left to right" }).click();
    await settled(page);

    await expect(direction(page)).toHaveAttribute("aria-label", "Direction: Left to right");
    const [eugene, pierre, marie] = await Promise.all(["@I9@", "@I2@", "@I1@"].map((xref) => card(page, xref).boundingBox()));
    expect(eugene?.x ?? NaN).toBeLessThan(pierre?.x ?? NaN);
    expect(pierre?.y ?? NaN).toBeLessThan(marie?.y ?? NaN);
    expect(marie?.width).toBeCloseTo(before?.width ?? NaN, 0);
    expect(marie?.height).toBeCloseTo(before?.height ?? NaN, 0);
    expect(await page.evaluate(() => window.graph.calls.directions)).toEqual(["LR"]);
  });

  test("draws the eleven lines of the file in each direction", async ({ page }) => {
    for (const each of ["TB", "BT", "LR", "RL"] as const) {
      await mountGraph(page, { direction: each });
      await expect(page.locator(".gedcom-fg-line"), each).toHaveCount(11);
      await expect(page.locator(".gedcom-fg-person"), each).toHaveCount(17);
    }
  });

  test("keeps the selected Marie's card where it stood on the screen, while the others turn around it", async ({ page }) => {
    await mountGraph(page, { around: "@I1@" });
    await page.locator(".gedcom-fg-zoom-in").click();
    await settled(page);
    await page.evaluate(() => {
      window.graph.board?.select("@I1@", false);
      window.graph.board?.panBy(250, -120);
    });
    const marie = '.gedcom-fg-person[data-p="@I1@"] .gedcom-fg-card-bg';
    const was = await centreOf(page, marie);
    const k = await zoom(page);
    const eve = await centreOf(page, '.gedcom-fg-person[data-p="@I13@"] .gedcom-fg-card-bg');

    await direction(page).click();
    await page.locator(".harness-menu .menu-item", { hasText: "Right to left" }).click();
    expect(await page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(0);
    await settled(page);

    const is = await centreOf(page, marie);
    expect(await zoom(page)).toBeCloseTo(k, 6);
    expect(Math.abs(is.x - was.x)).toBeLessThan(1.5);
    expect(Math.abs(is.y - was.y)).toBeLessThan(1.5);
    expect(await centreOf(page, '.gedcom-fg-person[data-p="@I13@"] .gedcom-fg-card-bg')).not.toEqual(eve);
    await expect(person(page, "@I1@")).toHaveClass(/is-selected/);
  });

  test("keeps the search's matches through a turn", async ({ page }) => {
    await mountGraph(page);
    await page.locator(".gedcom-fg-find-toggle").click();
    await page.locator(".gedcom-fg-search").fill("joliot");
    await page.locator(".gedcom-fg-find-next").click();
    await expect(page.locator(".gedcom-fg-find-count")).toHaveText("1 / 4");

    await choose(page, "Bottom to top");
    await expect(page.locator(".gedcom-fg-find-count")).toHaveText("4 matches");
    await expect(page.locator(".gedcom-fg-person:not(.is-dim)")).toHaveCount(4);
  });
});

test.describe("the glide of the graph to a match", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  const sample = (page: Page) =>
    page.evaluate(
      () =>
        new Promise<string[]>((done) => {
          const view = document.querySelector(".gedcom-fg-view");
          const seen: string[] = [];
          const started = performance.now();
          const tick = () => {
            seen.push(view ? getComputedStyle(view).transform : "");
            if (performance.now() - started < 900) {
              window.requestAnimationFrame(tick);
            } else {
              done(seen);
            }
          };
          tick();
        }),
    );

  async function step(page: Page): Promise<string[]> {
    await mountGraph(page);
    await page.locator(".gedcom-fg-find-toggle").click();
    await page.locator(".gedcom-fg-search").fill("joliot");
    const sampling = sample(page);
    await page.locator(".gedcom-fg-find-next").click();
    return sampling;
  }

  test("passes through intermediate views on the way to the card, and ends with it centred", async ({ page }) => {
    const seen = await step(page);

    const distinct = [...new Set(seen)];
    expect(distinct.length).toBeGreaterThanOrEqual(4);
    const [first, last] = [distinct[0], distinct[distinct.length - 1]];
    expect(distinct.slice(1, -1).filter((one) => one !== first && one !== last).length).toBeGreaterThanOrEqual(2);
    await expect(page.locator(".gedcom-fg-view")).not.toHaveClass(/is-gliding/);
    const canvas = await centreOf(page, ".gedcom-fg-canvas");
    const at = await centreOf(page, '[data-card="@I14@"] .gedcom-fg-card-bg');
    expect(Math.abs(at.x - canvas.x)).toBeLessThan(2);
  });

  test("shows every card of the glide from the first frame, so none appears in the middle of it", async ({ page }) => {
    await mountGraph(page);
    await page.locator(".gedcom-fg-find-toggle").click();
    await page.locator(".gedcom-fg-search").fill("joliot");
    const before = await page.locator(".gedcom-fg-person").count();
    await page.locator(".gedcom-fg-find-next").click();

    await expect(page.locator(".gedcom-fg-view")).toHaveClass(/is-gliding/);
    expect(await page.locator(".gedcom-fg-person").count()).toBeGreaterThanOrEqual(before);
    expect(await page.locator('.gedcom-fg-person[data-p="@I14@"]').count()).toBe(1);
  });

  test("stops where it is when the reader drags, without a jump", async ({ page }) => {
    await mountGraph(page);
    await page.locator(".gedcom-fg-find-toggle").click();
    await page.locator(".gedcom-fg-search").fill("joliot");
    await page.locator(".gedcom-fg-find-next").click();
    await expect(page.locator(".gedcom-fg-view")).toHaveClass(/is-gliding/);
    await page.waitForTimeout(120);
    const mid = await page.locator(".gedcom-fg-view").evaluate((view) => getComputedStyle(view).transform);
    await page.mouse.move(700, 450);
    await page.mouse.down();

    await expect(page.locator(".gedcom-fg-view")).not.toHaveClass(/is-gliding/);
    const held = await page.locator(".gedcom-fg-view").evaluate((view) => getComputedStyle(view).transform);
    await page.waitForTimeout(500);
    expect(await page.locator(".gedcom-fg-view").evaluate((view) => getComputedStyle(view).transform)).toBe(held);
    expect(mid).not.toBe("none");
    await page.mouse.up();
  });

  test("jumps when the reader asks for reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const seen = await step(page);

    expect(new Set(seen).size).toBeLessThanOrEqual(2);
    await expect(page.locator(".gedcom-fg-view")).not.toHaveClass(/is-gliding/);
    const canvas = await centreOf(page, ".gedcom-fg-canvas");
    const at = await centreOf(page, '[data-card="@I14@"] .gedcom-fg-card-bg');
    expect(Math.abs(at.x - canvas.x)).toBeLessThan(2);
  });
});

for (const viewport of [{ width: 1400, height: 900 }, { width: 390, height: 844 }]) {
  test.describe(`the search over the graph at ${viewport.width} px`, () => {
    test.use({ viewport });

    test("floats inside the canvas beside the zoom buttons, with no toolbar band above it", async ({ page }) => {
      const phone = viewport.width < 600;
      await mountGraph(page, { phone });
      const box = (selector: string) => page.locator(selector).boundingBox();

      const canvas = await box(".gedcom-fg-canvas");
      const root = await box(".gedcom-fg");
      expect(Math.abs((canvas?.y ?? 0) - (root?.y ?? 0))).toBeLessThan(2);
      const closed = await box(".gedcom-fg-find");
      const zoomGroup = await box(".gedcom-fg-controls");
      expect(closed?.x ?? 0).toBeGreaterThanOrEqual(canvas?.x ?? 0);
      expect((closed?.x ?? 0) + (closed?.width ?? 0)).toBeLessThanOrEqual(zoomGroup?.x ?? 0);
      expect(Math.abs((closed?.y ?? 0) + (closed?.height ?? 0) / 2 - (zoomGroup?.y ?? 0) - (zoomGroup?.height ?? 0) / 2)).toBeLessThan(2);
      expect(closed?.height ?? 0).toBeGreaterThanOrEqual(phone ? 44 : 0);

      await expect(page.locator(".gedcom-fg-find-toggle")).toBeVisible();
      await expect(page.locator(".gedcom-fg-search")).toBeHidden();
      const frames = await page.evaluate((p) => {
        const width = (selector: string) => getComputedStyle(document.querySelector(selector) as Element).borderTopWidth;
        return [width(`.gedcom-${p}-dock`), width(`.gedcom-${p}-find`), width(`.gedcom-${p}-controls`)];
      }, "fg");
      expect(frames).toEqual(["1px", "0px", "0px"]);
      const sizes = await page.evaluate((p) => {
        const size = (selector: string) => {
          const rect = (document.querySelector(selector) as Element).getBoundingClientRect();
          return [Math.round(rect.width), Math.round(rect.height)];
        };
        return [`.gedcom-${p}-find-toggle`, `.gedcom-${p}-zoom-out`, `.gedcom-${p}-zoom-in`, `.gedcom-${p}-fit`, `.gedcom-${p}-direction`].map(size);
      }, "fg");
      expect(new Set(sizes.map((one) => one.join("x"))).size).toBe(1);
      expect(sizes[0]?.[0]).toBe(phone ? 44 : 28);
      const zoomBefore = await box(".gedcom-fg-controls");
      await page.locator(".gedcom-fg-find-toggle").click();
      await expect(page.locator(".gedcom-fg-search")).toBeFocused();
      await expect.poll(async () => (await box(".gedcom-fg-search"))?.width ?? 0).toBeGreaterThan(30);
      if (phone) {
        await expect(page.locator(".gedcom-fg-controls")).toBeHidden();
      } else {
        expect(await box(".gedcom-fg-controls")).toEqual(zoomBefore);
      }
      await expect(page.locator(".gedcom-fg-find-toggle")).toBeHidden();
      await expect(page.locator(".gedcom-fg-find-clear")).toBeVisible();
      await expect.poll(async () => (await box(".gedcom-fg-search"))?.width ?? 0).toBeGreaterThan(100);
      const open = await box(".gedcom-fg-find");
      expect((open?.x ?? 0) + (open?.width ?? 0)).toBeLessThanOrEqual((canvas?.x ?? 0) + (canvas?.width ?? 0));
      expect(open?.x ?? 0).toBeGreaterThanOrEqual(canvas?.x ?? 0);
      await page.locator(".gedcom-fg-search").fill("joliot");
      await expect(page.locator(".gedcom-fg-find-count")).toHaveText("4 matches");
      await page.locator(".gedcom-fg-find-next").click();
      await expect(page.locator(".gedcom-fg-find-count")).toHaveText("1 / 4");
      await expect(person(page, "@I14@")).toHaveClass(/is-current/);
      await expect(page.locator(".gedcom-fg-search")).toBeFocused();
      await page.locator(".gedcom-fg-find-prev").click();
      await expect(page.locator(".gedcom-fg-find-count")).toHaveText("4 / 4");
      await expect(person(page, "@I17@")).toHaveClass(/is-current/);
      const arrows = await page.locator(".gedcom-fg-find-prev").boundingBox();
      expect(arrows?.width ?? 0).toBeGreaterThanOrEqual(phone ? 44 : 24);
      const filled = await box(".gedcom-fg-find");
      expect((filled?.x ?? 0) + (filled?.width ?? 0)).toBeLessThanOrEqual((canvas?.x ?? 0) + (canvas?.width ?? 0));
      expect(filled?.x ?? 0).toBeGreaterThanOrEqual(canvas?.x ?? 0);
      await page.locator(".gedcom-fg-find-clear").click();
      await expect(page.locator(".gedcom-fg-find")).toHaveClass(/is-open/);
      await page.keyboard.press("Escape");
      await expect(page.locator(".gedcom-fg-find")).not.toHaveClass(/is-open/);
      await expect(page.locator(".gedcom-fg-find-toggle")).toBeVisible();
      await expect(page.locator(".gedcom-fg-find-toggle")).toBeFocused();
      await expect(page.locator(".gedcom-fg-search")).toBeHidden();
    });
  });
}

const body = (page: Page, xref: string) => card(page, xref).locator(".gedcom-fg-card-bg");

async function boxes(page: Page, xrefs: string[]): Promise<Map<string, { x: number; y: number; width: number; height: number }>> {
  const found = new Map<string, { x: number; y: number; width: number; height: number }>();
  for (const xref of xrefs) {
    const box = await body(page, xref).boundingBox();
    if (box) {
      found.set(xref, box);
    }
  }
  return found;
}

async function dragFrom(page: Page, at: { x: number; y: number }, by: { x: number; y: number }): Promise<void> {
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + by.x / 2, at.y + by.y / 2, { steps: 4 });
  await page.mouse.move(at.x + by.x, at.y + by.y, { steps: 4 });
  await page.mouse.up();
}

const PEOPLE = ["@I1@", "@I2@", "@I9@", "@I8@", "@I12@", "@I17@"];

test.describe("moving cards in the graph of a file", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  test("moves a card across a generation, leaving the others and joining its family's line to it", async ({ page }) => {
    await mountGraph(page);
    const before = await boxes(page, PEOPLE);
    const at = await centreOf(page, '[data-card="@I12@"] .gedcom-fg-card-bg');
    const k = await zoom(page);
    await dragFrom(page, at, { x: 120, y: -160 * k * 1.5 });

    const after = await boxes(page, PEOPLE);
    for (const xref of PEOPLE.filter((one) => one !== "@I12@")) {
      expect(Math.abs((after.get(xref)?.x ?? NaN) - (before.get(xref)?.x ?? NaN)), xref).toBeLessThan(8 * k + 1);
      expect(Math.abs((after.get(xref)?.y ?? NaN) - (before.get(xref)?.y ?? NaN)), xref).toBeLessThan(8 * k + 1);
    }
    expect((after.get("@I12@")?.x ?? 0) - (before.get("@I12@")?.x ?? 0)).toBeCloseTo(120, -1);
    expect((after.get("@I12@")?.y ?? 0) - (before.get("@I12@")?.y ?? 0)).toBeCloseTo(-160 * k * 1.5, -1);
    expect(await text(page)).toContain("0 @DMR_LAYOUT@ _DMR_LAYOUT");
    expect(await opened(page)).toEqual([]);
    const line = await page.locator('.gedcom-fg-line[data-child="@I12@"]').boundingBox();
    const moved = after.get("@I12@");
    expect(Math.abs((line?.y ?? 0) - ((moved?.y ?? 0) + (moved?.height ?? 0)))).toBeLessThan(6);
  });

  test("moves a family's node alone, writing a place for it", async ({ page }) => {
    await mountGraph(page);
    const before = await boxes(page, PEOPLE);
    const k = await zoom(page);
    const at = await centreOf(page, '[data-node="@F3@"] circle');
    await dragFrom(page, at, { x: 0, y: 160 * k });

    const after = await boxes(page, PEOPLE);
    for (const xref of PEOPLE) {
      expect(Math.abs((after.get(xref)?.x ?? NaN) - (before.get(xref)?.x ?? NaN)), xref).toBeLessThan(8 * k + 1);
      expect(Math.abs((after.get(xref)?.y ?? NaN) - (before.get(xref)?.y ?? NaN)), xref).toBeLessThan(8 * k + 1);
    }
    expect(await text(page)).toContain("1 _FAM @F3@");
    expect(await text(page)).not.toContain("_FAM @F1@");
  });

  test("pans with a drag begun on a card while Space is held, and writes nothing", async ({ page }) => {
    await mountGraph(page);
    const before = await body(page, "@I1@").boundingBox();
    const canvas = await page.locator(".gedcom-fg-canvas").boundingBox();
    await page.mouse.move((canvas?.x ?? 0) + 20, (canvas?.y ?? 0) + 20);
    await page.keyboard.down("Space");
    const at = await centreOf(page, '[data-card="@I1@"] .gedcom-fg-card-bg');
    await dragFrom(page, at, { x: 80, y: 30 });
    await page.keyboard.up("Space");

    const after = await body(page, "@I1@").boundingBox();
    expect((after?.x ?? 0) - (before?.x ?? 0)).toBeCloseTo(80, -1);
    expect(await text(page)).not.toContain("_DMR_LAYOUT");
    expect(await opened(page)).toEqual([]);
  });

  test("resets from the menu of the canvas, restoring the text as it was", async ({ page }) => {
    await mountGraph(page);
    const original = await text(page);
    const at = await centreOf(page, '[data-card="@I12@"] .gedcom-fg-card-bg');
    await dragFrom(page, at, { x: 100, y: 0 });
    expect(await text(page)).not.toBe(original);

    const canvas = await page.locator(".gedcom-fg-canvas").boundingBox();
    await page.mouse.click((canvas?.x ?? 0) + 6, (canvas?.y ?? 0) + (canvas?.height ?? 0) - 6, { button: "right" });
    await page.locator(".harness-menu .menu-item", { hasText: "Reset arrangement" }).click();

    expect(await text(page)).toBe(original);
  });

  test("undoes a move at once, though the tab has not yet read its text again", async ({ page }) => {
    await mountGraph(page);
    const original = await text(page);
    const before = await body(page, "@I12@").boundingBox();
    const at = await centreOf(page, '[data-card="@I12@"] .gedcom-fg-card-bg');
    await dragFrom(page, at, { x: 120, y: 0 });
    await page.evaluate(() => window.graph.undo());

    expect(await text(page)).toBe(original);
    await expect.poll(async () => (await body(page, "@I12@").boundingBox())?.x ?? NaN).toBeCloseTo(before?.x ?? 0, -1);
    await page.waitForTimeout(500);
    const after = await body(page, "@I12@").boundingBox();
    expect(Math.abs((after?.x ?? 0) - (before?.x ?? 0))).toBeLessThan(2);
    await page.evaluate(() => window.graph.redo());
    expect(await text(page)).toContain("_DMR_LAYOUT");
  });

  test("writes a keyboard burst before an undo, which then takes the whole burst back", async ({ page }) => {
    await mountGraph(page);
    const original = await text(page);
    await card(page, "@I12@").focus();
    for (let at = 0; at < 3; at += 1) {
      await page.keyboard.press("ArrowRight");
    }
    await page.evaluate(() => window.graph.undo());
    await page.waitForTimeout(1200);

    expect(await text(page)).toBe(original);
    await page.evaluate(() => window.graph.redo());
    expect(await text(page)).toContain("_DMR_LAYOUT");
  });

  test("moves a card by the arrow keys, ten of them one unit, keeping the focus and telling the reader", async ({ page }) => {
    await mountGraph(page);
    const before = await body(page, "@I12@").boundingBox();
    const k = await zoom(page);
    await card(page, "@I12@").focus();
    for (let at = 0; at < 10; at += 1) {
      await page.keyboard.press("ArrowRight");
    }
    await expect.poll(() => text(page)).toContain("_DMR_LAYOUT");
    await expect(page.locator(".gedcom-fg-live")).toContainText("Irène");
    await expect(page.locator(".gedcom-fg-live")).not.toContainText(/\d/u);

    const after = await body(page, "@I12@").boundingBox();
    expect((after?.x ?? 0) - (before?.x ?? 0)).toBeCloseTo(160 * k, -1);
    await expect(card(page, "@I12@")).toBeFocused();
    await page.keyboard.press("Shift+ArrowDown");
    await expect.poll(async () => ((await body(page, "@I12@").boundingBox())?.y ?? 0) - (before?.y ?? 0)).toBeCloseTo(160 * k, -1);
  });

  test("puts a node back between its spouses from its menu", async ({ page }) => {
    await mountGraph(page);
    await dragFrom(page, await centreOf(page, '[data-node="@F3@"] circle'), { x: 0, y: 60 });
    expect(await text(page)).toContain("1 _FAM @F3@");
    const moved = await centreOf(page, '[data-node="@F3@"] circle');
    await page.mouse.click(moved.x, moved.y, { button: "right" });
    await page.locator(".harness-menu .menu-item", { hasText: "Put the node back" }).click();

    expect(await text(page)).not.toContain("_FAM");
    expect(await text(page)).toContain("_DMR_LAYOUT");
  });

  for (const direction of ["LR", "RL"] as const) {
    test(`leaves at least the automatic layout's gap between generations in a graph drawn ${direction}, and writes a drop where it shows`, async ({ page }) => {
      await mountGraph(page, { direction });
      const k = await zoom(page);
      const at = await centreOf(page, '[data-card="@I12@"] .gedcom-fg-card-bg');
      await dragFrom(page, at, { x: 0, y: 40 });
      await expect.poll(() => text(page)).toContain("_DMR_LAYOUT");
      const [pierre, marie, irene] = await Promise.all(["@I2@", "@I1@", "@I12@"].map((xref) => body(page, xref).boundingBox()));
      expect(Math.abs((irene?.x ?? 0) - (pierre?.x ?? 0)) - (pierre?.width ?? 0)).toBeGreaterThanOrEqual((84 - 10.4) * k - 1);
      expect(Math.abs((marie?.x ?? 0) - (pierre?.x ?? 0))).toBeLessThan(1);

      const before = await body(page, "@I12@").boundingBox();
      await dragFrom(page, await centreOf(page, '[data-card="@I12@"] .gedcom-fg-card-bg'), { x: 208 * k, y: 0 });
      const after = await body(page, "@I12@").boundingBox();
      expect(Math.abs((after?.x ?? 0) - (before?.x ?? 0)) / k).toBeCloseTo(208, 0);
      const written = await text(page);
      await page.evaluate(() => window.graph.turn("TB"));
      await page.waitForTimeout(700);
      expect(await text(page)).toBe(written);
    });
  }

  test("pans with the middle button, from a card as well", async ({ page }) => {
    await mountGraph(page);
    const before = await body(page, "@I1@").boundingBox();
    const at = await centreOf(page, '[data-card="@I1@"] .gedcom-fg-card-bg');
    await page.mouse.move(at.x, at.y);
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(at.x + 70, at.y + 30, { steps: 5 });
    await page.mouse.up({ button: "middle" });

    const after = await body(page, "@I1@").boundingBox();
    expect((after?.x ?? 0) - (before?.x ?? 0)).toBeCloseTo(70, -1);
    expect(await text(page)).not.toContain("_DMR_LAYOUT");
  });

  test("puts a card back on Escape before it is let go", async ({ page }) => {
    await mountGraph(page);
    const original = await text(page);
    const before = await body(page, "@I12@").boundingBox();
    const at = await centreOf(page, '[data-card="@I12@"] .gedcom-fg-card-bg');
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x + 150, at.y, { steps: 5 });
    await page.keyboard.press("Escape");
    await page.mouse.up();

    const after = await body(page, "@I12@").boundingBox();
    expect(Math.abs((after?.x ?? 0) - (before?.x ?? 0))).toBeLessThan(1);
    expect(await text(page)).toBe(original);
  });

  test("does not blink the dimmed cards when a drop is drawn again, as the tab does a moment later", async ({ page }) => {
    await mountGraph(page);
    const target = card(page, "@I12@");
    const box = await target.locator(".gedcom-fg-card-bg").boundingBox();
    const at = { x: (box?.x ?? 0) + (box?.width ?? 0) / 2, y: (box?.y ?? 0) + (box?.height ?? 0) / 2 };
    await page.mouse.move(at.x, at.y);
    await page.waitForTimeout(400);
    await expect(page.locator(".gedcom-fg-svg")).toHaveClass(/has-hl/u);
    await page.mouse.down();
    await page.mouse.move(at.x + 60, at.y + 30, { steps: 6 });
    await page.evaluate(() => {
      const found = { brightest: 0, lit: true, frames: 0 };
      (window as unknown as { blink: typeof found }).blink = found;
      const started = performance.now();
      const sample = (): void => {
        const svg = document.querySelector(".gedcom-fg-svg");
        found.lit = found.lit && (svg?.classList.contains("has-hl") ?? false);
        for (const one of document.querySelectorAll(".gedcom-fg-person:not(.is-on)")) {
          found.brightest = Math.max(found.brightest, Number(getComputedStyle(one).opacity));
        }
        found.frames += 1;
        if (performance.now() - started < 1400) {
          requestAnimationFrame(sample);
        }
      };
      requestAnimationFrame(sample);
    });
    await page.mouse.up();
    await page.waitForTimeout(350);
    await page.evaluate(() => window.graph.setText(window.graph.text()));
    await page.waitForTimeout(350);
    await page.evaluate(() => window.graph.setText(window.graph.text()));
    await page.waitForTimeout(800);

    const found = await page.evaluate(() => (window as unknown as { blink: { brightest: number; lit: boolean; frames: number } }).blink);
    expect(found.frames).toBeGreaterThan(30);
    expect(found.lit).toBe(true);
    expect(found.brightest).toBeLessThan(0.3);
  });

  test("turns the arranged graph without writing, the picture turned, distances along a row kept and those across the generations widened by 208/160", async ({ page }) => {
    await mountGraph(page);
    const at = await centreOf(page, '[data-card="@I12@"] .gedcom-fg-card-bg');
    await dragFrom(page, at, { x: 200, y: 0 });
    const written = await text(page);
    const offset = async (): Promise<{ x: number; y: number }> => {
      const [a, b] = await Promise.all([body(page, "@I12@").boundingBox(), body(page, "@I2@").boundingBox()]);
      return { x: ((a?.x ?? 0) + (a?.width ?? 0) / 2 - (b?.x ?? 0) - (b?.width ?? 0) / 2) / (await zoom(page)), y: ((a?.y ?? 0) + (a?.height ?? 0) / 2 - (b?.y ?? 0) - (b?.height ?? 0) / 2) / (await zoom(page)) };
    };
    const straight = await offset();
    await page.evaluate(() => window.graph.turn("LR"));
    await page.waitForTimeout(700);
    const turned = await offset();

    expect(await text(page)).toBe(written);
    expect(Math.abs(turned.x - (straight.y * 208) / 160)).toBeLessThan(1);
    expect(Math.abs(turned.y - straight.x)).toBeLessThan(1);
  });
});

test.describe("the graph of a file on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("fits the screen's width, with the title hidden and no legend", async ({ page }) => {
    await mountGraph(page, { phone: true });

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    ).toBe(true);
    await expect(page.locator(".gedcom-fg-head, .gedcom-fg-title, .gedcom-fg-tools")).toHaveCount(0);
    await expect(page.locator('[class*="legend"]')).toHaveCount(0);
    expect(await page.locator(".gedcom-fg-canvas").evaluate((canvas) => getComputedStyle(canvas).touchAction)).toBe(
      "none",
    );
  });

  test("lights Marie's family on the first touch and opens her on the second", async ({ page }) => {
    await mountGraph(page, { phone: true, around: "@I1@" });
    const at = await centreOf(page, '[data-card="@I1@"] .gedcom-fg-card-bg');
    await page.touchscreen.tap(at.x - 20, at.y);

    await expect(person(page, "@I1@")).toHaveClass(/is-hl/);
    await expect(person(page, "@I1@")).toHaveClass(/is-armed/);
    expect(await opened(page)).toEqual([]);
    await page.touchscreen.tap(at.x - 20, at.y);
    expect(await opened(page)).toEqual(["@I1@"]);
  });

  test("takes a touch where the branch of a card not yet lit would be for the card", async ({ page }) => {
    await mountGraph(page, { phone: true, around: "@I1@" });
    const pill = await page.locator('[data-branch="@I1@"] rect').boundingBox();
    const at = { x: (pill?.x ?? 0) + (pill?.width ?? 0) / 2, y: (pill?.y ?? 0) + (pill?.height ?? 0) / 2 };
    await page.touchscreen.tap(at.x, at.y);

    await expect(person(page, "@I1@")).toHaveClass(/is-armed/);
    await expect(page.locator(".gedcom-fg-scope")).toBeHidden();
    await page.touchscreen.tap(at.x, at.y);
    await expect(page.locator(".gedcom-fg-scope")).toContainText("Branch of Marie Skłodowska-Curie");
  });

  test("shows a touched family node, with the way to the family's page", async ({ page }) => {
    await mountGraph(page, { phone: true, around: "@I1@" });
    const at = await centreOf(page, '[data-node="@F3@"] circle');
    await page.touchscreen.tap(at.x, at.y);

    await expect(page.locator(".gedcom-fg-pop.is-shown")).toContainText("Married 26 JUL 1895");
    const button = await page.locator(".gedcom-fg-pop-open").boundingBox();
    expect((button?.y ?? Infinity) + (button?.height ?? 0)).toBeLessThanOrEqual(844);
    await page.locator(".gedcom-fg-pop-open").tap();
    expect(await opened(page)).toEqual(["@F3@"]);
  });

  test("zooms with a pinch begun on a card, and opens nothing", async ({ page }) => {
    await mountGraph(page, { phone: true, around: "@I1@" });
    const at = await centreOf(page, '[data-card="@I1@"] .gedcom-fg-card-bg');
    const before = await zoom(page);
    const touch = await page.context().newCDPSession(page);
    const points = (spread: number) => [
      { x: at.x - spread, y: at.y, id: 1 },
      { x: at.x + spread, y: at.y, id: 2 },
    ];
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(20) });
    for (const spread of [30, 45, 60]) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(spread) });
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

    await expect.poll(() => zoom(page)).toBeCloseTo(before * 3, 1);
    expect(await opened(page)).toEqual([]);
    expect(await page.evaluate(() => window.scrollX + window.scrollY)).toBe(0);
  });
});

test.describe("selecting several cards in the graph of a file", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  const grouped = (page: Page) => page.locator(".gedcom-fg-person.is-grouped");

  async function click(page: Page, xref: string, modifiers: ("Shift" | "ControlOrMeta")[]): Promise<void> {
    await card(page, xref).click({ modifiers, position: { x: 8, y: 8 } });
  }

  test("adds cards on Shift and on Mod and a click, and opens no record", async ({ page }) => {
    await mountGraph(page);
    await click(page, "@I2@", ["Shift"]);
    await click(page, "@I12@", ["ControlOrMeta"]);

    await expect(grouped(page)).toHaveCount(2);
    await expect(page.locator(".gedcom-fg-group")).toContainText("2 selected");
    expect(await opened(page)).toEqual([]);
    await click(page, "@I12@", ["Shift"]);
    await expect(grouped(page)).toHaveCount(1);
    await card(page, "@I9@").click();
    await expect(grouped(page)).toHaveCount(0);
    expect(await opened(page)).toEqual(["@I9@"]);
  });

  test("draws a marquee with Shift from the background and selects the cards it touches", async ({ page }) => {
    await mountGraph(page);
    const canvas = await page.locator(".gedcom-fg-canvas").boundingBox();
    const marie = await body(page, "@I1@").boundingBox();
    const pierre = await body(page, "@I2@").boundingBox();
    const from = { x: (pierre?.x ?? 0) - 12, y: (pierre?.y ?? 0) - 12 };
    const to = { x: (marie?.x ?? 0) + (marie?.width ?? 0) + 12, y: (marie?.y ?? 0) + (marie?.height ?? 0) + 12 };
    expect(from.x).toBeGreaterThan(canvas?.x ?? 0);
    const view = await page.evaluate(() => window.graph.board?.view());
    await page.keyboard.down("Shift");
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await expect(page.locator(".gedcom-fg-marquee")).toBeVisible();
    await page.mouse.up();
    await page.keyboard.up("Shift");

    await expect(grouped(page)).toHaveCount(2);
    await expect(page.locator('.gedcom-fg-person.is-grouped[data-p="@I1@"], .gedcom-fg-person.is-grouped[data-p="@I2@"]')).toHaveCount(2);
    expect(await page.evaluate(() => window.graph.board?.view())).toEqual(view);
    expect(await text(page)).not.toContain("_DMR_LAYOUT");
  });

  test("keeps the count above the navbar's room on a mobile layout", async ({ page }) => {
    await mountGraph(page, { phone: true });
    await page.evaluate(() => document.documentElement.style.setProperty("--navbar-height", "60px"));
    await click(page, "@I2@", ["Shift"]);
    await click(page, "@I12@", ["Shift"]);
    const bar = await page.locator(".gedcom-fg-group").boundingBox();
    const canvas = await page.locator(".gedcom-fg-canvas").boundingBox();
    const view = page.viewportSize();

    expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeLessThanOrEqual((canvas?.y ?? 0) + (canvas?.height ?? 0));
    expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeLessThanOrEqual((view?.height ?? 0) - 60 + 1);
  });

  test("ends a marquee let go outside the graph there, selecting what it touched and nothing on the way back", async ({ page }) => {
    await page.setViewportSize({ width: 700, height: 500 });
    await mountGraph(page);
    const pierre = await body(page, "@I2@").boundingBox();
    const from = { x: Math.max((pierre?.x ?? 0) - 10, 2), y: Math.max((pierre?.y ?? 0) - 10, 2) };
    await page.keyboard.down("Shift");
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(400, (pierre?.y ?? 0) + (pierre?.height ?? 0) + 10, { steps: 4 });
    await page.mouse.move(900, (pierre?.y ?? 0) + (pierre?.height ?? 0) + 10, { steps: 4 });
    await page.mouse.up();
    await page.keyboard.up("Shift");

    await expect(page.locator(".gedcom-fg-marquee")).toHaveCount(0);
    const selected = await grouped(page).count();
    expect(selected).toBeGreaterThan(0);
    expect(selected).toBeLessThan(17);
    await page.mouse.move(300, 300, { steps: 3 });
    await page.mouse.move(120, 200, { steps: 3 });
    await expect(page.locator(".gedcom-fg-marquee")).toHaveCount(0);
    expect(await grouped(page).count()).toBe(selected);
  });

  test("moves the group by one offset, writes only its cards, and one undo puts all back", async ({ page }) => {
    await mountGraph(page);
    const k = await zoom(page);
    await dragFrom(page, await centreOf(page, '[data-card="@I9@"] .gedcom-fg-card-bg'), { x: 30, y: 0 });
    await expect.poll(() => text(page)).toContain("_DMR_LAYOUT");
    const arranged = await text(page);
    const before = await boxes(page, PEOPLE);
    await click(page, "@I2@", ["Shift"]);
    await click(page, "@I12@", ["Shift"]);
    await click(page, "@I9@", ["Shift"]);
    await dragFrom(page, await centreOf(page, '[data-card="@I12@"] .gedcom-fg-card-bg'), { x: 140, y: 60 });

    const after = await boxes(page, PEOPLE);
    for (const xref of ["@I2@", "@I12@", "@I9@"]) {
      expect(Math.abs((after.get(xref)?.x ?? 0) - (before.get(xref)?.x ?? 0) - 140), xref).toBeLessThan(8 * k + 1);
      expect(Math.abs((after.get(xref)?.y ?? 0) - (before.get(xref)?.y ?? 0) - 60), xref).toBeLessThan(8 * k + 1);
    }
    for (const xref of ["@I1@", "@I17@", "@I8@"]) {
      expect(Math.abs((after.get(xref)?.x ?? NaN) - (before.get(xref)?.x ?? NaN)), xref).toBeLessThan(1);
    }
    const changed = (await text(page)).split("\n").filter((line, at) => line !== arranged.split("\n")[at]);
    expect(changed).toHaveLength(3);
    await expect(page.locator(".gedcom-fg-live")).toHaveText("3 cards moved");
    await expect(grouped(page)).toHaveCount(3);

    const moved = await text(page);
    await page.evaluate(() => window.graph.undo());
    expect(await text(page)).toBe(arranged);
    await page.evaluate(() => window.graph.redo());
    expect(await text(page)).toBe(moved);
  });

  test("puts the whole group back on Escape during the drag", async ({ page }) => {
    await mountGraph(page);
    const original = await text(page);
    const before = await boxes(page, PEOPLE);
    await click(page, "@I2@", ["Shift"]);
    await click(page, "@I12@", ["Shift"]);
    const at = await centreOf(page, '[data-card="@I12@"] .gedcom-fg-card-bg');
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x + 150, at.y + 40, { steps: 5 });
    await page.keyboard.press("Escape");
    await page.mouse.up();

    const after = await boxes(page, PEOPLE);
    for (const xref of PEOPLE) {
      expect(Math.abs((after.get(xref)?.x ?? NaN) - (before.get(xref)?.x ?? NaN)), xref).toBeLessThan(2);
    }
    expect(await text(page)).toBe(original);
    await expect(grouped(page)).toHaveCount(2);
  });

  test("moves the group by the arrow keys, written once", async ({ page }) => {
    await mountGraph(page);
    await click(page, "@I2@", ["Shift"]);
    await click(page, "@I12@", ["Shift"]);
    const before = await boxes(page, ["@I2@", "@I12@", "@I1@"]);
    const k = await zoom(page);
    await card(page, "@I12@").focus();
    for (let at = 0; at < 10; at += 1) {
      await page.keyboard.press("ArrowRight");
    }
    await expect.poll(() => text(page)).toContain("_DMR_LAYOUT");
    await expect(page.locator(".gedcom-fg-live")).toHaveText("2 cards moved");
    const after = await boxes(page, ["@I2@", "@I12@", "@I1@"]);
    expect(Math.abs((after.get("@I2@")?.x ?? 0) - (before.get("@I2@")?.x ?? 0) - 160 * k)).toBeLessThan(8 * k + 2);
    expect(Math.abs((after.get("@I12@")?.x ?? 0) - (before.get("@I12@")?.x ?? 0) - 160 * k)).toBeLessThan(8 * k + 2);
    expect(Math.abs((after.get("@I1@")?.x ?? 0) - (before.get("@I1@")?.x ?? 0))).toBeLessThan(8 * k + 1);
  });
});

test.describe("moving cards on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  async function swipe(page: Page, from: { x: number; y: number }, by: { x: number; y: number }): Promise<void> {
    const touch = await page.context().newCDPSession(page);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from.x, y: from.y, id: 1 }] });
    for (const step of [0.3, 0.6, 1]) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x + by.x * step, y: from.y + by.y * step, id: 1 }] });
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }

  test("selects nothing with a modifier on a touch, where one finger still moves a card", async ({ page }) => {
    await mountGraph(page, { phone: true, around: "@I1@" });
    await card(page, "@I1@").tap({ modifiers: ["Shift"] });
    await expect(page.locator(".gedcom-fg-person.is-grouped")).toHaveCount(0);
    await card(page, "@I1@").tap({ modifiers: ["ControlOrMeta"] });
    await expect(page.locator(".gedcom-fg-person.is-grouped")).toHaveCount(0);
  });

  test("moves a card with one finger on it, and the graph with one finger on the background", async ({ page }) => {
    await mountGraph(page, { phone: true, around: "@I1@" });
    const marie = await body(page, "@I1@").boundingBox();
    const pierre = await body(page, "@I2@").boundingBox();
    const at = await centreOf(page, '[data-card="@I1@"] .gedcom-fg-card-bg');
    await swipe(page, at, { x: 0, y: 60 });

    await expect.poll(() => text(page)).toContain("_DMR_LAYOUT");
    const movedMarie = await body(page, "@I1@").boundingBox();
    const samePierre = await body(page, "@I2@").boundingBox();
    expect((movedMarie?.y ?? 0) - (marie?.y ?? 0)).toBeCloseTo(60, -1);
    expect(Math.abs((samePierre?.y ?? 0) - (pierre?.y ?? 0))).toBeLessThan(8 * 0.5 + 1);

    const written = await text(page);
    const before = await body(page, "@I2@").boundingBox();
    const canvas = await page.locator(".gedcom-fg-canvas").boundingBox();
    await swipe(page, { x: (canvas?.x ?? 0) + 6, y: (canvas?.y ?? 0) + (canvas?.height ?? 0) - 6 }, { x: 0, y: -50 });
    const after = await body(page, "@I2@").boundingBox();

    expect(await text(page)).toBe(written);
    expect((after?.y ?? 0) - (before?.y ?? 0)).toBeCloseTo(-50, -1);
  });
});

test.describe("the menu of a long press on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("opens when the finger is lifted and chooses nothing, then resets from a tap on its item", async ({ page }) => {
    await mountGraph(page, { phone: true, around: "@I1@" });
    const touch = await page.context().newCDPSession(page);
    const at = await centreOf(page, '[data-card="@I1@"] .gedcom-fg-card-bg');
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: at.x, y: at.y, id: 1 }] });
    for (const step of [0.3, 0.6, 1]) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: at.x, y: at.y + 50 * step, id: 1 }] });
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => text(page)).toContain("_DMR_LAYOUT");
    const arranged = await text(page);

    const card = await centreOf(page, '[data-card="@I1@"] .gedcom-fg-card-bg');
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: card.x, y: card.y, id: 1 }] });
    await page.waitForTimeout(650);
    await expect(page.locator(".harness-menu")).toHaveCount(0);
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

    await expect(page.locator(".harness-menu .menu-item", { hasText: "Reset arrangement" })).toBeVisible();
    await page.waitForTimeout(400);
    expect(await text(page)).toBe(arranged);
    expect(await opened(page)).toEqual([]);
    await page.locator(".harness-menu .menu-item", { hasText: "Reset arrangement" }).tap();
    await expect.poll(() => text(page)).not.toContain("_DMR_LAYOUT");
  });
});

test.describe("the graph of a file of 10 000 people", () => {
  for (const [name, doc] of [
    ["generated", () => generated(10_000)],
    ["tangled", () => tangled(10_000)],
  ] as const) {
    test(`lays out the ${name} file within its budget, and draws only what is near the view`, async ({ page }) => {
      test.setTimeout(60_000);
      await page.setViewportSize({ width: 1400, height: 900 });
      const took = await mountGraph(page, { doc: doc(), whole: true });

      expect(took).toBeLessThan(3_000);
      await expect(page.locator(".gedcom-fg-scope")).toBeHidden();
      expect(await page.locator(".gedcom-fg-person").count()).toBeLessThan(300);
      const outside = await page.evaluate(() => {
        const window_ = window.graph.board?.windowOf();
        if (!window_) {
          return -1;
        }
        const width = window_.right - window_.left;
        const height = window_.bottom - window_.top;
        return [...document.querySelectorAll(".gedcom-fg-person")].filter((card) => {
          const [x = NaN, y = NaN] = (card.getAttribute("transform")?.match(/-?[\d.]+/g) ?? []).map(Number);
          return x + 168 < window_.left - width || x > window_.right + width || y + 46 < window_.top - height || y > window_.bottom + height;
        }).length;
      });
      expect(outside).toBe(0);

      const target = page.locator("[data-card]").nth(10);
      const hover = await target.evaluate((element) => {
        const started = performance.now();
        element.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" }));
        return performance.now() - started;
      });
      expect(hover).toBeLessThan(50);

      const changed = await page.evaluate(async () => {
        const xref = document.querySelector("[data-card]")?.getAttribute("data-card") ?? "";
        const started = performance.now();
        document.querySelector(`[data-branch="${xref}"]`)?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
        const took = performance.now() - started;
        return { took, animations: document.getAnimations().length, ghosts: document.querySelectorAll(".gedcom-fg-person[inert]").length };
      });
      expect(changed.took).toBeLessThan(2_000);
      expect(changed.animations).toBeLessThan(1_000);
      expect(changed.ghosts).toBeLessThanOrEqual(400);
      await expect.poll(() => page.evaluate(() => document.getAnimations().length), { timeout: 5_000 }).toBe(0);
      await expect(page.locator(".gedcom-fg-person[inert]")).toHaveCount(0);
      await page.locator(".gedcom-fg-whole").click();

      await page.locator(".gedcom-fg-fit").click();
      await page.waitForTimeout(100);
      expect(await zoom(page)).toBe(0.05);
      expect(await page.locator(".gedcom-fg-view *").count()).toBeLessThan(6_000);
    });
  }
});

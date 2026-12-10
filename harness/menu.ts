import type { MenuChoice } from "../src/desk/dom";
import { stubSetIcon } from "./icons";

/** Obsidian's `Menu`, as far as a spec needs it: a list of buttons under `at`, gone once one is chosen. */
export function stubMenu(choices: MenuChoice[], at: HTMLElement | { x: number; y: number }): void {
  const owner = "ownerDocument" in at ? at.ownerDocument : document;
  owner.querySelector(".harness-menu")?.remove();
  const menu = owner.body.createDiv({ cls: "menu harness-menu gedcom-harness-anchored", attr: { role: "menu" } });
  const [left, top] = "getBoundingClientRect" in at ? [at.getBoundingClientRect().left, at.getBoundingClientRect().bottom] : [at.x, at.y];
  menu.setCssProps({ left: `${left}px`, top: `${top}px` });
  for (const { title, icon, checked, run } of choices) {
    const item = menu.createEl("button", {
      cls: "menu-item",
      attr: { type: "button", role: "menuitemradio", "aria-checked": String(checked) },
    });
    stubSetIcon(item.createSpan({ cls: "menu-item-icon" }), icon);
    item.createSpan({ cls: "menu-item-title", text: title });
    item.addEventListener("click", () => {
      menu.remove();
      run();
    });
  }
}

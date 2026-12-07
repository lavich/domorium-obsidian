import type { MenuChoice } from "../src/desk/dom";
import { stubSetIcon } from "./icons";

/** Obsidian's `Menu`, as far as a spec needs it: a list of buttons under `at`, gone once one is chosen. */
export function stubMenu(choices: MenuChoice[], at: HTMLElement): void {
  const owner = at.ownerDocument;
  owner.querySelector(".harness-menu")?.remove();
  const menu = owner.body.createDiv({ cls: "menu harness-menu gedcom-harness-anchored", attr: { role: "menu" } });
  const box = at.getBoundingClientRect();
  menu.setCssProps({ left: `${box.left}px`, top: `${box.bottom}px` });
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

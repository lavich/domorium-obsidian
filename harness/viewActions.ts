import type { AddAction } from "../src/editor/historyControls";
import { stubSetIcon } from "./icons";

/** Obsidian's `addAction`: each action goes to the left of the ones already there. */
export function addActionTo(container: HTMLElement): AddAction {
  return (icon, title, run) => {
    const action = createEl("button", { cls: ["clickable-icon", "view-action"], attr: { type: "button", "aria-label": title } });
    stubSetIcon(action, icon);
    action.addEventListener("click", run);
    container.prepend(action);
    return action;
  };
}

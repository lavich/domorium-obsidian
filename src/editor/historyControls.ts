import { t } from "../i18n";

export type AddAction = (icon: string, title: string, run: () => void) => HTMLElement;

/** The tab's Undo and Redo actions and the region that says what they did. */
export class HistoryControls {
  private readonly undoAction: HTMLElement;
  private readonly redoAction: HTMLElement;

  constructor(
    addAction: AddAction,
    private readonly live: HTMLElement,
    run: { undo(): void; redo(): void },
  ) {
    // Each action is added to the left of the last, so Redo comes first to stand right of Undo.
    this.redoAction = HistoryControls.action(addAction, "redo-2", t("history.redo"), () => run.redo());
    this.undoAction = HistoryControls.action(addAction, "undo-2", t("history.undo"), () => run.undo());
    live.addClass("gedcom-visually-hidden");
    live.setAttribute("aria-live", "polite");
    live.setAttribute("role", "status");
  }

  private static action(addAction: AddAction, icon: string, title: string, run: () => void): HTMLElement {
    const action = addAction(icon, title, run);
    action.addClass("gedcom-history-action");
    action.setAttribute("role", "button");
    action.setAttribute("data-tooltip-position", "bottom");
    return action;
  }

  sync(canUndo: boolean, canRedo: boolean): void {
    for (const [action, enabled] of [
      [this.undoAction, canUndo],
      [this.redoAction, canRedo],
    ] as const) {
      action.toggleClass("is-disabled", !enabled);
      action.setAttribute("aria-disabled", String(!enabled));
    }
  }

  /** Runs one step of the history and says so; where the step removed the focused element, the focus goes to `fallback`. */
  step(run: () => boolean, redo: boolean, fallback: () => HTMLElement): boolean {
    const doc = this.live.ownerDocument;
    const focused = doc.activeElement;
    if (!run()) {
      return false;
    }
    if (focused !== null && !focused.isConnected && (doc.activeElement === null || doc.activeElement === doc.body)) {
      fallback().focus();
    }
    // A status that is set to the text it already holds is not read out again.
    this.live.setText("");
    const said = t(redo ? "history.redone" : "history.undone");
    doc.defaultView?.setTimeout(() => this.live.setText(said), 50);
    return true;
  }
}

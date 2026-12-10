import { historyField, redo, redoDepth, undo, undoDepth } from "@codemirror/commands";
import {
  EditorState,
  Transaction,
  type EditorStateConfig,
  type TransactionSpec,
} from "@codemirror/state";

import type { KeyModifier } from "./searchKeys";

export interface HistoryTarget {
  state: EditorState;
  dispatch(transaction: Transaction): void;
}

export const undoIn = (target: HistoryTarget): boolean => undo(target);
export const redoIn = (target: HistoryTarget): boolean => redo(target);
export const canUndo = (state: EditorState): boolean => undoDepth(state) > 0;
export const canRedo = (state: EditorState): boolean => redoDepth(state) > 0;

const TEXT_INPUTS = new Set(["", "text", "search", "url", "email", "tel", "password", "number"]);

export function isTextTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element || typeof element.tagName !== "string") {
    return false;
  }
  const tag = element.tagName.toLowerCase();
  if (tag === "textarea") {
    return !(element as HTMLTextAreaElement).readOnly;
  }
  if (tag === "input") {
    const input = element as HTMLInputElement;
    return !input.readOnly && TEXT_INPUTS.has(input.getAttribute("type")?.toLowerCase() ?? "");
  }
  return element.isContentEditable;
}

/**
 * A field of the record card holds the file's value until the reader types, so
 * only a changed one keeps the keys; any other text field — a search, a filter —
 * never writes to the file, and its own undo is the only one it can mean.
 */
function ownsKeys(target: EventTarget | null): boolean {
  if (!isTextTarget(target)) {
    return false;
  }
  const field = (target as HTMLElement).closest(".gedcom-field");
  return field === null || field.classList.contains("is-changed");
}

export interface HistoryKeyContext<Tab> {
  /** The tab the key would act on: the active one, or the one the card follows. */
  tab: Tab | null;
  /** Source mode with the key reaching the tab itself: the editor's own keymap answers there. */
  inSource: boolean;
  target: EventTarget | null;
}

/** The tab to undo or redo in, or null to let the key through. */
export function historyKeyTab<Tab>({ tab, inSource, target }: HistoryKeyContext<Tab>): Tab | null {
  return tab === null || inSource || ownsKeys(target) ? null : tab;
}

export interface HistoryKey {
  modifiers: KeyModifier[];
  key: string;
  redo: boolean;
}

export function historyKeys(mac: boolean): HistoryKey[] {
  return [
    { modifiers: ["Mod"], key: "z", redo: false },
    { modifiers: ["Mod", "Shift"], key: "z", redo: true },
    { modifiers: ["Mod", "Shift"], key: "Z", redo: true },
    ...(mac ? [] : [{ modifiers: ["Ctrl"] as KeyModifier[], key: "y", redo: true }]),
  ];
}

export interface TextChange {
  from: number;
  to: number;
  insert: string;
}

const outside = Transaction.addToHistory.of(false);

/** The span that differs between two texts, so a reload leaves the reader's steps outside it undoable. */
export function smallestChange(before: string, after: string): TextChange | null {
  if (before === after) {
    return null;
  }
  const shorter = Math.min(before.length, after.length);
  let start = 0;
  while (start < shorter && before.charCodeAt(start) === after.charCodeAt(start)) {
    start += 1;
  }
  let end = 0;
  while (
    end < shorter - start &&
    before.charCodeAt(before.length - 1 - end) === after.charCodeAt(after.length - 1 - end)
  ) {
    end += 1;
  }
  return { from: start, to: before.length - end, insert: after.slice(start, after.length - end) };
}

/**
 * A reload from disk as the span it changed, kept out of the history: a whole
 * replace, even unrecorded, would leave none of the reader's steps to map
 * through it.
 */
export function reloadSpec(state: EditorState, data: string): TransactionSpec | null {
  const after = state.toText(data);
  const change = smallestChange(state.doc.toString(), after.toString());
  if (!change) {
    return null;
  }
  const insert = after.slice(change.from, change.from + change.insert.length);
  return { changes: { from: change.from, to: change.to, insert }, annotations: outside };
}

/** The same target, with every change it dispatches kept out of the history. */
export function outsideHistory(target: {
  state: EditorState;
  dispatch(spec: TransactionSpec): void;
}): { readonly state: EditorState; dispatch(spec: TransactionSpec): void } {
  return {
    get state() {
      return target.state;
    },
    dispatch: (spec) => {
      target.dispatch({ ...spec, annotations: outside });
    },
  };
}

/** A fresh state over the same text, selection and history. */
export function rebuildKeepingHistory(state: EditorState, config: EditorStateConfig): EditorState {
  return EditorState.fromJSON(state.toJSON({ history: historyField }), config, { history: historyField });
}

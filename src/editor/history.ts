import { historyField, redo, redoDepth, undo, undoDepth } from "@codemirror/commands";
import {
  EditorState,
  StateField,
  Transaction,
  type ChangeSpec,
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

interface Span {
  from: number;
  to: number;
}

function merged(spans: Span[]): Span[] {
  const sorted = [...spans].sort((a, b) => a.from - b.from);
  const out: Span[] = [];
  for (const span of sorted) {
    const last = out[out.length - 1];
    if (last && span.from <= last.to) {
      last.to = Math.max(last.to, span.to);
    } else {
      out.push({ ...span });
    }
  }
  return out;
}

/**
 * Where the reader's own steps changed the text. CodeMirror maps a step through
 * a change kept out of the history; where that change rewrote what the step
 * wrote, the mapped step no longer fits and its undo glues old and new text
 * together — so such a change has to drop the history instead.
 */
export const readerSteps = StateField.define<readonly Span[]>({
  create: () => [],
  update(spans, transaction) {
    if (!transaction.docChanged) {
      return spans;
    }
    const { changes } = transaction;
    const mapped = spans.map(({ from, to }) => ({ from: changes.mapPos(from, -1), to: changes.mapPos(to, 1) }));
    if (transaction.annotation(Transaction.addToHistory) === false) {
      return mapped;
    }
    changes.iterChangedRanges((_fromA, _toA, from, to) => {
      mapped.push({ from, to });
    });
    return merged(mapped);
  },
});

function overlaps(fromA: number, toA: number, span: Span): boolean {
  if (Math.max(fromA, span.from) < Math.min(toA, span.to)) {
    return true;
  }
  return fromA === toA ? span.from < fromA && fromA < span.to : span.from === span.to && fromA < span.from && span.from < toA;
}

/** Whether `changes`, about to be made outside the history, rewrite text one of the reader's steps wrote. */
export function rewritesReaderSteps(state: EditorState, changes: ChangeSpec): boolean {
  const spans = state.field(readerSteps, false) ?? [];
  let rewrites = false;
  state.changes(changes).iterChangedRanges((fromA, toA) => {
    rewrites ||= spans.some((span) => overlaps(fromA, toA, span));
  });
  return rewrites;
}

/** A reload whose text differs from the tab's only in its line breaks, which the state's own separator hides from a diff. */
export const DIFFERENT_BREAKS = Symbol("different line breaks");

export interface ReloadSpec extends TransactionSpec {
  changes: ChangeSpec;
}

/**
 * A reload from disk as the span it changed, kept out of the history: a whole
 * replace, even unrecorded, would leave none of the reader's steps to map
 * through it.
 */
export function reloadSpec(state: EditorState, data: string): ReloadSpec | typeof DIFFERENT_BREAKS | null {
  const after = state.toText(data);
  const change = smallestChange(state.doc.toString(), after.toString());
  if (!change) {
    return data === state.sliceDoc() ? null : DIFFERENT_BREAKS;
  }
  const insert = after.slice(change.from, change.from + change.insert.length);
  return { changes: { from: change.from, to: change.to, insert }, annotations: outside };
}

/** The same target, with every change it dispatches kept out of the history; `rewrote` hears of one that rewrites a step of the reader's. */
export function outsideHistory(
  target: { state: EditorState; dispatch(spec: TransactionSpec): void },
  rewrote: () => void,
): { readonly state: EditorState; dispatch(spec: TransactionSpec): void } {
  return {
    get state() {
      return target.state;
    },
    dispatch: (spec) => {
      if (spec.changes !== undefined && rewritesReaderSteps(target.state, spec.changes)) {
        rewrote();
      }
      target.dispatch({ ...spec, annotations: [outside, ...[spec.annotations ?? []].flat()] });
    },
  };
}

/** A fresh state over the same text, selection and history. */
export function rebuildKeepingHistory(state: EditorState, config: EditorStateConfig): EditorState {
  return EditorState.fromJSON(state.toJSON({ history: historyField }), config, { history: historyField });
}

import { arrangementEdit, readArrangement, resetEdit } from "../src/desk/arrangement";
import type { BranchScope } from "../src/desk/branchScope";
import { fileTimelineOf, initialFocus } from "../src/desk/fileTimeline";
import type { Direction } from "../src/desk/fileGraph";
import { FileGraphBoard, type GraphSettings, type GraphView } from "../src/desk/fileGraphView";
import { setLanguage } from "../src/i18n";
import { CURIE, curieWithEvents, indexOf } from "../src/testing/curie";
import { installObsidianDom } from "../src/testing/obsidianDom";
import { TextTab } from "../src/testing/textTab";
import { stubSetIcon } from "./icons";
import { stubMenu } from "./menu";

export interface GraphOptions {
  /** A GEDCOM text; `curie.ged` where none is given. */
  doc?: string;
  /** Curie with the events the timeline harness shows, for a screenshot. */
  events?: boolean;
  /** The person the tab the graph is opened from shows. */
  around?: string;
  /** Shows a large file whole rather than on a branch, as Whole file does. */
  whole?: boolean;
  scope?: Partial<BranchScope>;
  view?: GraphView;
  direction?: Direction;
  dark?: boolean;
  phone?: boolean;
  language?: string;
  /** The approximate Obsidian palette, for looking at rather than asserting on. */
  realistic?: boolean;
}

export interface GraphCalls {
  opened: string[];
  views: GraphView[];
  scopes: BranchScope[];
  directions: Direction[];
}

declare global {
  interface Window {
    graph: {
      /** Answers how long the model, the layout and the first drawing took, after the file was read. */
      mount(options: GraphOptions): number;
      calls: GraphCalls;
      board: FileGraphBoard | null;
      /** The text of the file the graph writes its arrangement into. */
      text(): string;
      /** Changes the text as Source or the disk would, and shows the graph of it. */
      setText(text: string): void;
      /** As the tab does: a burst not yet written is written, and then the text before the last change is brought back. */
      undo(): void;
      redo(): void;
      /** As the plugin applies a direction the reader chose. */
      turn(direction: Direction): void;
      /** Shows the graph of the text as it stands now, as the tab does once it has settled. */
      settle(): void;
    };
  }
}

installObsidianDom();

const calls: GraphCalls = { opened: [], views: [], scopes: [], directions: [] };
let tab = new TextTab("");
let shown: GraphSettings | null = null;
let past: string[] = [];
let future: string[] = [];
let settling: number | null = null;

function mount(options: GraphOptions): number {
  setLanguage(options.language ?? "en");
  const body = document.body;
  body.classList.toggle("theme-dark", options.dark ?? false);
  body.classList.toggle("theme-light", !(options.dark ?? false));
  body.classList.toggle("realistic", options.realistic ?? false);
  body.classList.toggle("is-mobile", options.phone ?? false);
  body.classList.toggle("is-phone", options.phone ?? false);
  calls.opened = [];
  calls.views = [];
  calls.scopes = [];
  calls.directions = [];
  past = [];
  future = [];
  tab = new TextTab(options.doc ?? (options.events ? curieWithEvents() : CURIE));
  const index = indexOf(tab.text);
  const started = performance.now();
  const focus = options.whole ? undefined : initialFocus(index, options.around);
  const parent = document.getElementById("graph");
  if (!parent) {
    throw new Error("harness: #graph is missing");
  }
  parent.empty();
  const board = new FileGraphBoard(parent, {
    select: (xref) => {
      calls.opened.push(xref);
    },
    stateChanged: ({ scope, view }) => {
      calls.scopes.push(scope);
      if (view) {
        calls.views.push(view);
      }
    },
    setIcon: stubSetIcon,
    menu: stubMenu,
    directionChosen: (direction) => turn(direction),
    arrange: (next) => written(arrangementEdit(tab.text, tab.version, readArrangement(tab.service().getDocumentSymbols()), next)),
    resetArrangement: () => {
      const current = readArrangement(tab.service().getDocumentSymbols());
      return current !== null && written(resetEdit(tab.text, tab.version, current));
    },
  });
  shown = {
    scope: { ...(focus === undefined ? {} : { focus }), ...options.scope },
    ...(options.around === undefined ? {} : { around: options.around }),
    ...(options.view === undefined ? {} : { view: options.view }),
    direction: options.direction ?? "TB",
  };
  board.show(fileTimelineOf(index), shown);
  board.resized();
  window.graph.board = board;
  return performance.now() - started;
}

function turn(direction: Direction): void {
  calls.directions.push(direction);
  if (shown) {
    shown = { ...shown, direction };
  }
  window.graph.board?.setDirection(direction, true);
}

/** The model of a write reaches the board a little later, as the tab's reading of its text does. */
function settle(): void {
  settling = null;
  if (window.graph.board && shown) {
    window.graph.board.show(fileTimelineOf(indexOf(tab.text)), shown);
  }
}

function later(): void {
  if (settling !== null) {
    window.clearTimeout(settling);
  }
  settling = window.setTimeout(settle, 300);
}

function written(edit: Parameters<TextTab["apply"]>[0]): boolean {
  const before = tab.text;
  const ok = tab.apply(edit);
  if (ok) {
    past.push(before);
    future = [];
    later();
  }
  return ok;
}

function step(undoing: boolean): void {
  window.graph.board?.flush();
  const text = (undoing ? past : future).pop();
  if (text !== undefined) {
    (undoing ? future : past).push(tab.text);
    tab.replace(text);
    later();
  }
}

window.graph = {
  mount,
  calls,
  board: null,
  text: () => tab.text,
  setText: (text) => {
    tab.replace(text);
    settle();
  },
  undo: () => step(true),
  redo: () => step(false),
  settle,
  turn,
};

// @vitest-environment happy-dom
import { history } from "@codemirror/commands";
import { GedcomLanguageService } from "@domorium/language-service";
import { toCodeMirrorChanges } from "@domorium/codemirror";
import { EditorState, type Transaction, type TransactionSpec } from "@codemirror/state";
import { describe, expect, it } from "vitest";

import { arrangementEdit, readArrangement } from "../desk/arrangement";
import {
  canRedo,
  canUndo,
  historyKeys,
  historyKeyTab,
  isTextTarget,
  outsideHistory,
  rebuildKeepingHistory,
  redoIn,
  DIFFERENT_BREAKS,
  readerSteps,
  reloadSpec,
  rewritesReaderSteps,
  smallestChange,
  type ReloadSpec,
  undoIn,
} from "./history";

function editor(doc: string, lineSeparator?: string) {
  const extensions = [history(), readerSteps, ...(lineSeparator ? [EditorState.lineSeparator.of(lineSeparator)] : [])];
  const target = {
    state: EditorState.create({ doc, extensions }),
    dispatch(transaction: Transaction) {
      target.state = transaction.state;
    },
    apply(spec: TransactionSpec) {
      target.state = target.state.update(spec).state;
    },
    text: () => target.state.doc.toString(),
  };
  return { target, extensions };
}

const replace = (text: string, from: string, to: string): TransactionSpec => {
  const at = text.indexOf(from);
  return { changes: { from: at, to: at + from.length, insert: to }, userEvent: "input.gedcom" };
};

function element(tag: string, attributes: Record<string, string> = {}, fieldClass?: string): HTMLElement {
  const target = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    target.setAttribute(name, value);
  }
  if (fieldClass !== undefined) {
    const field = document.createElement("div");
    field.className = fieldClass;
    field.append(target);
  }
  return target;
}

describe("the tab's history", () => {
  it("undoes and redoes an edit", () => {
    const { target } = editor("1 SURN Curie");
    target.apply(replace(target.text(), "Curie", "Skłodowska"));

    expect(undoIn(target)).toBe(true);
    expect(target.text()).toBe("1 SURN Curie");
    expect(canRedo(target.state)).toBe(true);
    expect(redoIn(target)).toBe(true);
    expect(target.text()).toBe("1 SURN Skłodowska");
  });

  it("has nothing to undo or redo on a fresh state", () => {
    const { target } = editor("0 HEAD");

    expect(canUndo(target.state)).toBe(false);
    expect(canRedo(target.state)).toBe(false);
  });

  it("undoes a reader's step outside a reload while the reload stays", () => {
    const { target } = editor("1 SURN Curie\n1 SEX F\n0 TRLR");
    target.apply(replace(target.text(), "Curie", "Skłodowska"));
    const reloaded = target.text().replace("SEX F", "SEX M");
    const spec = reloadSpec(target.state, reloaded);
    expect(spec).not.toBeNull();
    target.apply(spec as TransactionSpec);

    undoIn(target);

    expect(target.text()).toBe("1 SURN Curie\n1 SEX M\n0 TRLR");
    expect(canUndo(target.state)).toBe(false);
  });

  it("knows a reload that rewrites what the reader's step wrote", () => {
    const { target } = editor("1 NAME Marie /Curie/\n0 TRLR");
    target.apply(replace(target.text(), "Curie", "Sklodowska"));
    const spec = reloadSpec(target.state, target.text().replace("Sklodowska", "Dluska"));

    expect(rewritesReaderSteps(target.state, (spec as ReloadSpec).changes)).toBe(true);
  });

  it("leaves the reader's steps alone where a reload changed text beside them", () => {
    const { target } = editor("1 NAME Marie /Curie/\n1 SEX F\n0 TRLR");
    target.apply(replace(target.text(), "Curie", "Sklodowska"));
    const spec = reloadSpec(target.state, target.text().replace("SEX F", "SEX M")) as ReloadSpec;

    expect(rewritesReaderSteps(target.state, spec.changes)).toBe(false);
  });

  it("knows a reload that only changes the line breaks from one that changes nothing", () => {
    const crlf = editor("a\r\nb", "\r\n").target;

    expect(reloadSpec(crlf.state, "a\nb")).toBe(DIFFERENT_BREAKS);
    expect(reloadSpec(crlf.state, "a\r\nb")).toBeNull();
  });

  it("keeps the reader's step through a reload of the same text", () => {
    const { target } = editor("1 SURN Curie");
    target.apply(replace(target.text(), "Curie", "Skłodowska"));

    expect(reloadSpec(target.state, target.text())).toBeNull();
    expect(canUndo(target.state)).toBe(true);
  });

  it("reloads a file with Windows line breaks by the span that changed", () => {
    const { target } = editor("0 HEAD\r\n1 SEX F\r\n0 TRLR", "\r\n");
    target.apply(reloadSpec(target.state, "0 HEAD\r\n1 SEX M\r\n1 NOTE x\r\n0 TRLR") as TransactionSpec);

    expect(target.state.sliceDoc()).toBe("0 HEAD\r\n1 SEX M\r\n1 NOTE x\r\n0 TRLR");
    expect(target.state.doc.lines).toBe(4);
  });

  it("keeps a change dispatched outside the history from being undone", () => {
    const { target } = editor("1 FILE a.jpg\n1 SURN Curie");
    target.apply(replace(target.text(), "Curie", "Skłodowska"));
    let rewrote = false;
    outsideHistory({ get state() { return target.state; }, dispatch: (spec) => target.apply(spec) }, () => {
      rewrote = true;
    }).dispatch(replace(target.text(), "a.jpg", "b.jpg"));

    undoIn(target);

    expect(target.text()).toBe("1 FILE b.jpg\n1 SURN Curie");
    expect(rewrote).toBe(false);
  });

  it("hears of a change outside the history that rewrites the path the reader wrote", () => {
    const { target } = editor("1 FILE a.jpg");
    target.apply(replace(target.text(), "a.jpg", "b.jpg"));
    let rewrote = false;
    outsideHistory({ get state() { return target.state; }, dispatch: (spec) => target.apply(spec) }, () => {
      rewrote = true;
    }).dispatch(replace(target.text(), "b.jpg", "c.jpg"));

    expect(rewrote).toBe(true);
  });

  it("survives a rebuild of the state", () => {
    const { target, extensions } = editor("1 SURN Curie");
    target.apply(replace(target.text(), "Curie", "Skłodowska"));
    target.state = rebuildKeepingHistory(target.state, { extensions });

    expect(undoIn(target)).toBe(true);
    expect(target.text()).toBe("1 SURN Curie");
  });
});

describe("arrangement writes", () => {
  const FILE = ["0 HEAD", "0 @I1@ INDI", "0 @I2@ INDI", "0 TRLR", ""].join("\n");

  const write = (target: ReturnType<typeof editor>["target"], cards: Record<string, [number, number]>): void => {
    const service = new GedcomLanguageService(target.text());
    const edit = arrangementEdit(target.text(), 1, readArrangement(service.getDocumentSymbols()), {
      cards: new Map(Object.entries(cards)),
      nodes: new Map(),
    });
    const changes = toCodeMirrorChanges(target.state.doc, edit, 1);
    target.apply({ changes: changes ?? [], userEvent: "input.gedcom" });
  };

  it("undoes each move one at a time, however soon it follows another, without dropping the history", () => {
    const { target } = editor(FILE);
    write(target, { "@I1@": [0, 0], "@I2@": [1, 0] });
    const first = target.text();
    write(target, { "@I1@": [0, 0], "@I2@": [3, 1] });
    const second = target.text();

    expect(first).toContain("2 _POS 1 0");
    expect(second).toContain("2 _POS 3 1");
    expect(undoIn(target)).toBe(true);
    expect(target.text()).toBe(first);
    expect(undoIn(target)).toBe(true);
    expect(target.text()).toBe(FILE);
    expect(redoIn(target)).toBe(true);
    expect(target.text()).toBe(first);
  });
});

describe("the smallest change between two texts", () => {
  it("is the middle that differs", () => {
    expect(smallestChange("abcXdef", "abcYYdef")).toEqual({ from: 3, to: 4, insert: "YY" });
  });

  it("does not let the prefix and the suffix overlap", () => {
    expect(smallestChange("aa", "aaa")).toEqual({ from: 2, to: 2, insert: "a" });
  });
});

describe("a text target", () => {
  it.each([
    ["an input", "input", { type: "text" }, true],
    ["a search input", "input", { type: "search" }, true],
    ["a textarea", "textarea", {}, true],
    ["an editable element", "div", { contenteditable: "true" }, true],
    ["a read-only textarea", "textarea", { readonly: "" }, false],
    ["a checkbox", "input", { type: "checkbox" }, false],
    ["a button", "button", {}, false],
  ])("is %s: %s", (_name, tag, attributes, expected) => {
    expect(isTextTarget(element(tag, attributes))).toBe(expected);
  });
});

describe("where an undo key goes", () => {
  const tab = { name: "tab" };

  it("goes to the tab outside Source", () => {
    expect(historyKeyTab({ tab, inSource: false, target: element("div") })).toBe(tab);
  });

  it("is left to the editor in Source", () => {
    expect(historyKeyTab({ tab, inSource: true, target: null })).toBeNull();
  });

  it("is left to a card field holding something typed", () => {
    const target = element("textarea", {}, "gedcom-field is-changed");
    expect(historyKeyTab({ tab, inSource: false, target })).toBeNull();
  });

  it("goes to the tab from a card field that holds the file's value", () => {
    const target = element("textarea", {}, "gedcom-field");
    expect(historyKeyTab({ tab, inSource: false, target })).toBe(tab);
  });

  it("is left to a search or filter field", () => {
    expect(historyKeyTab({ tab, inSource: false, target: element("input", { type: "search" }) })).toBeNull();
  });

  it("is let through from a card that follows no tab", () => {
    expect(historyKeyTab({ tab: null, inSource: false, target: null })).toBeNull();
  });
});

describe("the undo keys", () => {
  it("redo with Ctrl+Y only off macOS", () => {
    const ctrlY = (mac: boolean) => historyKeys(mac).some((key) => key.key === "y");
    expect(ctrlY(false)).toBe(true);
    expect(ctrlY(true)).toBe(false);
  });
});

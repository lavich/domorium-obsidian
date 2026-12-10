import { history } from "@codemirror/commands";
import { EditorState, type Transaction, type TransactionSpec } from "@codemirror/state";
import { applyWorkspaceEdit, EditorLanguageService } from "@domorium/codemirror";
import type { GedcomLanguageService, WorkspaceEdit } from "@domorium/language-service";

import type { EditTarget } from "../src/desk/edits";
import {
  canRedo,
  canUndo,
  DIFFERENT_BREAKS,
  readerSteps,
  redoIn,
  reloadSpec,
  rewritesReaderSteps,
  undoIn,
} from "../src/editor/history";

const extensions = [history(), readerSteps];

/** The text of a tab with the history `GedcomView` keeps for it, without an editor on screen. */
export class EditorTab implements EditTarget {
  private readonly language = new EditorLanguageService();
  state: EditorState;

  constructor(text: string) {
    this.state = EditorState.create({ doc: text, extensions });
  }

  get text(): string {
    return this.state.doc.toString();
  }

  get version(): number {
    this.service();
    return this.language.getVersion();
  }

  service(): GedcomLanguageService {
    return this.language.update(this.state.doc);
  }

  dispatch = (spec: Transaction | TransactionSpec): void => {
    this.state = "startState" in spec ? spec.state : this.state.update(spec).state;
  };

  apply(edit: WorkspaceEdit): boolean {
    return applyWorkspaceEdit(this, edit, this.version);
  }

  /** Changes the text as a reload from disk does: outside the history, which it drops where it rewrites a step of the reader's. */
  replace(text: string): void {
    const spec = reloadSpec(this.state, text);
    if (spec === DIFFERENT_BREAKS || (spec && rewritesReaderSteps(this.state, spec.changes))) {
      this.state = EditorState.create({ doc: text, extensions });
    } else if (spec) {
      this.dispatch(spec);
    }
  }

  canUndo = (): boolean => canUndo(this.state);
  canRedo = (): boolean => canRedo(this.state);
  undo = (): boolean => undoIn(this);
  redo = (): boolean => redoIn(this);
}

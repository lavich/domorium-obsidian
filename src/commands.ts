import { modeLook, type DeskMode } from "./desk/deskState";
import { DIRECTION_ICONS } from "./desk/dom";
import type { GedcomRecord } from "./editor/records";
import { plural, t, type MessageKey } from "./i18n";
import { DESK_MODES, GRAPH_DIRECTIONS, type GraphDirection } from "./settingsData";
import {
  gedcomLinkUrl,
  recordLinkText,
  recordSubpath,
} from "./vault/protocolLink";

export interface CommandView {
  readonly file: { path: string } | null;
  records(): GedcomRecord[];
  recordAtCursor(): GedcomRecord | undefined;
  canRenameReference(): boolean;
  problemCount(): number;
  canShowProblems(): boolean;
  goToRecord(record: GedcomRecord): void;
  goToDefinition(): boolean;
  goToNextReference(): number;
  renameReference(newName: string): boolean;
  goToNextProblem(): boolean;
  goToPreviousProblem(): boolean;
  toggleProblemsPanel(): void;
  showSearch(replace: boolean): void;
  canBranchSelected(): boolean;
  branchSelected(): void;
  /** Editor commands answer only here; no other mode has an editor to act on. */
  inSource(): boolean;
  mode(): DeskMode;
  showMode(mode: DeskMode): void;
  toggleMode(): void;
  genealogyInterface(): boolean;
  /** Whether the graph on show draws an arrangement. */
  hasArrangement(): boolean;
  resetGraphArrangement(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  undo(): boolean;
  redo(): boolean;
}

/** Everything outside the view, which is where `obsidian` stays. */
export interface CommandHost {
  vaultName(): string;
  /** A link the vault indexes, spelt the way this user's settings spell one. */
  linkToRecord(path: string, subpath: string, text: string): string;
  notify(message: string): void;
  copy(text: string): Promise<void>;
  chooseRecord(
    records: GedcomRecord[],
    chosen: (record: GedcomRecord) => void,
  ): void;
  askForName(entered: (newName: string) => void): void;
  directionChosen(direction: GraphDirection): void;
}

/** Obsidian's own `Hotkey`, spelt here so `obsidian` stays out of this file. */
export interface CommandHotkey {
  modifiers: ("Mod" | "Ctrl" | "Meta" | "Shift" | "Alt")[];
  key: string;
}

export interface GedcomCommand {
  id: string;
  name: MessageKey;
  icon: string;
  section?: string;
  /** False keeps it out of the tab's menu, where something else already says the same. */
  menu?: boolean;
  /** The default binding, which differs by platform where Obsidian's own do. */
  hotkeys?: (mac: boolean) => CommandHotkey[];
  /** Also answers for the tab the record card follows while the card is active. */
  fromCard?: boolean;
  isAvailable(view: CommandView): boolean;
  run(host: CommandHost, view: CommandView): void;
}

const SHOW_NAMES: Record<DeskMode, MessageKey> = {
  graph: "command.showGraph",
  timeline: "command.showTimeline",
  list: "command.showList",
  source: "command.showSource",
};

const showAs = (mode: DeskMode): GedcomCommand => ({
  id: `show-gedcom-as-${mode}`,
  name: SHOW_NAMES[mode],
  icon: modeLook(mode).icon,
  isAvailable: (view) => view.genealogyInterface() && view.mode() !== mode,
  run: (_host, view) => {
    view.showMode(mode);
  },
});

const turnGraph = (direction: GraphDirection): GedcomCommand => ({
  id: `turn-gedcom-graph-${direction.toLowerCase()}`,
  name: `command.turnGraph${direction}`,
  icon: DIRECTION_ICONS[direction],
  menu: false,
  isAvailable: (view) => view.mode() === "graph",
  run: (host) => {
    host.directionChosen(direction);
  },
});

const resetArrangement: GedcomCommand = {
  id: "reset-gedcom-graph-arrangement",
  name: "command.resetArrangement",
  icon: "rotate-ccw",
  menu: false,
  isAvailable: (view) => view.mode() === "graph" && view.hasArrangement(),
  run: (_host, view) => {
    view.resetGraphArrangement();
  },
};

const identifiedRecord = (view: CommandView): boolean =>
  view.file !== null && view.recordAtCursor()?.identifier !== undefined;

function copyRecordLink(
  host: CommandHost,
  view: CommandView,
  write: (path: string, identifier: string, text: string) => string,
): void {
  const record = view.recordAtCursor();
  const identifier = record?.identifier;
  if (!record || !identifier || !view.file) {
    host.notify(t("notice.noRecordAtCursor"));
    return;
  }
  void host.copy(write(view.file.path, identifier, recordLinkText(record))).then(
    () => {
      host.notify(t("notice.linkCopied", { identifier }));
    },
    () => {
      host.notify(t("notice.linkNotCopied"));
    },
  );
}

export const COMMANDS: GedcomCommand[] = [
  {
    id: "undo-gedcom-change",
    name: "command.undo",
    icon: "undo-2",
    menu: false,
    fromCard: true,
    isAvailable: (view) => view.canUndo(),
    run: (_host, view) => {
      view.undo();
    },
  },
  {
    id: "redo-gedcom-change",
    name: "command.redo",
    icon: "redo-2",
    menu: false,
    fromCard: true,
    isAvailable: (view) => view.canRedo(),
    run: (_host, view) => {
      view.redo();
    },
  },
  {
    id: "toggle-gedcom-mode",
    name: "command.toggleMode",
    icon: "users",
    menu: false,
    isAvailable: (view) => view.genealogyInterface(),
    run: (_host, view) => {
      view.toggleMode();
    },
  },
  ...DESK_MODES.map(showAs),
  {
    id: "go-to-gedcom-record",
    name: "command.goToRecord",
    icon: "list-tree",
    isAvailable: (view) => view.records().length > 0,
    run: (host, view) => {
      host.chooseRecord(view.records(), (record) => {
        view.goToRecord(record);
      });
    },
  },
  {
    id: "copy-gedcom-record-wikilink",
    name: "command.copyLink",
    icon: "link",
    section: "copy",
    isAvailable: identifiedRecord,
    run: (host, view) =>
      copyRecordLink(host, view, (path, identifier, text) =>
        host.linkToRecord(path, recordSubpath(identifier), text),
      ),
  },
  {
    id: "copy-gedcom-record-link",
    name: "command.copyUrl",
    icon: "globe",
    section: "copy",
    isAvailable: identifiedRecord,
    run: (host, view) =>
      copyRecordLink(host, view, (path, identifier) =>
        gedcomLinkUrl(host.vaultName(), path, identifier),
      ),
  },
  {
    id: "branch-of-selected-gedcom-person",
    name: "command.branchOfSelected",
    icon: "git-branch",
    isAvailable: (view) => view.mode() === "timeline" && view.canBranchSelected(),
    run: (_host, view) => {
      view.branchSelected();
    },
  },
  ...GRAPH_DIRECTIONS.map(turnGraph),
  resetArrangement,
  {
    id: "go-to-gedcom-definition",
    name: "command.goToDefinition",
    icon: "arrow-right",
    isAvailable: (view) => view.inSource(),
    run: (_host, view) => {
      view.goToDefinition();
    },
  },
  {
    id: "find-gedcom-references",
    name: "command.findReferences",
    icon: "search",
    isAvailable: (view) => view.inSource(),
    run: (host, view) => {
      const referenceCount = view.goToNextReference();
      host.notify(
        referenceCount === 0
          ? t("notice.noReferences")
          : plural("notice.references", referenceCount),
      );
    },
  },
  {
    id: "rename-gedcom-reference",
    name: "command.renameReference",
    icon: "pencil",
    isAvailable: (view) => view.inSource() && view.canRenameReference(),
    run: (host, view) => {
      host.askForName((newName) => {
        if (!view.renameReference(newName)) {
          host.notify(t("notice.renameFailed"));
        }
      });
    },
  },
  {
    id: "go-to-next-gedcom-problem",
    name: "command.nextProblem",
    icon: "chevron-down",
    isAvailable: (view) => view.inSource() && view.problemCount() > 0,
    run: (_host, view) => {
      view.goToNextProblem();
    },
  },
  {
    id: "go-to-previous-gedcom-problem",
    name: "command.previousProblem",
    icon: "chevron-up",
    isAvailable: (view) => view.inSource() && view.problemCount() > 0,
    run: (_host, view) => {
      view.goToPreviousProblem();
    },
  },
  {
    id: "toggle-gedcom-problems-panel",
    name: "command.toggleProblems",
    icon: "list-checks",
    isAvailable: (view) => view.inSource() && view.canShowProblems(),
    run: (_host, view) => {
      view.toggleProblemsPanel();
    },
  },
  {
    id: "search-in-gedcom-file",
    name: "command.find",
    icon: "file-search",
    section: "find",
    isAvailable: () => true,
    run: (_host, view) => {
      view.showSearch(false);
    },
  },
  {
    id: "replace-in-gedcom-file",
    name: "command.replace",
    icon: "file-search",
    section: "find",
    // Find needs no default: Obsidian's own editor:open-search finds the view
    // by its showSearch. Its replace command cannot — the gate there wants a
    // markdown editor — so this is the one key the plugin claims itself.
    hotkeys: (mac) => [
      mac
        ? { modifiers: ["Mod", "Alt"], key: "F" }
        : { modifiers: ["Mod"], key: "H" },
    ],
    isAvailable: (view) => view.inSource(),
    run: (_host, view) => {
      view.showSearch(true);
    },
  },
];

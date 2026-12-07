export const RECORD_PREVIEW_TRIGGERS = ["modifier", "hover", "off"] as const;

export type RecordPreviewTrigger = (typeof RECORD_PREVIEW_TRIGGERS)[number];

export const DESK_MODES = ["graph", "timeline", "list", "source"] as const;

export type DeskMode = (typeof DESK_MODES)[number];

export const GRAPH_DIRECTIONS = ["TB", "BT", "LR", "RL"] as const;

export type GraphDirection = (typeof GRAPH_DIRECTIONS)[number];

export interface GedcomSettings {
  diagnostics: boolean;
  indentationHints: boolean;
  recordPreview: RecordPreviewTrigger;
  mediaPreview: RecordPreviewTrigger;
  remoteImages: boolean;
  lastMode: DeskMode;
  genealogyInterface: boolean;
  openPanelsOnSelect: boolean;
  graphDirection: GraphDirection;
}

export const DEFAULT_SETTINGS: GedcomSettings = {
  diagnostics: true,
  indentationHints: true,
  // A held modifier has to be discovered; the rest the pointer must make
  // solves the same problem without being told about.
  recordPreview: "hover",
  mediaPreview: "hover",
  // Reaching a stranger's host is a statement about a family, not about a
  // plugin, so it waits to be asked.
  remoteImages: false,
  lastMode: "graph",
  genealogyInterface: true,
  openPanelsOnSelect: true,
  graphDirection: "TB",
};

function isDeskMode(value: unknown): value is DeskMode {
  return DESK_MODES.includes(value as DeskMode);
}

export function readDeskMode(value: unknown): DeskMode | undefined {
  if (value === "genealogy") {
    return "graph";
  }
  return isDeskMode(value) ? value : undefined;
}

function isGraphDirection(value: unknown): value is GraphDirection {
  return GRAPH_DIRECTIONS.includes(value as GraphDirection);
}

function isRecordPreviewTrigger(value: unknown): value is RecordPreviewTrigger {
  return RECORD_PREVIEW_TRIGGERS.includes(value as RecordPreviewTrigger);
}

export function changedSetting(
  key: string,
  value: unknown,
): Partial<GedcomSettings> | null {
  if (!(key in DEFAULT_SETTINGS)) {
    return null;
  }
  const settingKey = key as keyof GedcomSettings;
  const accepted = parseSettings({ ...DEFAULT_SETTINGS, [key]: value });
  return accepted[settingKey] === value ? { [settingKey]: value } : null;
}

export function parseSettings(data: unknown): GedcomSettings {
  if (typeof data !== "object" || data === null) {
    return { ...DEFAULT_SETTINGS };
  }

  const settings = data as Record<string, unknown>;
  return {
    diagnostics:
      typeof settings.diagnostics === "boolean"
        ? settings.diagnostics
        : DEFAULT_SETTINGS.diagnostics,
    indentationHints:
      typeof settings.indentationHints === "boolean"
        ? settings.indentationHints
        : DEFAULT_SETTINGS.indentationHints,
    recordPreview: isRecordPreviewTrigger(settings.recordPreview)
      ? settings.recordPreview
      : DEFAULT_SETTINGS.recordPreview,
    mediaPreview: isRecordPreviewTrigger(settings.mediaPreview)
      ? settings.mediaPreview
      : DEFAULT_SETTINGS.mediaPreview,
    remoteImages:
      typeof settings.remoteImages === "boolean"
        ? settings.remoteImages
        : DEFAULT_SETTINGS.remoteImages,
    lastMode: readDeskMode(settings.lastMode) ?? DEFAULT_SETTINGS.lastMode,
    genealogyInterface:
      typeof settings.genealogyInterface === "boolean"
        ? settings.genealogyInterface
        : DEFAULT_SETTINGS.genealogyInterface,
    openPanelsOnSelect:
      typeof settings.openPanelsOnSelect === "boolean"
        ? settings.openPanelsOnSelect
        : DEFAULT_SETTINGS.openPanelsOnSelect,
    graphDirection: isGraphDirection(settings.graphDirection)
      ? settings.graphDirection
      : DEFAULT_SETTINGS.graphDirection,
  };
}

/**
 * Whether a change of settings asks for a new editor state, which drops the undo
 * history. A view's copy of `lastMode` lags the plugin's, which a mode chosen in
 * any tab moves without telling the views, so it never counts.
 */
export function refreshesEditor(before: GedcomSettings, after: GedcomSettings): boolean {
  const changed = (Object.keys(after) as (keyof GedcomSettings)[]).filter(
    (key) => key !== "lastMode" && before[key] !== after[key],
  );
  return !changed.includes("graphDirection") || changed.some((key) => key !== "graphDirection");
}

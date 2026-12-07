import { afterEach, describe, expect, it } from "vitest";

import { resetLanguage, setLanguage } from "./i18n";
import {
  graphDirectionOptions,
  recordPreviewOptions,
  settingDefinitions,
} from "./settingDefinitions";
import { changedSetting, DEFAULT_SETTINGS, parseSettings, refreshesEditor } from "./settingsData";

afterEach(resetLanguage);

describe("GEDCOM settings", () => {
  it("enables language assistance by default", () => {
    expect(DEFAULT_SETTINGS).toEqual({
      diagnostics: true,
      indentationHints: true,
      recordPreview: "hover",
      mediaPreview: "hover",
      remoteImages: false,
      lastMode: "graph",
      genealogyInterface: true,
      openPanelsOnSelect: true,
      graphDirection: "TB",
    });
  });

  it("accepts persisted boolean settings", () => {
    expect(
      parseSettings({
        diagnostics: false,
        indentationHints: false,
        recordPreview: "modifier",
        mediaPreview: "off",
        remoteImages: true,
        lastMode: "timeline",
        genealogyInterface: true,
        openPanelsOnSelect: false,
        graphDirection: "RL",
      }),
      "a trigger the reader chose outlives a change of default",
    ).toEqual({
      diagnostics: false,
      indentationHints: false,
      recordPreview: "modifier",
      mediaPreview: "off",
      remoteImages: true,
      lastMode: "timeline",
      genealogyInterface: true,
      openPanelsOnSelect: false,
      graphDirection: "RL",
    });
  });

  it("uses defaults for missing or invalid persisted values", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(
      parseSettings({
        diagnostics: "no",
        indentationHints: false,
        recordPreview: "sometimes",
      }),
    ).toEqual({
      diagnostics: true,
      indentationHints: false,
      recordPreview: "hover",
      mediaPreview: "hover",
      remoteImages: false,
      lastMode: "graph",
      genealogyInterface: true,
      openPanelsOnSelect: true,
      graphDirection: "TB",
    });
  });

  it("remembers Graph as the last mode for a settings file written before the mode was kept", () => {
    expect(parseSettings({ diagnostics: true }).lastMode).toBe("graph");
  });

  it("keeps the last mode the reader chose, reads a saved genealogy as a graph and ignores any other value", () => {
    expect(parseSettings({ lastMode: "source" }).lastMode).toBe("source");
    expect(parseSettings({ lastMode: "timeline" }).lastMode).toBe("timeline");
    expect(parseSettings({ lastMode: "genealogy" }).lastMode).toBe("graph");
    expect(parseSettings({ lastMode: "reading" }).lastMode).toBe("graph");
    expect(parseSettings({ lastMode: 3 }).lastMode).toBe("graph");
  });

  it("drops the retired Open GEDCOM files as value on the next save", () => {
    const parsed = parseSettings({ openAs: "source", diagnostics: false });

    expect(parsed).not.toHaveProperty("openAs");
    expect(parsed.lastMode).toBe("graph");
    expect(parsed.diagnostics).toBe(false);
  });

  it("turns the genealogy interface on for a settings file that does not hold it", () => {
    expect(
      parseSettings({ diagnostics: true, openAs: "genealogy" })
        .genealogyInterface,
    ).toBe(true);
  });

  it("keeps the genealogy interface off for a reader whose settings hold it off", () => {
    expect(parseSettings({ genealogyInterface: false }).genealogyInterface).toBe(
      false,
    );
  });

  it("ignores a genealogy interface value that is not a boolean", () => {
    expect(parseSettings({ genealogyInterface: "yes" }).genealogyInterface).toBe(
      true,
    );
  });

  it("opens the side panels for a settings file written before the choice existed", () => {
    expect(parseSettings({ diagnostics: true }).openPanelsOnSelect).toBe(true);
  });

  it("keeps the side panels closed for a reader who turned the choice off, and ignores a value that is not a boolean", () => {
    expect(parseSettings({ openPanelsOnSelect: false }).openPanelsOnSelect).toBe(false);
    expect(parseSettings({ openPanelsOnSelect: "no" }).openPanelsOnSelect).toBe(true);
  });

  it("accepts a change of the side panels choice only as a boolean", () => {
    expect(changedSetting("openPanelsOnSelect", false)).toEqual({ openPanelsOnSelect: false });
    expect(changedSetting("openPanelsOnSelect", "no")).toBeNull();
  });

  it("runs the graph from top to bottom for a settings file without a direction, and ignores an unknown one", () => {
    expect(parseSettings({ diagnostics: true }).graphDirection).toBe("TB");
    expect(parseSettings({ graphDirection: "diagonal" }).graphDirection).toBe("TB");
    for (const direction of ["TB", "BT", "LR", "RL"] as const) {
      expect(parseSettings({ graphDirection: direction }).graphDirection).toBe(direction);
    }
  });

  it("accepts a change of the graph's direction only as one of the four", () => {
    expect(changedSetting("graphDirection", "LR")).toEqual({ graphDirection: "LR" });
    expect(changedSetting("graphDirection", "up")).toBeNull();
  });

  it("leaves the editor be when only the direction changed, though a mode chosen since moved the last mode", () => {
    const before = { ...DEFAULT_SETTINGS, lastMode: "graph" as const };

    expect(refreshesEditor(before, { ...before, lastMode: "source", graphDirection: "LR" })).toBe(false);
    expect(refreshesEditor(before, { ...before, graphDirection: "LR" })).toBe(false);
    expect(refreshesEditor(before, { ...before, diagnostics: false, graphDirection: "LR" })).toBe(true);
    expect(refreshesEditor(before, { ...before })).toBe(true);
  });

  it("leaves the web off for a settings file written before it existed", () => {
    expect(
      parseSettings({
        diagnostics: true,
        indentationHints: true,
        recordPreview: "hover",
        mediaPreview: "hover",
      }).remoteImages,
      "a reader who never answered has not said yes",
    ).toBe(false);
  });

  it("exposes every option to Obsidian settings search", () => {
    expect(settingDefinitions()).toEqual([
      {
        name: "Genealogy interface (beta)",
        desc: "Still in beta: it may change and have rough edges. Show the record card and the graph, the timeline and the list of the file, with their commands. While this is off, GEDCOM files open in the source editor.",
        control: {
          type: "toggle",
          key: "genealogyInterface",
          defaultValue: true,
        },
      },
      {
        name: "Open the record card when selecting",
        desc: "Selecting a record in a graph, a timeline or a list shows the record card on the right, opening a collapsed sidebar without moving the focus. Applies when the genealogy interface is on; on a phone the right drawer opens as before.",
        control: {
          type: "toggle",
          key: "openPanelsOnSelect",
          defaultValue: true,
        },
      },
      {
        name: "Graph direction",
        desc: "The way the generations run in the graph of the genealogy interface. The button beside the graph's zoom changes the same value.",
        control: {
          type: "dropdown",
          key: "graphDirection",
          options: graphDirectionOptions(),
          defaultValue: "TB",
        },
      },
      {
        name: "Diagnostics",
        desc: "Underline GEDCOM errors and warnings in the editor.",
        control: { type: "toggle", key: "diagnostics", defaultValue: true },
      },
      {
        name: "Indentation hints",
        desc: "Visually indent nested GEDCOM records without changing the file.",
        control: { type: "toggle", key: "indentationHints", defaultValue: true },
      },
      {
        name: "Record preview",
        desc: "Show the record a cross-reference points at when the pointer is over it.",
        control: {
          type: "dropdown",
          key: "recordPreview",
          options: recordPreviewOptions(),
          defaultValue: "hover",
        },
      },
      {
        name: "Media preview",
        desc: "Show the photograph a FILE payload names when the pointer is over it.",
        control: {
          type: "dropdown",
          key: "mediaPreview",
          options: recordPreviewOptions(),
          defaultValue: "hover",
        },
      },
      {
        name: "Load images from the web",
        desc: "Draw a FILE payload naming an HTTPS address. Off, the preview says the file is remote and fetches nothing.",
        control: {
          type: "toggle",
          key: "remoteImages",
          defaultValue: false,
        },
      },
    ]);
  });

  it("speaks the reader's language when Obsidian asks for the definitions", () => {
    setLanguage("ru");
    const [, panels, direction, second] = settingDefinitions();

    expect(panels?.name).toBe("Открывать карточку записи при выборе");
    expect(direction?.name).toBe("Направление графа");
    expect(graphDirectionOptions()).toEqual({
      TB: "Сверху вниз",
      BT: "Снизу вверх",
      LR: "Слева направо",
      RL: "Справа налево",
    });
    expect(second?.name).toBe("Диагностика");
    expect(second?.desc).toMatch(/GEDCOM/);
    expect(recordPreviewOptions().off).toBe("Никогда");
  });

  it("has a definition for every setting the reader can change, and for no other", () => {
    expect(settingDefinitions().map((item) => item.control.key).sort()).toEqual(
      Object.keys(DEFAULT_SETTINGS)
        .filter((key) => key !== "lastMode")
        .sort(),
    );
  });

  it("defaults every control to what the setting itself defaults to", () => {
    for (const { control } of settingDefinitions()) {
      expect(control.defaultValue).toBe(DEFAULT_SETTINGS[control.key]);
    }
  });

  it("offers a dropdown only values the setting accepts", () => {
    for (const { control } of settingDefinitions()) {
      if (control.type !== "dropdown") {
        continue;
      }
      for (const value of Object.keys(control.options)) {
        expect(changedSetting(control.key, value)).toEqual({
          [control.key]: value,
        });
      }
    }
  });
});

describe("one setting the user has changed", () => {
  it("takes a value the setting can hold", () => {
    expect(changedSetting("diagnostics", false)).toEqual({
      diagnostics: false,
    });
    expect(changedSetting("recordPreview", "off")).toEqual({
      recordPreview: "off",
    });
    expect(changedSetting("mediaPreview", "hover")).toEqual({
      mediaPreview: "hover",
    });
  });

  it("declines a value of the wrong kind rather than resetting the setting", () => {
    expect(changedSetting("diagnostics", "no")).toBeNull();
    expect(changedSetting("recordPreview", "sometimes")).toBeNull();
    expect(changedSetting("recordPreview", true)).toBeNull();
    expect(changedSetting("mediaPreview", "sometimes")).toBeNull();
  });

  it("declines a key that is not a setting", () => {
    expect(changedSetting("theme", "dark")).toBeNull();
    expect(changedSetting("__proto__", {})).toBeNull();
  });
});

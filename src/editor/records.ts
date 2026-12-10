import type { DocumentSymbol, Position } from "@domorium/language-service";

import { layoutTags } from "../desk/arrangement";

export interface GedcomRecord {
  tag: string;
  identifier?: string;
  label?: string;
  start: Position;
  /** The plugin's own record, kept only where asked for. */
  layout?: true;
}

/** The records a reader can choose; `withLayout` keeps the plugin's own, which only tells where one record ends. */
export function recordEntries(symbols: DocumentSymbol[], withLayout = false): GedcomRecord[] {
  const layout = layoutTags(symbols);
  return symbols
    .filter((symbol) => withLayout || !layout.has(symbol.name))
    .map((symbol) => ({
      tag: symbol.name,
      identifier: symbol.detail,
      label: symbol.label,
      start: symbol.range.start,
      ...(layout.has(symbol.name) ? { layout: true as const } : {}),
    }));
}

export function recordText(record: GedcomRecord): string {
  return [record.label, record.identifier, record.tag]
    .filter((part) => part)
    .join(" ");
}

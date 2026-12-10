import type { Direction, FileGraphLayout, GraphBand, GraphCard, GraphLine, GraphNode, Point } from "./types";

/** Where a point of a layout made with generations running down stands once turned; `along` is that layout's extent along the generations. */
export function orientPoint(direction: Direction, along: number, [x, y]: Point): Point {
  const u = direction === "BT" || direction === "RL" ? along - y : y;
  return direction === "LR" || direction === "RL" ? [u, x] : [x, u];
}

/**
 * Turns a layout made with generations running down (x across, y along) to the
 * direction asked for. Cards exchange width and height with the axes; the order
 * of each generation, the crossings and the overlaps are not touched, and a
 * band keeps its place in the list of generations.
 */
export function orient(layout: FileGraphLayout, direction: Direction): FileGraphLayout {
  if (direction === "TB") {
    return layout;
  }
  const across = layout.width;
  const along = layout.height;
  const turned = direction === "LR" || direction === "RL";
  const flipped = direction === "BT" || direction === "RL";
  const point = (at: Point): Point => orientPoint(direction, along, at);
  const box = (card: GraphCard): GraphCard => {
    const u = flipped ? along - card.y - card.height : card.y;
    return turned
      ? { ...card, x: u, y: card.x, width: card.height, height: card.width }
      : { ...card, y: u };
  };
  const cards = layout.cards.map(box);
  const nodes: GraphNode[] = layout.nodes.map((node) => {
    const [x, y] = point([node.x, node.y]);
    return { ...node, x, y, joins: node.joins.map((join) => join.map(point)) };
  });
  const lines: GraphLine[] = layout.lines.map((line) => ({ ...line, points: line.points.map(point) }));
  const bands: GraphBand[] = layout.bands.map((band) =>
    flipped ? { top: along - band.bottom, bottom: along - band.top } : band,
  );
  return {
    ...layout,
    cards,
    card: new Map(cards.map((one) => [one.id, one])),
    nodes,
    node: new Map(nodes.map((one) => [one.family, one])),
    lines,
    bands,
    width: turned ? along : across,
    height: turned ? across : along,
    direction,
  };
}

// Places the boxes of a view on the canvas
import dagre from "@dagrejs/dagre";

export const BOX = { width: 210, height: 64 };
const GAP = 26;

export function layout(view) {
  const linked = new Set(view.edges.flatMap((edge) => [edge.source, edge.target]));
  const graph = new dagre.graphlib.Graph().setGraph({ rankdir: "LR", nodesep: GAP, ranksep: 75 });
  graph.setDefaultEdgeLabel(() => ({}));
  for (const node of view.nodes) if (linked.has(node.id)) graph.setNode(node.id, { ...BOX });
  for (const edge of view.edges) graph.setEdge(edge.source, edge.target);
  dagre.layout(graph);

  const positions = new Map();
  let bottom = 0;
  for (const id of linked) {
    const { x, y } = graph.node(id);
    positions.set(id, { x: x - BOX.width / 2, y: y - BOX.height / 2 });
    bottom = Math.max(bottom, y + BOX.height / 2);
  }
  // Boxes without any line would form one tall column, so they go in a grid underneath
  const alone = view.nodes.filter((node) => !linked.has(node.id));
  const columns = Math.max(1, Math.ceil(Math.sqrt(alone.length / 2)));
  alone.forEach((node, i) => {
    positions.set(node.id, {
      x: (i % columns) * (BOX.width + GAP),
      y: (bottom ? bottom + GAP * 2 : 0) + Math.floor(i / columns) * (BOX.height + GAP),
    });
  });

  // An import and a call between the same two boxes are drawn as one line
  const lines = new Map();
  for (const edge of view.edges) {
    const key = `${edge.source}>${edge.target}`;
    const line = lines.get(key) ?? { id: key, source: edge.source, target: edge.target, imports: false, calls: 0, likely: false };
    if (edge.type === "imports") line.imports = true;
    if (edge.type === "calls") line.calls += edge.count;
    line.likely ||= edge.likely;
    lines.set(key, line);
  }
  return { positions, lines: [...lines.values()] };
}

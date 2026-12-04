// Decides what the Code Map shows. A "scope" is the folder, file or function you are inside.
// Pure functions only, so they can be tested without a browser.

export function indexGraph(graph) {
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const parent = new Map();
  const children = new Map([[null, []]]);
  for (const edge of graph.edges) {
    if (edge.type === "contains") parent.set(edge.target, edge.source);
  }
  for (const node of graph.nodes) {
    if (node.type === "package") continue;
    const above = parent.get(node.id) ?? null;
    if (!children.has(above)) children.set(above, []);
    children.get(above).push(node.id);
  }
  const links = graph.edges.filter((edge) => edge.type !== "contains");
  return { byId, parent, children, links };
}

// The item and everything around it, nearest first
export function ancestors(index, id) {
  const chain = [];
  for (let current = id; current; current = index.parent.get(current)) chain.push(current);
  return chain;
}

const ORDER = { folder: 0, file: 1, class: 2, function: 3 };
const byKindThenName = (index) => (a, b) => {
  const left = index.byId.get(a);
  const right = index.byId.get(b);
  return ORDER[left.type] - ORDER[right.type] || left.name.localeCompare(right.name);
};

// The boxes and lines for one scope. Connections of deeper items are drawn between the visible boxes.
export function buildView(index, scope, { showOutside = true, showPackages = false } = {}) {
  const inside = [...(index.children.get(scope) ?? [])].sort(byKindThenName(index));
  const insideSet = new Set(inside);
  const around = new Set(scope ? ancestors(index, scope) : []);

  // The visible box that stands for an item, or null if it should not be drawn
  function stand(id) {
    if (index.byId.get(id).type === "package") return showPackages ? { id, outside: true } : null;
    const chain = ancestors(index, id);
    const child = chain.find((item) => insideSet.has(item));
    if (child) return { id: child, outside: false };
    if (id === scope) return null; // code at the top level of the open file
    if (!showOutside) return null;
    // The largest surrounding item that does not also contain the current scope
    const outer = [...chain].reverse().find((item) => !around.has(item));
    return outer ? { id: outer, outside: true } : null;
  }

  const edges = new Map();
  const outside = new Set();
  for (const link of index.links) {
    const from = stand(link.source);
    const to = stand(link.target);
    if (!from || !to || from.id === to.id || (from.outside && to.outside)) continue;
    const key = `${from.id}>${to.id}>${link.type}`;
    const edge = edges.get(key) ?? { id: key, source: from.id, target: to.id, type: link.type, count: 0, likely: false };
    edge.count += Math.max(link.lines.length, 1);
    edge.likely ||= link.certainty === "likely";
    edges.set(key, edge);
    for (const end of [from, to]) if (end.outside) outside.add(end.id);
  }

  const box = (id, isOutside) => ({ ...index.byId.get(id), outside: isOutside, items: index.children.get(id)?.length ?? 0 });
  return {
    nodes: [...inside.map((id) => box(id, false)), ...[...outside].map((id) => box(id, true))],
    edges: [...edges.values()],
  };
}

// The smallest function or class around a line, used when a line of source code is clicked
export function definitionAt(index, path, line) {
  let best = null;
  for (const node of index.byId.values()) {
    if (node.path !== path || !node.start_line || line < node.start_line || line > node.end_line) continue;
    if (!best || node.end_line - node.start_line <= best.end_line - best.start_line) best = node;
  }
  return best?.id ?? null;
}

// The visible boxes that are, or contain, one of the given files
export function focusIds(index, view, paths) {
  const wanted = new Set(paths);
  return new Set(
    view.nodes
      .filter((node) => {
        if (node.type === "package") return false;
        if (node.type !== "folder") return wanted.has(node.path);
        return paths.some((path) => path.startsWith(`${node.path}/`));
      })
      .map((node) => node.id)
  );
}

export function search(index, text, limit = 8) {
  const wanted = text.trim().toLowerCase();
  if (!wanted) return [];
  return [...index.byId.values()]
    .filter((node) => node.type !== "package" && node.name.toLowerCase().includes(wanted))
    .sort((a, b) => a.name.length - b.name.length || a.name.localeCompare(b.name))
    .slice(0, limit);
}

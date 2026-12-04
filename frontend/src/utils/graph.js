// Turns the graph from the analyzer into lists that are easy to show

export function summarize(graph) {
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const files = new Map(
    graph.nodes
      .filter((node) => node.type === "file" && node.analyzed)
      .map((node) => [node.path, { ...node, definitions: [], imports: [] }])
  );
  const callers = new Map(); // function id -> ids of the places that call it
  const calls = new Map(); // function id -> ids of what it calls

  for (const node of graph.nodes) {
    if (node.type === "function" || node.type === "class") files.get(node.path)?.definitions.push(node);
  }
  for (const edge of graph.edges) {
    if (edge.type === "imports") files.get(byId.get(edge.source)?.path)?.imports.push(byId.get(edge.target));
    if (edge.type === "calls") {
      callers.set(edge.target, [...(callers.get(edge.target) ?? []), edge.source]);
      calls.set(edge.source, [...(calls.get(edge.source) ?? []), edge.target]);
    }
  }

  const label = (id) => {
    const node = byId.get(id);
    return node.type === "file" ? node.path : `${node.name} (${node.path})`;
  };
  const mostUsed = [...callers.entries()]
    .map(([id, from]) => ({ node: byId.get(id), count: from.length }))
    .sort((a, b) => b.count - a.count || a.node.name.localeCompare(b.node.name))
    .slice(0, 10);

  return { files: [...files.values()].sort((a, b) => a.path.localeCompare(b.path)), mostUsed, callers, calls, label };
}

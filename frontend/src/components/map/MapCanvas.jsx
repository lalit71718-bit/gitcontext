import { useEffect, useMemo, useState } from "react";
import { Background, Controls, Handle, MarkerType, Position, ReactFlow, useNodesState } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { BOX, layout } from "../../utils/layout.js";

const count = (number, word) => `${number} ${word}${number === 1 ? "" : "s"}`;

const detail = (node) => {
  if (node.type === "folder") return `folder · ${count(node.items, "item")}`;
  if (node.type === "file") return node.items ? `file · ${count(node.items, "definition")}` : "file";
  if (node.type === "package") return "package";
  return `${node.type} · line ${node.start_line}`;
};

function Box({ data, selected }) {
  const { node } = data;
  return (
    <div className={`map-box ${node.type} ${node.outside ? "outside" : ""} ${selected ? "selected" : ""} ${data.mark}`} title={node.path || node.name}>
      <Handle type="target" position={Position.Left} />
      <strong className="cut">{node.name}</strong>
      <span className="cut">{node.outside ? `outside · ${node.path || "package"}` : detail(node)}</span>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
const NODE_TYPES = { box: Box };

const FIT = { maxZoom: 1.1, padding: 0.15 };

export default function MapCanvas({ view, selected, focus, panelOpen, onSelect, onOpen }) {
  const [flow, setFlow] = useState(null);
  const placed = useMemo(() => layout(view), [view]);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);

  useEffect(() => {
    setNodes(view.nodes.map((node) => ({ id: node.id, type: "box", position: placed.positions.get(node.id), data: { node }, ...BOX })));
  }, [placed]);

  // The canvas gets narrower when the code panel opens, so the map is fitted again
  useEffect(() => {
    if (!flow) return undefined;
    const timer = setTimeout(() => flow.fitView({ ...FIT, duration: 300 }), 60);
    return () => clearTimeout(timer);
  }, [panelOpen]);

  // With an area chosen, its boxes stand out and the others fade
  const shownNodes = useMemo(
    () => nodes.map((node) => ({
      ...node,
      selected: node.id === selected,
      data: { ...node.data, mark: !focus ? "" : focus.has(node.id) ? "focus" : "dim" },
    })),
    [nodes, selected, focus]
  );
  const edges = placed.lines.map((line) => {
    const active = line.source === selected || line.target === selected;
    const label = [line.imports && "imports", line.calls > 0 && `${line.calls} call${line.calls > 1 ? "s" : ""}`].filter(Boolean).join(" · ");
    return {
      id: line.id,
      source: line.source,
      target: line.target,
      label: active || placed.lines.length <= 12 ? label : undefined, // labels would clutter a big map
      className: `${line.calls ? "calls" : "imports"} ${line.likely ? "likely" : ""} ${active ? "active" : ""}`,
      markerEnd: { type: MarkerType.ArrowClosed },
    };
  });

  if (nodes.length === 0) return <p className="muted center">Nothing to draw here.</p>;
  return (
    <ReactFlow
      nodes={shownNodes}
      edges={edges}
      nodeTypes={NODE_TYPES}
      onNodesChange={onNodesChange}
      onNodeClick={(event, node) => onSelect(node.id)}
      onNodeDoubleClick={(event, node) => onOpen(node.id)}
      onPaneClick={() => onSelect(null)}
      nodesConnectable={false}
      deleteKeyCode={null}
      fitView
      fitViewOptions={FIT}
      onInit={setFlow}
      minZoom={0.05}
    >
      <Background />
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}

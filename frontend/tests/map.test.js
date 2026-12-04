import { test } from "node:test";
import assert from "node:assert/strict";
import { ancestors, buildView, definitionAt, indexGraph, search, focusIds } from "../src/utils/map.js";

const node = (id, type, name, extra = {}) => ({ id, type, name, ...extra });
const link = (source, target, type, lines = [1]) => ({ source, target, type, lines, certainty: "certain" });

// src/{app.js: main(){ inner() }, lib/{math.js: add()}} and the package "react"
const graph = {
  nodes: [
    node("d:src", "folder", "src"), node("d:lib", "folder", "lib"),
    node("f:app", "file", "app.js", { path: "src/app.js" }), node("f:math", "file", "math.js", { path: "src/lib/math.js" }),
    node("main", "function", "main", { path: "src/app.js", start_line: 3, end_line: 9 }),
    node("inner", "function", "inner", { path: "src/app.js", start_line: 4, end_line: 5 }),
    node("add", "function", "add", { path: "src/lib/math.js", start_line: 1, end_line: 2 }),
    node("p:react", "package", "react"),
  ],
  edges: [
    link("d:src", "f:app", "contains"), link("d:src", "d:lib", "contains"), link("d:lib", "f:math", "contains"),
    link("f:app", "main", "contains"), link("main", "inner", "contains"), link("f:math", "add", "contains"),
    link("f:app", "f:math", "imports"), link("f:app", "p:react", "imports"),
    link("main", "add", "calls", [6, 7]), link("inner", "add", "calls"), link("main", "inner", "calls"),
  ],
};
const index = indexGraph(graph);
const lines = (view) => view.edges.map((e) => `${e.source}>${e.target}:${e.type}:${e.count}`).sort();
const ids = (view) => view.nodes.map((n) => n.id);

test("the top level shows only the top folders", () => {
  const view = buildView(index, null);
  assert.deepEqual(ids(view), ["d:src"]);
  assert.deepEqual(view.edges, []); // everything happens inside src
});

test("connections of deeper items are combined between visible boxes", () => {
  const view = buildView(index, "d:src");
  assert.deepEqual(ids(view), ["d:lib", "f:app"]);
  assert.deepEqual(lines(view), ["f:app>d:lib:calls:3", "f:app>d:lib:imports:1"]);
});

test("a file shows its functions and what they use outside", () => {
  const view = buildView(index, "f:app");
  assert.deepEqual(ids(view), ["main", "d:lib"]);
  assert.equal(view.nodes[1].outside, true);
  assert.deepEqual(lines(view), ["main>d:lib:calls:3"]);
  assert.deepEqual(buildView(index, "f:app", { showOutside: false }).edges, []);
});

test("packages appear only when asked for", () => {
  assert.ok(!ids(buildView(index, "d:src")).includes("p:react"));
  assert.ok(ids(buildView(index, "d:src", { showPackages: true })).includes("p:react"));
});

test("a source line leads to the innermost function, and search finds names", () => {
  assert.equal(definitionAt(index, "src/app.js", 4), "inner");
  assert.equal(definitionAt(index, "src/app.js", 8), "main");
  assert.equal(definitionAt(index, "src/app.js", 20), null);
  assert.deepEqual(ancestors(index, "inner"), ["inner", "main", "f:app", "d:src"]);
  assert.deepEqual(search(index, "ad").map((n) => n.id), ["add"]);
});

test("an area highlights its files and the folders around them", () => {
  const index = indexGraph({
    nodes: [
      { id: "dir:web", type: "folder", name: "web", path: "web" },
      { id: "file:web/a.js", type: "file", name: "a.js", path: "web/a.js" },
      { id: "file:b.js", type: "file", name: "b.js", path: "b.js" },
    ],
    edges: [{ source: "dir:web", target: "file:web/a.js", type: "contains" }],
  });
  assert.deepEqual([...focusIds(index, buildView(index, null), ["web/a.js"])], ["dir:web"]);
});

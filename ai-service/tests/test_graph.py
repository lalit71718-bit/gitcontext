"""Tests for the code analyzer, on a small project with known answers."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from app.step8_graph import store
from app.step8_graph.builder import build_graph, resolve_path

PROJECT = [
    ("src/utils/math.js", "export function add(a, b) { return a + b; }\nexport const double = (n) => add(n, n);\n"),
    ("src/utils/index.js", "export * from './math';\n"),
    ("src/Button.jsx", "export default function Button() { return <button>ok</button>; }\n"),
    ("src/App.jsx", """import React from 'react';
import Button from './Button';
import { double as twice } from './utils';
import * as math from './utils/math';

export default function App({ add }) {
  const run = () => twice(2);
  math.add(1, 2);
  add(3);
  run();
  return <Button />;
}
"""),
    ("src/service.ts", """import { add } from './utils/math';
export class Service {
  total(n: number): number { return this.round(add(n, 1)); }
  round(n: number) { return Math.round(n); }
}
const express = require('express');
"""),
    ("README.md", "# demo\n"),
]


def calls(graph):
    names = {n["id"]: f"{n.get('path', '')}:{n['name']}" for n in graph["nodes"]}
    return {(names[e["source"]], names[e["target"]]) for e in graph["edges"] if e["type"] == "calls"}


class GraphTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.graph = build_graph(PROJECT)

    def test_files_folders_and_functions_are_found(self):
        stats = self.graph["stats"]
        self.assertEqual((stats["files"], stats["analyzed"], stats["folders"]), (6, 5, 2))
        self.assertEqual(stats["classes"], 1)
        names = {n["name"] for n in self.graph["nodes"] if n["type"] == "function"}
        self.assertEqual(names, {"add", "double", "Button", "App", "run", "Service.total", "Service.round"})
        self.assertEqual(stats["partial"], 0)

    def test_imports_link_files_and_packages(self):
        links = {(e["source"], e["target"]) for e in self.graph["edges"] if e["type"] == "imports"}
        self.assertIn(("file:src/App.jsx", "file:src/Button.jsx"), links)
        self.assertIn(("file:src/App.jsx", "file:src/utils/index.js"), links)
        self.assertIn(("file:src/App.jsx", "package:react"), links)
        self.assertIn(("file:src/service.ts", "package:express"), links)

    def test_calls_are_followed_across_files(self):
        found = calls(self.graph)
        for expected in [
            ("src/utils/math.js:double", "src/utils/math.js:add"),
            ("src/App.jsx:run", "src/utils/math.js:double"),  # alias through "export *"
            ("src/App.jsx:App", "src/utils/math.js:add"),  # namespace import
            ("src/App.jsx:App", "src/App.jsx:run"),  # inner function
            ("src/App.jsx:App", "src/Button.jsx:Button"),  # component
            ("src/service.ts:Service.total", "src/service.ts:Service.round"),
            ("src/service.ts:Service.total", "src/utils/math.js:add"),
        ]:
            self.assertIn(expected, found)

    def test_a_parameter_is_not_mistaken_for_an_import(self):
        add_calls = [e for e in self.graph["edges"] if e["type"] == "calls" and e["source"].startswith("function:src/App.jsx#App")
                     and "math.js#add" in e["target"]]
        self.assertEqual(add_calls[0]["lines"], [8])  # math.add on line 8, not the parameter on line 9
        self.assertGreaterEqual(self.graph["stats"]["calls_unresolved"], 2)

    def test_relative_paths_are_resolved(self):
        files = {"a/b.ts", "a/c/index.tsx"}
        self.assertEqual(resolve_path("a/x.ts", "./b.js", files), "a/b.ts")
        self.assertEqual(resolve_path("a/x.ts", "./c", files), "a/c/index.tsx")
        self.assertIsNone(resolve_path("a/x.ts", "react", files))

    def test_broken_and_deeply_nested_files_do_not_stop_analysis(self):
        deep = "const x = " + "[" * 3000 + "]" * 3000 + ";"
        graph = build_graph([("bad.js", "function ( {"), ("deep.js", deep), ("ok.js", "function ok() {}")])
        self.assertEqual(graph["stats"]["analyzed"], 3)
        self.assertEqual(graph["stats"]["partial"], 1)

    def test_graphs_are_saved_and_removed(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(store, "GRAPH_DIR", Path(temp)):
            self.assertIsNone(store.load_graph("r1"))
            store.save_graph("r1", {"nodes": []})
            self.assertEqual(store.load_graph("r1"), {"nodes": []})
            store.delete_graph("r1")
            self.assertIsNone(store.load_graph("r1"))


if __name__ == "__main__":
    unittest.main()

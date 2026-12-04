"""Tests for technology detection and explanations. No model is called."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from app.step3_chunking.code_chunker import Chunk
from app.step5_retrieval import retriever, vector_store
from app.step5_retrieval.rebuild import source_files
from app.step6_rag.explain import build_prompt
from app.step8_graph import store
from app.step8_graph.stack import detect

FILES = {
    "web/package.json": '{"dependencies": {"react": "1", "three": "1", "left-pad": "1"}, "devDependencies": {"vite": "1"}}',
    "web/src/App.jsx": 'import { useState } from "react";\nimport * as THREE from "three/addons";\nimport x from "./local";',
    "api/requirements.txt": "fastapi==1.0\nqdrant_client>=1\n# comment",
    "api/main.py": "from fastapi import FastAPI\nimport os",
    "api/Dockerfile": "FROM python:3.12",
    "api/tests/test_main.py": "import unittest",
}


def area(result, key):
    return {t["name"]: t for t in next(a for a in result["areas"] if a["key"] == key)["technologies"]}


class StackTests(unittest.TestCase):
    def test_technologies_are_grouped_with_evidence(self):
        result = detect(FILES)
        react = area(result, "frontend")["React"]
        self.assertEqual(react["files"], ["web/src/App.jsx"])
        self.assertEqual(react["declared_in"], ["web/package.json"])
        self.assertIn("Three.js", area(result, "frontend"))
        self.assertEqual(area(result, "backend")["FastAPI"]["files"], ["api/main.py"])
        self.assertEqual(area(result, "ai")["Qdrant"]["files"], [])  # declared only
        self.assertIn("Docker", area(result, "devops"))
        self.assertIn("Test files", area(result, "testing"))
        self.assertEqual(area(result, "database"), {})
        self.assertEqual(result["other"], ["left-pad"])

    def test_package_families_are_recognised(self):
        result = detect({"package.json": '{"dependencies": {"@fontsource/inter": "1"}}'})
        self.assertIn("Web fonts", area(result, "frontend"))
        self.assertEqual(result["other"], [])

    def test_broken_manifest_is_ignored(self):
        self.assertEqual(detect({"package.json": "{not json"})["other"], [])

    def test_stored_pieces_become_files_again(self):
        chunks = [{"path": "a.js", "start_line": 1, "end_line": 2, "text": "one\ntwo"},
                  {"path": "a.js", "start_line": 3, "end_line": 3, "text": "three"}]
        self.assertEqual(source_files(chunks), {"a.js": "one\ntwo\nthree"})

    def test_prompt_contains_only_the_chosen_technology(self):
        frontend = detect(FILES)["areas"][0]
        prompt = build_prompt(FILES, frontend, "React")
        self.assertIn('<file path="web/src/App.jsx">', prompt)
        self.assertNotIn("Three.js", prompt)
        self.assertIsNone(build_prompt(FILES, frontend, "Django"))


class GraphRecoveryTests(unittest.TestCase):
    def test_a_lost_graph_is_rebuilt_from_stored_pieces(self):
        chunks = [{"path": "a.js", "start_line": 1, "end_line": 1, "text": "export function hello() {}"}]
        with tempfile.TemporaryDirectory() as folder, patch.object(store, "GRAPH_DIR", Path(folder)):
            with patch.object(vector_store, "list_chunks", return_value=chunks):
                graph = retriever.code_graph("demo")
            self.assertEqual(graph["stats"]["functions"], 1)
            with patch.object(vector_store, "list_chunks", return_value=[]):
                self.assertIsNone(retriever.code_graph("never-indexed"))


class ReuseTests(unittest.TestCase):
    def test_only_changed_pieces_are_calculated(self):
        old = Chunk("a.js", 1, 1, "", "same")
        new = Chunk("b.js", 1, 1, "", "changed")
        with patch.object(vector_store, "stored_vectors", return_value={("a.js", "", "same"): [1.0]}):
            with patch.object(retriever, "embed_documents", return_value=[[2.0]]) as embed:
                self.assertEqual(retriever.embed_chunks("demo", [old, new]), [[1.0], [2.0]])
        embed.assert_called_once_with(["b.js \nchanged"])


if __name__ == "__main__":
    unittest.main()

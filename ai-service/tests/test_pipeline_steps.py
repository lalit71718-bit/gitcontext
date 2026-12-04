"""Tests for steps 1 to 3. They need no installed libraries."""
import tempfile
import unittest
from pathlib import Path

from app.step1_ingestion.repo_loader import is_indexable, load_repository, resolve_folder
from app.step2_parsing.code_parser import find_symbols
from app.step3_chunking.code_chunker import MAX_CHARS, chunk_file
from app.step6_rag.prompt import MAX_LISTED_FILES, build_overview


class IngestionTests(unittest.TestCase):
    def test_secrets_and_dependencies_are_skipped(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "node_modules").mkdir()
            (root / "node_modules" / "x.js").write_text("x")
            (root / ".env").write_text("SECRET=1")
            (root / "app.js").write_text("const a = 1;")
            self.assertEqual([path for path, _ in load_repository(root)], ["app.js"])
        self.assertFalse(is_indexable("config/.env.production"))

    def test_folders_outside_the_root_are_refused(self):
        with tempfile.TemporaryDirectory() as temp:
            with self.assertRaises(PermissionError):
                resolve_folder("..", temp)
            with self.assertRaises(PermissionError):
                resolve_folder("project", "")


class ParsingAndChunkingTests(unittest.TestCase):
    def test_symbols_are_found(self):
        python = "class A:\n    def run(self):\n        pass\n"
        self.assertEqual(find_symbols("a.py", python), [(1, "A"), (2, "A.run")])
        js = "export async function login() {}\nconst logout = async () => {};\n"
        self.assertEqual(find_symbols("a.js", js), [(1, "login"), (2, "logout")])

    def test_every_line_is_covered_with_correct_numbers(self):
        lines = [f"value_{n} = {n}" for n in range(1, 101)]
        chunks = chunk_file("big.py", "\n".join(lines))
        covered = {n for c in chunks for n in range(c.start_line, c.end_line + 1)}
        self.assertEqual(covered, set(range(1, 101)))
        for chunk in chunks:
            self.assertEqual(chunk.text.split("\n")[0], lines[chunk.start_line - 1])

    def test_long_lines_are_not_lost(self):
        text = "x" * (MAX_CHARS * 2 + 10)
        self.assertEqual("".join(c.text for c in chunk_file("min.js", text)), text)

    def test_empty_files_give_no_chunks(self):
        self.assertEqual(chunk_file("empty.py", "\n\n"), [])


class OverviewTests(unittest.TestCase):
    def test_files_are_counted_by_language(self):
        overview = build_overview(["src/a.jsx", "src/b.jsx", "main.py", "LICENSE"])
        self.assertIn("Indexed files: 4", overview)
        self.assertIn("JavaScript (JSX): 2", overview)
        self.assertIn("Python: 1", overview)
        self.assertIn("Other: 1", overview)

    def test_long_file_lists_are_shortened(self):
        overview = build_overview([f"f{n}.py" for n in range(MAX_LISTED_FILES + 5)])
        self.assertIn("and 5 more files", overview)


if __name__ == "__main__":
    unittest.main()

"""Tests for the code review and follow-up questions. No model calls are made."""
import unittest
from unittest.mock import patch

from app.step6_rag import review
from app.step6_rag.llm import LLMError
from app.step6_rag.pipeline import search_text
from app.step6_rag.prompt import build_prompt


def chunk(path, start, end, text):
    return {"path": path, "start_line": start, "end_line": end, "text": text, "symbol": ""}


class ReviewTests(unittest.TestCase):
    def test_overlapping_pieces_become_numbered_lines(self):
        files = review.rebuild_files([chunk("a.py", 2, 3, "two\nthree"), chunk("a.py", 1, 2, "one\ntwo")])
        self.assertEqual(files["a.py"], "1| one\n2| two\n3| three")

    def test_large_files_are_split_without_losing_lines(self):
        text = "\n".join(f"{n}| " + "x" * 100 for n in range(1000))
        batches = review.make_batches({"big.py": text})
        self.assertGreater(len(batches), 1)
        self.assertEqual("\n".join(part for batch in batches for _, part in batch), text)
        self.assertTrue(all(len(part) <= review.BATCH_CHARS for batch in batches for _, part in batch))

    def test_only_code_is_reviewed(self):
        chunks = [chunk("a.py", 1, 1, "x = 1"), chunk("README.md", 1, 1, "# hi")]
        with patch.object(review, "list_chunks", return_value=chunks), patch.object(review, "generate", return_value="ok"):
            result = review.review_repository("demo")
        self.assertEqual((result["reviewed"], result["total"]), (1, 1))

    def test_input_repeated_by_the_model_is_removed(self):
        reply = """<file path="a.py"> 1| x </file><file path="b.py">
2| y
</file>
### Low: real finding"""
        chunks = [chunk("a.py", 1, 1, "x")]
        with patch.object(review, "list_chunks", return_value=chunks), patch.object(review, "generate", return_value=reply):
            report = review.review_repository("demo")["report"]
        self.assertNotIn("<file", report)
        self.assertIn("### Low: real finding", report)

    def test_finished_parts_are_kept_when_the_limit_is_reached(self):
        big = "y" * 100
        chunks = [chunk(name, 1, 300, "\n".join([big] * 300)) for name in ("a.py", "b.py")]
        replies = ["Found one", LLMError(429, "Gemini free limit reached")]
        with patch.object(review, "list_chunks", return_value=chunks), patch.object(review, "generate", side_effect=replies):
            result = review.review_repository("demo")
        self.assertEqual((result["reviewed"], result["total"]), (1, 2))
        self.assertIn("stopped early", result["report"])
        self.assertIn("`b.py`", result["report"])

    def test_a_failure_at_the_start_is_reported(self):
        with patch.object(review, "list_chunks", return_value=[chunk("a.py", 1, 1, "x")]), \
                patch.object(review, "generate", side_effect=LLMError(429, "limit")):
            with self.assertRaises(LLMError):
                review.review_repository("demo")


class FollowUpTests(unittest.TestCase):
    def test_the_previous_question_helps_the_search(self):
        history = [{"role": "USER", "content": "Where is login?"}, {"role": "ASSISTANT", "content": "auth.js"}]
        self.assertEqual(search_text("Explain more", history), "Where is login?\nExplain more")

    def test_history_and_activity_are_in_the_prompt(self):
        prompt = build_prompt("Why?", [], ["a.py"], [{"role": "USER", "content": "Earlier"}], "commit list")
        self.assertIn("USER: Earlier", prompt)
        self.assertIn("<recent_activity>\ncommit list", prompt)
        self.assertTrue(prompt.endswith("Question: Why?"))


if __name__ == "__main__":
    unittest.main()

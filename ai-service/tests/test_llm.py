"""Gemini client tests. No request leaves the computer and no real key is used."""
import unittest
from dataclasses import replace
from unittest.mock import patch

import httpx

from app.config import settings
from app.step6_rag import llm


class GeminiTests(unittest.TestCase):
    def use(self, **changes):
        values = {"llm_provider": "gemini", "gemini_api_key": "test-only-value", **changes}
        patcher = patch.object(llm, "settings", replace(settings, **values))
        patcher.start()
        self.addCleanup(patcher.stop)

    def reply(self, status, body):
        return patch.object(llm.httpx, "post", return_value=httpx.Response(status, json=body))

    def test_answer_is_read_and_key_is_not_in_the_address(self):
        self.use()
        body = {"candidates": [{"content": {"parts": [{"text": "In auth.js [1]"}]}, "finishReason": "STOP"}]}
        with self.reply(200, body) as post:
            self.assertEqual(llm.generate("rules", "question"), "In auth.js [1]")
        self.assertNotIn("test-only-value", post.call_args.args[0])
        self.assertEqual(post.call_args.kwargs["headers"]["x-goog-api-key"], "test-only-value")
        self.assertEqual(post.call_args.kwargs["json"]["systemInstruction"]["parts"][0]["text"], "rules")

    def test_missing_key(self):
        self.use(gemini_api_key="")
        with self.assertRaises(llm.LLMError) as caught:
            llm.generate("rules", "question")
        self.assertEqual(caught.exception.status, 503)

    def test_errors_are_translated(self):
        self.use()
        for status, body, expected in [(429, {}, 429), (403, {}, 503), (500, {}, 502), (200, {"candidates": []}, 502)]:
            with self.reply(status, body), self.assertRaises(llm.LLMError) as caught:
                llm.generate("rules", "question")
            self.assertEqual(caught.exception.status, expected)

    def test_busy_service_is_retried(self):
        self.use()
        busy = httpx.Response(503, json={})
        good = httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "ok"}]}}]})
        with patch.object(llm.httpx, "post", side_effect=[busy, good]), patch.object(llm.time, "sleep") as sleep:
            self.assertEqual(llm.generate("rules", "question"), "ok")
        sleep.assert_called_once_with(2)


if __name__ == "__main__":
    unittest.main()

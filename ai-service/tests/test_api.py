"""API tests that need the installed libraries but no model download and no Claude calls."""
import unittest
from dataclasses import replace
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient
from qdrant_client.http.exceptions import ResponseHandlingException, UnexpectedResponse

from app.config import settings
from app.main import app, describe_qdrant_error
from app.step6_rag.llm import LLMError
from app.step7_api import routes

KEY = "test-only-service-key"
BODY = {"repo_id": "demo", "question": "Where is login?"}


class ApiTests(unittest.TestCase):
    def setUp(self):
        patcher = patch.object(routes, "settings", replace(settings, service_key=KEY, repos_root=""))
        patcher.start()
        self.addCleanup(patcher.stop)
        self.client = TestClient(app)
        self.headers = {"X-Service-Key": KEY}

    def test_health_is_open(self):
        self.assertEqual(self.client.get("/health").status_code, 200)

    def test_service_key_is_required(self):
        self.assertEqual(self.client.post("/ask", json=BODY).status_code, 401)

    def test_bad_input_is_rejected(self):
        response = self.client.post("/search", json={"repo_id": "a/b", "question": ""}, headers=self.headers)
        self.assertEqual(response.status_code, 422)

    def test_folder_indexing_is_off_without_a_root(self):
        response = self.client.post("/index/folder", json={"repo_id": "demo", "folder": "."}, headers=self.headers)
        self.assertEqual(response.status_code, 403)

    def test_vector_database_errors_are_readable(self):
        error = UnexpectedResponse(403, "Forbidden", b"", httpx.Headers())
        with patch.object(routes, "answer_question", side_effect=error):
            response = self.client.post("/ask", json=BODY, headers=self.headers)
        self.assertEqual(response.status_code, 503)
        self.assertIn("QDRANT_API_KEY", response.json()["detail"])

    def test_vector_database_problems_are_named(self):
        missing = UnexpectedResponse(404, "Not Found", b"", httpx.Headers())
        self.assertIn("404", describe_qdrant_error(missing))
        broken = UnexpectedResponse(400, "Bad Request", b"Index required", httpx.Headers())
        self.assertIn("Index required", describe_qdrant_error(broken))
        offline = ResponseHandlingException(httpx.ConnectError("no route"))
        self.assertIn("ConnectError", describe_qdrant_error(offline))

    def test_model_errors_become_http_errors(self):
        with patch.object(routes, "answer_question", side_effect=LLMError(503, "Claude is not configured")):
            response = self.client.post("/ask", json=BODY, headers=self.headers)
        self.assertEqual(response.status_code, 503)


if __name__ == "__main__":
    unittest.main()

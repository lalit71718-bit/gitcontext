"""Step 6b: ask a language model. LLM_PROVIDER chooses Gemini or Claude."""
import time

import anthropic
import httpx

from app.config import settings

GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
RETRY_WAITS = (2, 5, 10)  # seconds to wait when Gemini is busy
CUT_OFF = "\n\n(The answer was cut off because it reached the length limit.)"


class LLMError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


def generate(system: str, prompt: str) -> str:
    if settings.llm_provider == "gemini":
        return _ask_gemini(system, prompt)
    if settings.llm_provider == "claude":
        return _ask_claude(system, prompt)
    raise LLMError(503, "LLM_PROVIDER must be gemini or claude")


def _ask_gemini(system: str, prompt: str) -> str:
    if not settings.gemini_api_key:
        raise LLMError(503, "Gemini is not configured. Set GEMINI_API_KEY.")
    for wait in (*RETRY_WAITS, None):
        try:
            response = httpx.post(
                GEMINI_URL.format(model=settings.gemini_model),
                # The key goes in a header, so it does not appear in logged addresses
                headers={"x-goog-api-key": settings.gemini_api_key},
                json={
                    "systemInstruction": {"parts": [{"text": system}]},
                    "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                    "generationConfig": {"maxOutputTokens": 16000},
                },
                timeout=120,
            )
        except httpx.HTTPError as error:
            raise LLMError(502, "Could not reach the Gemini API") from error
        # 503 means Google is busy for the moment, so waiting often helps
        if response.status_code != 503 or wait is None:
            break
        time.sleep(wait)

    if response.status_code == 429:
        raise LLMError(429, "Gemini free limit reached, try again later")
    if response.status_code in (401, 403):
        raise LLMError(503, "Gemini rejected the API key")
    if response.status_code == 503:
        raise LLMError(503, "Gemini is busy right now. Try again in a few minutes.")
    if response.status_code == 404:
        raise LLMError(503, "Gemini model not found. Check GEMINI_MODEL.")
    if response.status_code != 200:
        # Google reports an invalid key as 400, so the key is worth checking too
        raise LLMError(502, f"Gemini request failed ({response.status_code}). Check GEMINI_API_KEY and GEMINI_MODEL.")

    candidates = response.json().get("candidates") or []
    if not candidates:
        raise LLMError(502, "Gemini declined to answer this question")
    parts = (candidates[0].get("content") or {}).get("parts") or []
    text = "".join(part.get("text", "") for part in parts if not part.get("thought"))
    if not text:
        raise LLMError(502, f"Gemini returned no answer ({candidates[0].get('finishReason', 'unknown reason')})")
    return text + CUT_OFF if candidates[0].get("finishReason") == "MAX_TOKENS" else text


def _ask_claude(system: str, prompt: str) -> str:
    try:
        # The key is read from ANTHROPIC_API_KEY by the SDK
        response = anthropic.Anthropic().beta.messages.create(
            model=settings.claude_model,
            max_tokens=16000,
            system=system,
            messages=[{"role": "user", "content": prompt}],
            # If a safety check declines the request, the API retries on a fallback model
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
    except anthropic.AuthenticationError as error:
        raise LLMError(503, "Claude API key is invalid") from error
    except anthropic.RateLimitError as error:
        raise LLMError(429, "Claude rate limit reached, try again later") from error
    except anthropic.APIStatusError as error:
        raise LLMError(502, f"Claude request failed ({error.status_code})") from error
    except anthropic.APIConnectionError as error:
        raise LLMError(502, "Could not reach the Claude API") from error
    except (anthropic.AnthropicError, TypeError) as error:
        # Raised when no API key or login is available
        raise LLMError(503, "Claude is not configured. Set ANTHROPIC_API_KEY.") from error

    if response.stop_reason == "refusal":
        raise LLMError(502, "The model declined to answer this question")
    text = "".join(block.text for block in response.content if block.type == "text")
    return text + CUT_OFF if response.stop_reason == "max_tokens" else text

"""Step 3: cut files into small pieces that keep their file name and line numbers."""
from dataclasses import dataclass

from app.step2_parsing.code_parser import find_symbols

MAX_LINES = 40
MAX_CHARS = 1800  # embedding models only read a limited amount of text
OVERLAP = 5


@dataclass(frozen=True)
class Chunk:
    path: str
    start_line: int
    end_line: int
    symbol: str
    text: str


def _split(path: str, lines: list[str], first: int, last: int, symbol: str) -> list[Chunk]:
    chunks = []
    start = first
    while start <= last:
        end, size = start, len(lines[start - 1])
        while end < last and end - start + 1 < MAX_LINES and size + len(lines[end]) + 1 <= MAX_CHARS:
            size += len(lines[end]) + 1
            end += 1
        text = "\n".join(lines[start - 1:end])
        # A single very long line is cut into several pieces so nothing is lost
        for offset in range(0, len(text), MAX_CHARS):
            piece = text[offset:offset + MAX_CHARS]
            if piece.strip():
                chunks.append(Chunk(path, start, end, symbol, piece))
        if end >= last:
            break
        start = max(end - OVERLAP + 1, start + 1)
    return chunks


def _include_comments(lines: list[str], symbols: list[tuple[int, str]]) -> dict[int, str]:
    """Moves each starting point up so the comment above a function stays with it."""
    starts = {1: ""}
    for number, name in symbols:
        while number > 1 and lines[number - 2].lstrip().startswith(("//", "/*", "*", "#")) and number - 1 not in starts:
            number -= 1
        starts[number] = name
    return starts


def _merge_small(lines: list[str], chunks: list[Chunk]) -> list[Chunk]:
    """Joins neighbouring pieces that fit together, so one-line pieces keep their context."""
    merged: list[Chunk] = []
    for chunk in chunks:
        previous = merged[-1] if merged else None
        if previous and chunk.start_line == previous.end_line + 1:
            text = "\n".join(lines[previous.start_line - 1:chunk.end_line])
            small = previous.end_line - previous.start_line < 4 or chunk.end_line - chunk.start_line < 3
            if small and chunk.end_line - previous.start_line < MAX_LINES and len(text) <= MAX_CHARS:
                symbol = ", ".join(filter(None, [previous.symbol, chunk.symbol]))
                merged[-1] = Chunk(chunk.path, previous.start_line, chunk.end_line, symbol, text)
                continue
        merged.append(chunk)
    return merged


def chunk_file(path: str, text: str) -> list[Chunk]:
    text = text.replace("\r\n", "\n").rstrip("\n")
    if not text.strip():
        return []
    lines = text.split("\n")
    symbols = find_symbols(path, text)
    if path.lower().endswith(".md"):  # in Markdown, "#" and "*" are not comments
        starts = {1: "", **dict(symbols)}
    else:
        starts = {1: "", **_include_comments(lines, symbols)}
    ordered = sorted(starts.items())
    chunks = []
    for index, (first, symbol) in enumerate(ordered):
        last = ordered[index + 1][0] - 1 if index + 1 < len(ordered) else len(lines)
        chunks.extend(_split(path, lines, first, last, symbol))
    return _merge_small(lines, chunks)

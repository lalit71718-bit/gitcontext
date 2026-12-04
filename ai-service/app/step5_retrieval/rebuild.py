"""Turns the stored pieces of a repository back into files."""
from app.step3_chunking.code_chunker import MAX_CHARS


def _rebuild(chunks: list[dict]) -> dict[str, list[str]]:
    """Puts the stored pieces back together, line by line."""
    files: dict[str, dict[int, str]] = {}
    long_lines = {(c["path"], c["start_line"]) for c in chunks
                  if c["start_line"] == c["end_line"] and len(c["text"]) >= MAX_CHARS}
    for chunk in chunks:
        lines = files.setdefault(chunk["path"], {})
        for number, text in enumerate(chunk["text"].split("\n"), start=chunk["start_line"]):
            lines[number] = "(very long line left out)" if (chunk["path"], number) in long_lines else text
    return {path: [lines.get(n, "") for n in range(1, max(lines) + 1)] for path, lines in files.items()}


def source_files(chunks: list[dict]) -> dict[str, str]:
    return {path: "\n".join(lines) for path, lines in _rebuild(chunks).items()}


def rebuild_files(chunks: list[dict]) -> dict[str, str]:
    """The same files with numbered lines, so findings can point at them."""
    return {path: "\n".join(f"{n}| {line}" for n, line in enumerate(lines, start=1))
            for path, lines in _rebuild(chunks).items()}

"""Step 2: find where functions, classes and headings begin."""
import ast
import re

JS_PATTERN = re.compile(
    r"^(?:export\s+)?(?:default\s+)?(?:"
    r"(?:async\s+)?function\s*\*?\s*(?P<function>\w+)"
    r"|class\s+(?P<class>\w+)"
    r"|(?:const|let)\s+(?P<variable>\w+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|\w+)\s*=>"
    r")"
)
HEADING = re.compile(r"^#{1,6}\s+(?P<title>.+)")


def _python_symbols(text: str) -> list[tuple[int, str]]:
    try:
        tree = ast.parse(text)
    except (SyntaxError, ValueError):
        return []
    kinds = (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)
    symbols = []

    def visit(node, prefix=""):
        for child in node.body:
            if not isinstance(child, kinds):
                continue
            start = min([child.lineno] + [d.lineno for d in child.decorator_list])
            symbols.append((start, prefix + child.name))
            if isinstance(child, ast.ClassDef):
                visit(child, f"{child.name}.")

    visit(tree)
    return symbols


def find_symbols(path: str, text: str) -> list[tuple[int, str]]:
    """Returns (line number, name) pairs in file order. Line numbers start at 1."""
    lower = path.lower()
    if lower.endswith(".py"):
        return sorted(_python_symbols(text))
    if lower.endswith((".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs")):
        pattern = JS_PATTERN
    elif lower.endswith(".md"):
        pattern = HEADING
    else:
        return []
    symbols = []
    for number, line in enumerate(text.split("\n"), start=1):
        match = pattern.match(line)
        if match:
            symbols.append((number, next(value for value in match.groupdict().values() if value)))
    return symbols

"""Joins the facts of all files into one graph of nodes and links.

A link is only added when the code shows where it goes. Calls that cannot be followed
are counted as unresolved instead of being guessed.
"""
import posixpath
from collections import Counter

from app.step8_graph import javascript
from app.step8_graph.facts import FileFacts

# To support another language, add its analyzer here
ANALYZERS = {suffix: javascript.analyze for suffix in javascript.EXTENSIONS}
RESOLVE_SUFFIXES = (".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs")
ALIAS_PREFIXES = ("@/", "~/", "#")  # project shortcuts that need build settings to follow
MAX_FOLLOW = 6  # how many "export from" steps are followed


def _package_name(source: str) -> str:
    parts = source.split("/")
    return "/".join(parts[:2]) if source.startswith("@") else parts[0]


def resolve_path(importer: str, source: str, files: set[str]) -> str | None:
    """Finds which repository file a relative import points to."""
    if not source.startswith("."):
        return None
    base = posixpath.normpath(posixpath.join(posixpath.dirname(importer), source))
    stem, suffix = posixpath.splitext(base)
    candidates = [base, *(base + s for s in RESOLVE_SUFFIXES)]
    if suffix in (".js", ".jsx"):  # TypeScript projects often write ".js" for a ".ts" file
        candidates += [stem + ".ts", stem + ".tsx"]
    candidates += [posixpath.join(base, "index" + s) for s in RESOLVE_SUFFIXES]
    return next((c for c in candidates if c in files), None)


class _Builder:
    def __init__(self, facts: list[FileFacts], all_paths: set[str]):
        self.facts = {f.path: f for f in facts}
        self.paths = all_paths
        self.nodes: dict[str, dict] = {}
        self.edges: dict[tuple[str, str, str], dict] = {}
        self.ids: dict[str, list[str]] = {}  # file -> node id of each definition

    def node(self, node_id: str, kind: str, name: str, **extra) -> str:
        self.nodes.setdefault(node_id, {"id": node_id, "type": kind, "name": name, **extra})
        return node_id

    def edge(self, source: str, target: str, kind: str, line: int | None = None, certainty: str = "certain") -> None:
        key = (source, target, kind)
        found = self.edges.setdefault(
            key, {"source": source, "target": target, "type": kind, "certainty": certainty, "lines": []}
        )
        if line is not None and line not in found["lines"]:
            found["lines"].append(line)

    def folder(self, path: str) -> str | None:
        if not path:
            return None
        node_id = self.node(f"dir:{path}", "folder", posixpath.basename(path), path=path)
        parent = self.folder(posixpath.dirname(path))
        if parent:
            self.edge(parent, node_id, "contains")
        return node_id

    def add_files(self) -> None:
        for path in sorted(self.paths):
            facts = self.facts.get(path)
            file_id = self.node(
                f"file:{path}", "file", posixpath.basename(path), path=path,
                language=facts.language if facts else None,
                lines=facts.lines if facts else None,
                analyzed=facts is not None,
                partial=facts.partial if facts else False,
            )
            parent = self.folder(posixpath.dirname(path))
            if parent:
                self.edge(parent, file_id, "contains")
        for path, facts in self.facts.items():
            ids = []
            for definition in facts.definitions:
                node_id = f"{definition.kind}:{path}#{definition.name}@{definition.start_line}:{len(ids)}"
                self.node(node_id, definition.kind, definition.name, path=path,
                          start_line=definition.start_line, end_line=definition.end_line)
                parent = ids[definition.parent] if definition.parent is not None else f"file:{path}"
                self.edge(parent, node_id, "contains")
                ids.append(node_id)
            self.ids[path] = ids

    def add_imports(self) -> None:
        for path, facts in self.facts.items():
            for item in [*facts.imports, *facts.reexports]:
                target = resolve_path(path, item.source, self.paths)
                if target:
                    self.edge(f"file:{path}", f"file:{target}", "imports", item.line)
                elif not item.source.startswith((".", "/", *ALIAS_PREFIXES)):
                    name = _package_name(item.source)
                    self.edge(f"file:{path}", self.node(f"package:{name}", "package", name), "imports", item.line)

    def top_level(self, path: str, name: str) -> str | None:
        facts = self.facts[path]
        for index, definition in enumerate(facts.definitions):
            if definition.parent is None and definition.name == name:
                return self.ids[path][index]
        return None

    def exported(self, path: str, name: str, depth: int = 0) -> str | None:
        """The definition that another file receives when it imports `name` from `path`."""
        if path not in self.facts or depth > MAX_FOLLOW:
            return None
        facts = self.facts[path]
        if name in facts.exports:
            local = facts.exports[name]
            return self.top_level(path, local) or self.imported(path, local, depth + 1)
        if name != "default" and (found := self.top_level(path, name)) and facts.language and not facts.exports:
            return found  # older "module.exports" files declare no export statements
        for item in facts.reexports:
            target = resolve_path(path, item.source, self.paths)
            for alias, original in item.names:
                if target and alias == name:
                    return self.exported(target, original, depth + 1)
                if target and alias == "*" and name != "default":
                    if found := self.exported(target, name, depth + 1):
                        return found
        return None

    def imported(self, path: str, local: str, depth: int = 0) -> str | None:
        for item in self.facts[path].imports:
            for alias, original in item.names:
                if alias == local and original != "*":
                    target = resolve_path(path, item.source, self.paths)
                    return self.exported(target, original, depth) if target else None
        return None

    def resolve_call(self, path: str, target: str, caller: int | None) -> str | None:
        facts = self.facts[path]
        head, _, member = target.partition(".")
        scopes = []
        while caller is not None:
            scopes.append(caller)
            caller = facts.definitions[caller].parent

        if head == "this":
            owner = next((facts.definitions[s].name for s in scopes if facts.definitions[s].kind == "class"), None)
            wanted = f"{owner}.{member}"
            return next((self.ids[path][i] for i, d in enumerate(facts.definitions) if owner and d.name == wanted), None)

        # Look from the innermost function outwards, as JavaScript does
        for scope in [*scopes, None]:
            if not member:
                for index, definition in enumerate(facts.definitions):
                    if definition.parent == scope and definition.name == head:
                        return self.ids[path][index]
            names = facts.local_names if scope is None else facts.definitions[scope].local_names
            if head in names:
                return None  # a parameter or variable, so its value is unknown here

        if not member:
            return self.imported(path, head)
        for item in facts.imports:  # helpers.save() after: import * as helpers from "./helpers"
            for alias, original in item.names:
                if alias == head and original == "*":
                    file = resolve_path(path, item.source, self.paths)
                    return self.exported(file, member) if file else None
        # ClassName.method() on a class that is local or imported
        class_id = self.top_level(path, head) or self.imported(path, head)
        if class_id and self.nodes[class_id]["type"] == "class":
            wanted = f"{self.nodes[class_id]['name']}.{member}"
            other = self.nodes[class_id]["path"]
            return next((i for i in self.ids[other] if self.nodes[i]["name"] == wanted), None)
        return None

    def add_calls(self) -> tuple[int, int]:
        resolved = unresolved = 0
        for path, facts in self.facts.items():
            for call in facts.calls:
                target = self.resolve_call(path, call.target, call.caller)
                if target is None:
                    unresolved += 1
                    continue
                source = self.ids[path][call.caller] if call.caller is not None else f"file:{path}"
                self.edge(source, target, "calls", call.line)
                resolved += 1
        return resolved, unresolved


def build_graph(files: list[tuple[str, str]]) -> dict:
    facts, failed = [], []
    for path, text in files:
        analyzer = ANALYZERS.get(posixpath.splitext(path)[1].lower())
        if analyzer is None:
            continue
        try:
            facts.append(analyzer(path, text))
        except Exception:  # one unreadable file must not stop the rest
            failed.append(path)

    builder = _Builder(facts, {path for path, _ in files})
    builder.add_files()
    builder.add_imports()
    resolved, unresolved = builder.add_calls()

    kinds = Counter(node["type"] for node in builder.nodes.values())
    return {
        "nodes": list(builder.nodes.values()),
        "edges": list(builder.edges.values()),
        "stats": {
            "files": kinds["file"],
            "analyzed": len(facts),
            "partial": sum(f.partial for f in facts),
            "failed": failed,
            "folders": kinds["folder"],
            "functions": kinds["function"],
            "classes": kinds["class"],
            "packages": kinds["package"],
            "imports": sum(e["type"] == "imports" for e in builder.edges.values()),
            "calls_resolved": resolved,
            "calls_unresolved": unresolved,
        },
    }

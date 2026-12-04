"""Analyzer for JavaScript, JSX and TypeScript, using the tree-sitter parser."""
import tree_sitter_javascript
import tree_sitter_typescript
from tree_sitter import Language, Node, Parser

from app.step8_graph.facts import Call, Definition, FileFacts, Import

_JAVASCRIPT = Language(tree_sitter_javascript.language())
_TYPESCRIPT = Language(tree_sitter_typescript.language_typescript())
_TSX = Language(tree_sitter_typescript.language_tsx())

EXTENSIONS = {
    ".js": ("JavaScript", _JAVASCRIPT),
    ".jsx": ("JavaScript", _JAVASCRIPT),
    ".mjs": ("JavaScript", _JAVASCRIPT),
    ".cjs": ("JavaScript", _JAVASCRIPT),
    ".ts": ("TypeScript", _TYPESCRIPT),
    ".tsx": ("TypeScript", _TSX),
}
FUNCTION_VALUES = {"arrow_function", "function_expression", "function", "generator_function"}
FUNCTION_DECLARATIONS = {"function_declaration", "generator_function_declaration"}
CLASS_DECLARATIONS = {"class_declaration", "abstract_class_declaration"}


def _text(node: Node | None) -> str:
    return node.text.decode("utf-8", errors="replace") if node else ""


def _string(node: Node | None) -> str:
    return _text(node).strip("'\"`")


def _pattern_names(node: Node | None) -> list[str]:
    """Every variable name introduced by a pattern such as a, {b, c: d} or [e]."""
    if node is None:
        return []
    if node.type in ("identifier", "shorthand_property_identifier_pattern"):
        return [_text(node)]
    if node.type == "pair_pattern":
        return _pattern_names(node.child_by_field_name("value"))
    if node.type in ("assignment_pattern", "object_assignment_pattern"):
        return _pattern_names(node.child_by_field_name("left"))
    if node.type in ("required_parameter", "optional_parameter"):
        return _pattern_names(node.child_by_field_name("pattern"))
    if node.type in ("object_pattern", "array_pattern", "rest_pattern", "formal_parameters"):
        return [name for child in node.named_children for name in _pattern_names(child)]
    return []


def _require_source(node: Node | None) -> str:
    """Returns "x" for require("x") or await import("x"), otherwise an empty string."""
    if node is not None and node.type == "await_expression":
        node = node.named_children[0] if node.named_children else None
    if node is None or node.type != "call_expression":
        return ""
    function = node.child_by_field_name("function")
    arguments = node.child_by_field_name("arguments")
    if _text(function) not in ("require", "import") or not arguments or not arguments.named_children:
        return ""
    first = arguments.named_children[0]
    return _string(first) if first.type == "string" else ""


def _read_import(node: Node) -> Import:
    found = Import(_string(node.child_by_field_name("source")), node.start_point[0] + 1)
    for clause in (c for c in node.named_children if c.type == "import_clause"):
        for part in clause.named_children:
            if part.type == "identifier":
                found.names.append((_text(part), "default"))
            elif part.type == "namespace_import":
                found.names.append((_text(part.named_children[-1]), "*"))
            elif part.type == "named_imports":
                for item in (i for i in part.named_children if i.type == "import_specifier"):
                    original = _text(item.child_by_field_name("name"))
                    alias = _text(item.child_by_field_name("alias")) or original
                    found.names.append((alias, original))
    return found


def _read_export(node: Node, facts: FileFacts) -> None:
    source = node.child_by_field_name("source")
    default = any(child.type == "default" for child in node.children)
    clause = next((c for c in node.named_children if c.type == "export_clause"), None)
    items = [
        (_text(i.child_by_field_name("alias")) or _text(i.child_by_field_name("name")), _text(i.child_by_field_name("name")))
        for i in (clause.named_children if clause else [])
        if i.type == "export_specifier"
    ]
    if source is not None:  # export ... from "./other"
        star = clause is None
        facts.reexports.append(Import(_string(source), node.start_point[0] + 1, [("*", "*")] if star else items))
        return
    facts.exports.update(dict(items))
    declaration = node.child_by_field_name("declaration")
    value = node.child_by_field_name("value")
    if declaration is not None:
        name = declaration.child_by_field_name("name")
        if name is not None:
            facts.exports["default" if default else _text(name)] = _text(name)
        for declarator in (c for c in declaration.named_children if c.type == "variable_declarator"):
            for variable in _pattern_names(declarator.child_by_field_name("name")):
                facts.exports[variable] = variable
    elif default and value is not None:
        if value.type == "identifier":
            facts.exports["default"] = _text(value)
        elif value.type in FUNCTION_VALUES | {"class"}:
            facts.exports["default"] = "default"


def analyze(path: str, text: str) -> FileFacts:
    suffix = path[path.rfind("."):].lower()
    language, grammar = EXTENSIONS[suffix]
    tree = Parser(grammar).parse(text.encode("utf-8"))
    facts = FileFacts(path, language, len(text.splitlines()), partial=tree.root_node.has_error)

    def define(name: str, kind: str, node: Node, parent: int | None) -> int:
        facts.definitions.append(Definition(name, kind, node.start_point[0] + 1, node.end_point[0] + 1, parent))
        return len(facts.definitions) - 1

    def declare(names: list[str], owner: int | None) -> None:
        (facts.local_names if owner is None else facts.definitions[owner].local_names).update(names)

    def parameters(function: Node, owner: int) -> None:
        declare(_pattern_names(function.child_by_field_name("parameters")), owner)
        declare(_pattern_names(function.child_by_field_name("parameter")), owner)

    def enclosing_class(owner: int | None) -> str:
        while owner is not None:
            if facts.definitions[owner].kind == "class":
                return facts.definitions[owner].name
            owner = facts.definitions[owner].parent
        return ""

    # A stack is used instead of recursion, so deeply nested files cannot crash the parser
    stack: list[tuple[Node, int | None]] = [(tree.root_node, None)]
    while stack:
        node, owner = stack.pop()
        kind = node.type
        inside = owner  # the definition that the children belong to
        line = node.start_point[0] + 1

        if kind == "import_statement":
            facts.imports.append(_read_import(node))
        elif kind == "export_statement":
            _read_export(node, facts)
            value = node.child_by_field_name("value")
            if value is not None and value.type in FUNCTION_VALUES:
                inside = define("default", "function", value, owner)
                parameters(value, inside)
                stack.extend((child, inside) for child in reversed(value.named_children))
                continue
        elif kind in FUNCTION_DECLARATIONS:
            inside = define(_text(node.child_by_field_name("name")), "function", node, owner)
            parameters(node, inside)
        elif kind in CLASS_DECLARATIONS:
            inside = define(_text(node.child_by_field_name("name")), "class", node, owner)
        elif kind == "method_definition":
            name = _text(node.child_by_field_name("name"))
            prefix = enclosing_class(owner)
            inside = define(f"{prefix}.{name}" if prefix else name, "function", node, owner)
            parameters(node, inside)
        elif kind == "variable_declarator":
            name_node = node.child_by_field_name("name")
            value = node.child_by_field_name("value")
            required = _require_source(value)
            if required:
                found = Import(required, line)
                if name_node.type == "identifier":
                    found.names.append((_text(name_node), "*"))
                else:
                    for part in name_node.named_children:
                        if part.type == "pair_pattern":
                            found.names.append((_text(part.child_by_field_name("value")), _text(part.child_by_field_name("key"))))
                        else:
                            found.names.extend((name, name) for name in _pattern_names(part))
                facts.imports.append(found)
                continue
            if value is not None and value.type in FUNCTION_VALUES and name_node.type == "identifier":
                inside = define(_text(name_node), "function", node, owner)
                parameters(value, inside)
                stack.extend((child, inside) for child in reversed(value.named_children))
                continue
            declare(_pattern_names(name_node), owner)
        elif kind in FUNCTION_VALUES and owner is not None:
            parameters(node, owner)  # a callback: its parameters hide outer names
        elif kind == "call_expression":
            function = node.child_by_field_name("function")
            required = _require_source(node)
            if required:
                facts.imports.append(Import(required, line))
            elif function is not None and function.type == "identifier":
                facts.calls.append(Call(_text(function), line, owner))
            elif function is not None and function.type == "member_expression":
                obj = function.child_by_field_name("object")
                if obj is not None and obj.type in ("identifier", "this"):
                    facts.calls.append(Call(f"{_text(obj)}.{_text(function.child_by_field_name('property'))}", line, owner))
        elif kind == "new_expression":
            constructor = node.child_by_field_name("constructor")
            if constructor is not None and constructor.type == "identifier":
                facts.calls.append(Call(_text(constructor), line, owner))
        elif kind in ("jsx_opening_element", "jsx_self_closing_element"):
            name = _text(node.child_by_field_name("name"))
            if name[:1].isupper():  # <Button/> uses a component; <div> is plain HTML
                facts.calls.append(Call(name, line, owner))

        stack.extend((child, inside) for child in reversed(node.named_children))

    # An import list is read once, however it was found
    unique = {(i.source, i.line, tuple(i.names)): i for i in facts.imports}
    facts.imports = sorted(unique.values(), key=lambda i: i.line)
    return facts

"""What an analyzer reports about one file. Every language produces these same shapes."""
from dataclasses import dataclass, field


@dataclass
class Definition:
    name: str  # such as "login" or "UserService.login"
    kind: str  # "function" or "class"
    start_line: int
    end_line: int
    parent: int | None = None  # position of the surrounding definition in the same file
    local_names: set[str] = field(default_factory=set)  # parameters and variables inside it


@dataclass
class Import:
    source: str  # the text after "from"
    line: int
    # (name used in this file, name in the other file). "default" and "*" are special.
    names: list[tuple[str, str]] = field(default_factory=list)


@dataclass
class Call:
    target: str  # "save" or "db.save"
    line: int
    caller: int | None = None  # position of the definition that makes the call


@dataclass
class FileFacts:
    path: str
    language: str
    lines: int
    definitions: list[Definition] = field(default_factory=list)
    imports: list[Import] = field(default_factory=list)
    calls: list[Call] = field(default_factory=list)
    exports: dict[str, str] = field(default_factory=dict)  # exported name -> name in this file
    reexports: list[Import] = field(default_factory=list)  # export ... from "./other"
    local_names: set[str] = field(default_factory=set)  # variables declared outside functions
    partial: bool = False  # the file has syntax the parser could not read

"""Splits a complete lab file into the parts shown beside the editor: one per function or class.

The explanation is the docstring (Markdown is fine); its `>>>` examples can be run one by one:

    def agreement(a, b):
        \"\"\"Share of positions where a and b hold the same label.

        Example (a lazy judge):
            >>> agreement([1, 0, 1], [1, 1, 1])
            0.67
        \"\"\"

`# doctest: +SKIP` marks an example whose output depends on the learner's own files: it runs
too, but its output isn't compared with the docstring's.
"""
import ast
import doctest
import inspect
import re
import textwrap

FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)


def split_doc(doc):
    """A docstring as {"explain": Markdown, "note": text in brackets after "Example", "examples": [...]}."""
    doc = inspect.cleandoc(doc or "")
    explain = re.split(r"^\s*>>>", doc, maxsplit=1, flags=re.M)[0].rstrip()
    heading = re.search(r"(?:^|\n)Examples?\b[ \t]*(?:\((.*)\))?[ \t]*:$", explain)
    return {
        "explain": explain[:heading.start()].rstrip() if heading else explain,
        "note": heading[1] or "" if heading else "",
        "examples": [{"source": re.sub(r"\s*# doctest:.*$", "", example.source.rstrip("\n"), flags=re.M),
                      "want": example.want.replace("<BLANKLINE>", "").rstrip("\n"),
                      "yours": bool(example.options.get(doctest.SKIP))}
                     for example in doctest.DocTestParser().get_examples(doc)],
    }


def steps(code):
    """{"intro", "steps": [{"name", "signature", "code", "explain", "note", "examples"}], "main"} or {"error"}."""
    try:
        tree = ast.parse(code)
    except SyntaxError as error:
        return {"error": f"Line {error.lineno}: {error.msg}"}
    lines, found, main = code.splitlines(), [], ""

    def span(node):
        return range(min(n.lineno for n in (node, *getattr(node, "decorator_list", ()))), node.end_lineno + 1)

    def add(node, owner=""):
        methods = [n for n in node.body if isinstance(node, ast.ClassDef) and isinstance(n, FUNCTIONS)
                   and ast.get_docstring(n) and not n.name.startswith("__")]
        # Shown elsewhere: the docstring is the explanation, and a documented method is a part of its own.
        hidden = {i for n in (*methods, *(node.body[:1] if ast.get_docstring(node) else ())) for i in span(n)}
        source = textwrap.dedent("\n".join(lines[i - 1] for i in span(node) if i not in hidden)).rstrip()
        name = owner + node.name
        found.append({"name": name, "code": re.sub(r"\n{3,}", "\n\n", source),
                      "signature": f"class {name}" if isinstance(node, ast.ClassDef) else f"{name}({ast.unparse(node.args)})",
                      **split_doc(ast.get_docstring(node))})
        for method in methods:
            add(method, name + ".")

    for node in tree.body:
        if isinstance(node, (*FUNCTIONS, ast.ClassDef)):
            add(node)
        elif isinstance(node, ast.If) and "__main__" in ast.unparse(node.test):
            main = "\n".join(lines[node.lineno - 1:node.end_lineno])
    return {"intro": split_doc(ast.get_docstring(tree))["explain"], "steps": found, "main": main}

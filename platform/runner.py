"""Runs a lab file in its own process. server.py starts it in one of three ways:

    python runner.py run <file>                 like `python file.py`
    python runner.py check <file> <checks>      load the file, then run its check script
    python runner.py example <file> <name>      load the file, then run one function's examples

What the file prints goes to the terminal as usual. The rest goes to the folder $BENCH_OUT:
figures as PNG files, and what `check` and `example` found as result.json.

A check script is plain Python with these names ready to use:

    check(label, condition, hint="")   one line of the report; condition is a value or a function
    fn("name"), var("name")            a function or variable of the file, or a clear failure
    printed(f, *args)                  (what f returned, what it printed)
    approx(a, b), filled(value)        nearly equal; an answer that isn't left empty
    ns, src, out                       the file's names, its source text, what it printed

`check` and `example` skip the code under `if __name__ == "__main__":`. Files that aren't
Python (Dockerfile, YAML, Markdown) are checked as text, through `src`.
"""
import contextlib
import io
import json
import os
import runpy
import sys
import traceback
import types
from pathlib import Path


class CheckFailed(Exception):
    pass


def error_text(error, target):
    """The error as Python shows it, starting at the learner's own file instead of this one."""
    tb = error.__traceback__
    while tb and tb.tb_frame.f_code.co_filename != target:
        tb = tb.tb_next
    lines = traceback.format_exception(type(error), error, tb) if tb else traceback.format_exception_only(error)
    return "".join(lines).replace(os.path.dirname(target) + os.sep, "").strip()


def load(target):
    """Run the file as a module, without its main block. Returns the module and what it printed."""
    module = types.ModuleType(Path(target).stem)
    module.__file__ = target
    sys.modules[module.__name__] = module
    printed = io.StringIO()
    with contextlib.redirect_stdout(printed):
        exec(compile(Path(target).read_text(encoding="utf-8"), target, "exec"), module.__dict__)
    return module, printed.getvalue()


def run(target):
    sys.argv = [target]
    try:
        runpy.run_path(target, run_name="__main__")
    except Exception as error:
        print(error_text(error, target), file=sys.stderr)
        sys.exit(1)
    finally:
        if "matplotlib.pyplot" in sys.modules:
            import figures
            figures.show()


def check_file(target, checks):
    results, ns, out = [], {}, ""

    def check(label, condition, hint=""):
        result = {"label": label, "ok": False}
        try:
            with contextlib.redirect_stdout(io.StringIO()):
                result["ok"] = bool(condition() if callable(condition) else condition)
        except CheckFailed as failed:
            result["detail"] = str(failed)
        except Exception as error:
            result["detail"] = f"{type(error).__name__}: {error}"
        if hint and not result["ok"]:
            result["hint"] = hint
        results.append(result)
        return result["ok"]

    def var(name):
        if name not in ns:
            raise CheckFailed(f"Define a variable called `{name}`.")
        return ns[name]

    def fn(name):
        if not callable(ns.get(name)):
            raise CheckFailed(f"Define a function called `{name}`.")
        return ns[name]

    def printed(f, *args, **kwargs):
        text = io.StringIO()
        with contextlib.redirect_stdout(text):
            result = f(*args, **kwargs)
        return result, text.getvalue()

    def approx(a, b, tol=1e-6):
        return a is not None and b is not None and abs(a - b) <= tol * max(1.0, abs(b))

    def filled(value, min_len=1):
        if value is None or value is Ellipsis:
            return False
        value = value.strip() if isinstance(value, str) else value
        return len(value) >= min_len if hasattr(value, "__len__") else True

    if target.endswith(".py"):
        try:
            module, out = load(target)
            ns = module.__dict__
        except BaseException as error:  # whatever the learner's code raises, sys.exit() included
            return [{"label": "Your file runs without errors", "ok": False, "detail": error_text(error, target),
                     "hint": "Fix this error first (a TODO left as `...` often causes it), then press Check again."}]
        results.append({"label": "Your file runs without errors", "ok": True})

    names = {"ns": ns, "src": Path(target).read_text(encoding="utf-8"), "out": out, "check": check, "fn": fn, "var": var,
             "printed": printed, "approx": approx, "filled": filled, "CheckFailed": CheckFailed, "__name__": "checks"}
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            exec(compile(Path(checks).read_text(encoding="utf-8"), checks, "exec"), names)
    except CheckFailed as failed:
        results.append({"label": "Your file has the names the checks look for", "ok": False, "detail": str(failed),
                        "hint": "Keep the function and variable names from the starter. If you began this file from an "
                                "older starter, press Reset: your version is kept as a backup."})
    except Exception as error:
        results.append({"label": "The checks finished", "ok": False, "detail": f"{type(error).__name__}: {error}"})
    return results


def run_examples(target, name):
    """Run the `>>>` examples of one function, class or method, and compare them with its docstring."""
    from walkthrough import split_doc
    module, _ = load(target)
    found = module
    for part in name.split("."):
        found = getattr(found, part)
    names, results = dict(module.__dict__), []
    for example in split_doc(found.__doc__)["examples"]:
        printed, failed = io.StringIO(), False
        with contextlib.redirect_stdout(printed), contextlib.redirect_stderr(printed):
            try:
                exec(compile(example["source"], "<example>", "single"), names)
            except Exception as error:
                failed = True
                print(traceback.format_exception_only(error)[-1].strip())
        got, want = printed.getvalue().strip("\n"), example["want"]
        if want.startswith("Traceback"):
            want = want.splitlines()[-1]
        same = got.split() == want.split() and failed == example["want"].startswith("Traceback")
        results.append({**example, "got": got, "error": failed, "ok": same or example["yours"]})
    return results


if __name__ == "__main__":
    mode, target, *rest = sys.argv[1:]
    sys.path[0] = os.getcwd()     # like `python file.py` started in the day's folder ...
    sys.path.append(os.path.dirname(os.path.abspath(__file__)))     # ... plus bench_llm and figures
    if mode == "run":
        run(target)
    else:
        try:
            result = {"results": (check_file if mode == "check" else run_examples)(target, *rest)}
        except BaseException as error:
            result = {"error": error_text(error, target)}
        Path(os.environ["BENCH_OUT"], "result.json").write_text(json.dumps(result), encoding="utf-8")

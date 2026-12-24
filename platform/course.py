"""The course, read from disk each time the page loads, so an edit shows after a refresh.

    weeks/weekNN.py                 one week: seven days with their lesson, quiz, tasks and files
    labs/dayNN/<file>               the version of a file you start from
    labs/dayNN/briefs/<file>.md     its description: "# Title", then Markdown
    labs/dayNN/checks/<file>.py     what the Check button verifies (see runner.py)

Lessons and briefs are Markdown plus a few interactive blocks; README.md lists them.
"""
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LABS = ROOT / "labs"
# From this day on, a lab is a complete, documented file to read and run, not a starter to fill in.
STUDY_FROM_DAY = 25


def check_path(day, name):
    return LABS / day / "checks" / (name if name.endswith(".py") else name + ".py")


def lab(day, name, task=None):
    """One file of a day. `task` is the index (or indexes) of the tasks it ticks once its checks pass."""
    briefs = LABS / day / "briefs"
    brief = next((p for p in (briefs / f"{name}.md", briefs / f"{Path(name).stem}.md") if p.exists()), None)
    title, _, text = brief.read_text(encoding="utf-8").strip().partition("\n") if brief else (name, "", "")
    return {
        "name": name,
        "title": title.removeprefix("# ").strip(),
        "brief": text.strip(),
        "starter": (LABS / day / name).read_text(encoding="utf-8"),
        "has_check": check_path(day, name).exists(),
        "study": int(day[3:]) >= STUDY_FROM_DAY,
        "tasks": [] if task is None else [task] if isinstance(task, int) else list(task),
    }


def load():
    return [runpy.run_path(str(path))["WEEK"] for path in sorted((ROOT / "weeks").glob("week*.py"))]

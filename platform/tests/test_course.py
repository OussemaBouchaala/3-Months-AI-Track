"""The course itself: ids the progress file depends on, and lessons and labs written the way the page expects."""
import re

import course
import pytest
import walkthrough

WEEKS = course.load()
DAYS = [day for week in WEEKS for day in week["days"]]
FILES = [(day, file) for day in DAYS for file in day["files"]]
each_day = pytest.mark.parametrize("day", DAYS, ids=[day["id"] for day in DAYS])
each_file = pytest.mark.parametrize("day, file", FILES, ids=[f"{day['folder']}/{file['name']}" for day, file in FILES])


def blocks(text, name):
    return re.findall(rf"^:::{name}[ \t]*(.*?)\n(.*?)^:::[ \t]*$", text, flags=re.M | re.S)


def test_twelve_weeks_of_seven_days():
    assert [day["id"] for day in DAYS] == [f"w{week}d{day}" for week in range(1, 13) for day in range(1, 8)]
    assert [day["folder"] for day in DAYS] == [f"day{n:02d}" for n in range(1, 85)]
    assert [len(day["retest"]) for week in WEEKS for day in week["days"] if day.get("retest")] == [10] * 12     # a boss every Sunday


@each_day
def test_quizzes_have_a_right_answer(day):
    assert len(day["quiz"]) >= 2
    for question in day["quiz"] + day.get("retest", []):
        assert question["answer"] in range(len(question["options"])) and question["explain"]
        assert len(set(question["options"])) == len(question["options"])


@each_day
def test_lesson_blocks_are_well_formed(day):
    lesson = day["lesson"]
    names = [name for name, _ in re.findall(r"^:::(\w+).*\n([\s\S]*?)^:::[ \t]*$", lesson, flags=re.M)]
    assert set(names) <= {"hook", "analogy", "key", "mistake", "reveal", "predict", "check", "cards", "explain"}
    outside = re.sub(r"^:::\w+.*\n[\s\S]*?^:::[ \t]*$|^```\w*\n[\s\S]*?^```[ \t]*$", "", lesson, flags=re.M)
    assert ":::" not in outside and "```" not in outside     # every block is closed
    for _, body in blocks(lesson, "predict"):
        assert len(re.findall(r"^---$", body, flags=re.M)) == 1
    for _, body in blocks(lesson, "check"):
        marks = [line[:2] for line in body.splitlines()]
        assert marks.count("? ") == 1 and marks.count("* ") == 1 and marks.count("- ") >= 1 and "> " in marks
    for _, body in blocks(lesson, "cards"):
        assert all(len(line.split("::")) == 2 for line in body.strip().splitlines())


@each_day
def test_python_in_lessons_compiles(day):
    for example in re.findall(r"^```python\n(.*?)^```", day["lesson"], flags=re.M | re.S):
        compile(example, day["id"], "exec")


@each_file
def test_labs_are_complete(day, file):
    assert file["title"] and file["brief"].startswith("**Topic:**")
    assert all(i in range(len(day["tasks"])) for i in file["tasks"])
    if not file["name"].endswith(".py"):
        return
    compile(file["starter"], file["name"], "exec")
    if file["study"]:
        parts = walkthrough.steps(file["starter"])
        assert parts["intro"] and parts["steps"] and all(part["explain"] for part in parts["steps"])

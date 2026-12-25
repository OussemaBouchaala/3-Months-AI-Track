import json
import threading
import time

from progress import Progress


def run(client, code, **options):
    """Run code through the API. Returns what it printed, its errors, and how it ended."""
    body = {"id": "t", "day": "day01", "name": "lab.py", "content": code, **options}
    parts = [json.loads(line) for line in client.post("/api/run", json=body).iter_lines()]
    return "".join(p.get("out", "") for p in parts), "".join(p.get("err", "") for p in parts), parts[-1]


# ---------------------------------------------------------------- running code
def test_run_prints_and_saves_the_file(client, folder):
    out, err, end = run(client, "print('مرحبا'); print('é' * 3)")
    assert (out, err, end["code"], end["stopped"]) == ("مرحبا\nééé\n", "", 0, "")
    assert (folder / "work/day01/lab.py").read_text(encoding="utf-8").startswith("print('مرحبا')")


def test_run_shows_errors_from_the_learners_file_only(client):
    _, err, end = run(client, "def f():\n    return 1 / 0\nf()")
    assert end["code"] == 1 and "ZeroDivisionError" in err and 'File "lab.py", line 2, in f' in err
    assert "runner.py" not in err


def test_an_example_from_a_lesson_is_not_saved(client, folder):
    out, *_ = run(client, "import os; print(os.path.basename(os.getcwd()))", name="example.py", keep=False)
    assert out == "day01\n" and not (folder / "work/day01/example.py").exists()


def test_figures_come_back_as_images(client):
    code = "import matplotlib.pyplot as plt\nfor _ in range(2):\n    plt.plot([1, 2]); plt.show()\nplt.plot([2, 1])"
    _, err, end = run(client, code)
    assert len(end["images"]) == 3 and err == ""


def test_the_stop_button_ends_a_run(client):
    threading.Timer(0.5, lambda: client.post("/api/stop/t")).start()
    began = time.time()
    _, _, end = run(client, "import time\ntime.sleep(30)")
    assert end["stopped"] == "Stopped." and time.time() - began < 3


def test_endless_programs_are_stopped(client):
    assert "Stopped after" in run(client, "while True: pass")[2]["stopped"]
    assert "too much" in run(client, "while True: print('x' * 1000)")[2]["stopped"]


def test_checks_report_each_rule(client):
    starter = client.get("/api/course").json()["weeks"][0]["days"][0]["files"][0]
    results = client.post("/api/check", json={"day": "day01", "name": starter["name"], "content": starter["starter"]}).json()["results"]
    assert results[0]["ok"] and not all(r["ok"] for r in results)
    broken = client.post("/api/check", json={"day": "day01", "name": starter["name"], "content": "1 / 0"}).json()["results"]
    assert len(broken) == 1 and "ZeroDivisionError" in broken[0]["detail"]


def test_walkthrough_and_examples(client):
    code = '"""Intro."""\ndef double(x):\n    """Twice.\n\n    Example (easy):\n        >>> double(2)\n        4\n    """\n    return 2 * x\n'
    file = {"day": "day30", "name": "lab.py", "content": code}
    steps = client.post("/api/walkthrough", json=file).json()
    assert steps["intro"] == "Intro." and steps["steps"][0]["note"] == "easy" and '"""' not in steps["steps"][0]["code"]
    result = client.post("/api/example", json={**file, "step": "double"}).json()["results"][0]
    assert result["got"] == "4" and result["ok"]


# ---------------------------------------------------------------- files
def test_reset_keeps_a_backup(client, folder):
    file = {"day": "day02", "name": "lab.py", "content": "mine"}
    client.post("/api/file", json=file)
    client.post("/api/file?backup=true", json={**file, "content": "starter"})
    assert client.get("/api/file?day=day02&name=lab.py").json() == {"content": "starter"}
    assert [f.read_text() for f in (folder / "work/.backups/day02").iterdir()] == ["mine"]


def test_only_lab_files_can_be_reached(client):
    for day, name in (("day01", "../x.py"), ("..", "x.py"), ("day01", ".env"), ("day1", "x.py")):
        assert client.get("/api/file", params={"day": day, "name": name}).status_code == 422
        assert client.post("/api/file", json={"day": day, "name": name}).status_code == 422


def test_other_websites_are_refused(client):
    assert client.get("/api/course", headers={"host": "evil.example"}).status_code == 403
    assert client.post("/api/progress", json={"changes": []}, headers={"origin": "https://evil.example"}).status_code == 403
    assert client.post("/api/progress", json={"changes": []}, headers={"origin": "http://127.0.0.1:8766"}).status_code == 200


# ---------------------------------------------------------------- progress
def test_progress_changes_only_what_is_sent(tmp_path):
    (tmp_path / "progress.local.json").write_text('{"tasks": {"w1d1": [true]}, "quiz": {"w1d1": {"best": 2}}, "custom": 1}')
    progress = Progress(tmp_path)
    progress.update([[["quiz", "w1d1", "best"], 3], [["notes", "w1d2"], 40], [["custom"], None]])
    assert progress.load() == {"tasks": {"w1d1": [True]}, "quiz": {"w1d1": {"best": 3}}, "notes": {"w1d2": 40}}
    backup, = (tmp_path / "backups").iterdir()
    assert json.loads(backup.read_text())["quiz"]["w1d1"]["best"] == 2


def test_an_unreadable_progress_file_falls_back_to_the_backup(tmp_path):
    progress = Progress(tmp_path)
    progress.update([[["examplesRun"], 1]])
    progress.update([[["examplesRun"], 2]])      # the day's backup holds 1
    progress.file.write_text('{"examplesRun": 2, "tas')
    assert progress.load() == {"examplesRun": 1}
    assert any(f.name.startswith("unreadable-") for f in progress.backups.iterdir())


def test_progress_from_the_first_version_is_read(tmp_path):
    (tmp_path / "progress.json").write_text('{"lessons": {"w1d1": true}}')
    progress = Progress(tmp_path)
    progress.update([[["lessons", "w1d2"], True]])
    assert progress.load() == {"lessons": {"w1d1": True, "w1d2": True}}
    assert (tmp_path / "progress.json").read_text() == '{"lessons": {"w1d1": true}}'

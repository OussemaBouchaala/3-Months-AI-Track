"""Bench: a learning platform that runs on your own computer.

Start it with `bash start.sh` (Windows: start.bat) in the project folder, so that your code runs
with the packages of the project's .venv. It opens http://127.0.0.1:8766.
"""
import base64
import codecs
import contextlib
import itertools
import json
import os
import queue
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time
import webbrowser
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import bench_llm
import course
import walkthrough
from progress import Progress

ROOT = Path(__file__).resolve().parent
LAB_DIR = Path(os.environ.get("LAB_DIR", ROOT.parent / "work")).resolve()
PORT = int(os.environ.get("PORT", "8766"))
RUN_TIMEOUT = int(os.environ.get("RUN_TIMEOUT", "600"))     # seconds; the Stop button ends a run earlier
CHECK_TIMEOUT = 120
MAX_OUTPUT = 500_000                                        # bytes, against endless print loops
DAY, NAME = r"^day\d\d$", r"^\w[\w\-. ]*$"

progress = Progress(os.environ.get("BENCH_DATA", ROOT))
running = {}                                                # run id -> process


def from_this_page(request: Request):
    """Bench runs code, so no other website may call it through the learner's browser."""
    for address in (f"//{request.headers.get('host')}", request.headers.get("origin")):
        if address and urlsplit(address).hostname not in ("127.0.0.1", "localhost"):
            raise HTTPException(403, "Bench only answers its own page.")


@contextlib.asynccontextmanager
async def lifespan(_):
    yield
    for process in list(running.values()):
        kill(process)


app = FastAPI(title="Bench", lifespan=lifespan, dependencies=[Depends(from_this_page)])


@app.exception_handler(bench_llm.LLMError)
def explain_llm_error(_, error):
    return JSONResponse({"detail": str(error)}, 400)


# ---------------------------------------------------------------- course and progress
@app.get("/api/course")
def get_course():
    return {"weeks": course.load(), "progress": progress.load()}


class Changes(BaseModel):
    changes: list[tuple[list[str], object]]


@app.post("/api/progress")
def save_progress(body: Changes):
    progress.update(body.changes)


# ---------------------------------------------------------------- the learner's files
class LabFile(BaseModel):
    day: str = Field(pattern=DAY)
    name: str = Field(pattern=NAME)
    content: str = ""


@app.get("/api/file")
def read_file(day: str = Query(pattern=DAY), name: str = Query(pattern=NAME)):
    path = LAB_DIR / day / name
    return {"content": path.read_text(encoding="utf-8", errors="replace") if path.exists() else ""}


@app.post("/api/file")
def write_file(file: LabFile, backup: bool = False):
    """`backup` first keeps a copy of the current version in work/.backups/."""
    path = LAB_DIR / file.day / file.name
    if backup and path.exists():
        copy = LAB_DIR / ".backups" / file.day / f"{datetime.now():%Y-%m-%d-%H%M%S}-{file.name}"
        copy.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, copy)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(file.content, encoding="utf-8")
    return path


# ---------------------------------------------------------------- running code (see runner.py)
def start(mode, day, target, *args):
    """Start runner.py on a file, in the day's folder. Returns the process and the folder for its results."""
    out = Path(tempfile.mkdtemp(prefix="bench-"))
    (LAB_DIR / day).mkdir(parents=True, exist_ok=True)
    process = subprocess.Popen(
        [sys.executable, str(ROOT / "runner.py"), mode, str(target), *map(str, args)], cwd=LAB_DIR / day,
        env={**os.environ, "BENCH_OUT": str(out), "BENCH_RUN": "1", "MPLBACKEND": "module://figures",
             "PYTHONIOENCODING": "utf-8", "PYTHONUNBUFFERED": "1"},
        stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, start_new_session=True)
    process.stopped = ""      # why Bench ended it, if it did
    return process, out


def kill(process, why=""):
    """Stop a process and everything it started."""
    if process.poll() is None:
        process.stopped = why
        with contextlib.suppress(ProcessLookupError):
            if os.name == "nt":
                subprocess.run(["taskkill", "/F", "/T", "/PID", str(process.pid)], capture_output=True)
            else:
                os.killpg(process.pid, signal.SIGKILL)


def output(process, out):
    """What a program prints, while it runs: {"out": text} or {"err": text}. The last item says how it ended."""
    printed, began = queue.Queue(), time.perf_counter()

    def read(pipe, kind):
        decoder, size = codecs.getincrementaldecoder("utf-8")("replace"), 0
        while data := pipe.read1():
            printed.put({kind: decoder.decode(data)})
            size += len(data)
            if size > MAX_OUTPUT:
                kill(process, "Stopped: it printed too much. Is there an endless loop?")
        printed.put(None)

    timer = threading.Timer(RUN_TIMEOUT, kill, (process, f"Stopped after {RUN_TIMEOUT // 60} minutes."))
    timer.start()
    try:
        for pipe, kind in ((process.stdout, "out"), (process.stderr, "err")):
            threading.Thread(target=read, args=(pipe, kind), daemon=True).start()
        for _ in range(2):      # until both pipes are closed
            yield from iter(printed.get, None)
        yield {"code": process.wait(), "stopped": process.stopped, "seconds": round(time.perf_counter() - began, 1),
               "images": [base64.b64encode(png.read_bytes()).decode() for png in sorted(out.glob("*.png"))]}
    finally:
        timer.cancel()
        kill(process)
        shutil.rmtree(out, ignore_errors=True)


class Run(LabFile):
    id: str
    keep: bool = True      # False for an example from a lesson, which isn't saved among the learner's files


@app.post("/api/run")
def run(file: Run):
    """Run a file and stream its output, one JSON object per line."""
    folder = None if file.keep else tempfile.TemporaryDirectory(prefix="bench-")
    target = write_file(file) if file.keep else Path(folder.name, file.name)
    target.write_text(file.content, encoding="utf-8")
    process, out = start("run", file.day, target)
    running[file.id] = process

    def lines():
        try:
            for part in output(process, out):
                yield json.dumps(part) + "\n"
        finally:
            del running[file.id]
            if folder:
                folder.cleanup()

    return StreamingResponse(lines(), media_type="application/x-ndjson")


@app.post("/api/stop/{run_id}")
def stop(run_id: str):
    if run_id in running:
        kill(running[run_id], "Stopped.")


def result_of(mode, file, *args):
    """Save a file, let runner.py check it or run an example of it, and return what it found."""
    process, out = start(mode, file.day, write_file(file), *args)
    try:
        _, errors = process.communicate(timeout=CHECK_TIMEOUT)
        return json.loads((out / "result.json").read_text(encoding="utf-8"))
    except subprocess.TimeoutExpired:
        return {"error": f"Stopped after {CHECK_TIMEOUT} s. Look for an endless loop, or code that waits for a server."}
    except FileNotFoundError:
        return {"error": errors.decode("utf-8", "replace")[-3000:] or "It ended before giving a result."}
    finally:
        kill(process)
        shutil.rmtree(out, ignore_errors=True)


@app.post("/api/check")
def check(file: LabFile):
    return result_of("check", file, course.check_path(file.day, file.name))


class Example(LabFile):
    step: str = Field(pattern=r"^[A-Za-z_][\w.]*$")


@app.post("/api/example")
def run_example(file: Example):
    return result_of("example", file, file.step)


@app.post("/api/walkthrough")
def get_walkthrough(file: LabFile):
    return walkthrough.steps(file.content)


# ---------------------------------------------------------------- AI
TUTOR = """You are the tutor inside Bench, a 12-week course that takes one learner from Python fundamentals to a deployed \
Arabic/French/English RAG assistant. Answer in the language the learner writes in. {rules}

Level: {level}
Step: {step}
--- The lesson or exercise on screen ---
{page}
--- The file in the editor: {file} ---
{code}
--- What it printed last ---
{output}"""
RULES = {
    "tutor": "Explain clearly and concretely: a short real-world example first, then the idea. For an exercise, start with "
             "hints and questions, and give the full solution only when asked for it. Point out bugs you see in the code. "
             "Keep it short.",
    "feedback": "The learner explained a concept in their own words. Reply with 1) what is right, 2) what is missing or "
                "wrong, 3) one sentence that would make it complete. Be encouraging and brief.",
}


class Question(BaseModel):
    messages: list[dict]                # [{"role": "user" or "assistant", "content": "..."}]
    context: dict[str, str] = {}        # level, step, page, file, code, output
    mode: str = "tutor"


@app.post("/api/ask")
def ask(question: Question):
    context = dict.fromkeys(("level", "step", "page", "file", "code", "output"), "") | question.context
    system = TUTOR.format(rules=RULES[question.mode], **{name: text[:12_000] for name, text in context.items()})
    answer = bench_llm.stream(question.messages[-20:], system)
    first = next(answer, "")            # an error before the first word becomes a normal error reply
    return StreamingResponse(itertools.chain([first], answer), media_type="text/plain; charset=utf-8")


@app.get("/api/ai")
def get_ai_settings():
    settings = bench_llm.load_settings()
    return {"provider": settings["provider"], "providers": {
        name: {**{field: config[field] for field in ("label", "about", "key_url")}, "default": config["model"],
               "model": settings["models"].get(name) or config["model"], "key": settings["keys"].get(name, "")[-4:]}
        for name, config in bench_llm.PROVIDERS.items()}}


class AISettings(BaseModel):
    provider: str
    key: str = ""
    model: str = ""


@app.post("/api/ai")
def save_ai_settings(body: AISettings):
    if body.provider not in bench_llm.PROVIDERS:
        raise HTTPException(400, "Unknown provider.")
    bench_llm.save_settings(body.provider, body.key.strip(), body.model.strip())
    return get_ai_settings()


@app.post("/api/ai/test")
def test_ai():
    text, _, _ = bench_llm.chat([{"role": "user", "content": "Reply with exactly: Bench is connected."}], max_tokens=30)
    return {"text": text}


@app.get("/api/ai/models")
def get_ai_models():
    return {"models": bench_llm.list_models()}


# ---------------------------------------------------------------- the page
class Pages(StaticFiles):
    """The page and its files. The browser asks for changes each time, so an update shows at once."""

    def file_response(self, *args, **kwargs):
        response = super().file_response(*args, **kwargs)
        response.headers["Cache-Control"] = "no-cache"
        return response


app.mount("/", Pages(directory=ROOT / "static", html=True))

if __name__ == "__main__":
    import uvicorn

    print(f"\n  Bench is running at http://127.0.0.1:{PORT}   (Ctrl+C stops it)\n  Your files: {LAB_DIR}\n")
    threading.Timer(1, webbrowser.open, [f"http://127.0.0.1:{PORT}"]).start()
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning", timeout_graceful_shutdown=2)

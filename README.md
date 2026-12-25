# 3 Months AI Track

My 12-week plan, from ML fundamentals to shipping an Arabic, French and English assistant with RAG and an agent, and **Bench**, the local learning platform I study in.

```
start.sh, start.bat   start Bench
platform/             Bench: a small FastAPI server and a plain HTML, CSS and JavaScript page
work/                 my code, one folder per day (day01 to day84)
```

| Weeks | Topic | Needed on the computer |
|---|---|---|
| 1 | Python and ML fundamentals | |
| 2 | LLM basics and serving | Ollama, Docker |
| 3 | RAG from scratch | Ollama (`bge-m3`), Docker for pgvector |
| 4 | Evaluation | a model in Bench's settings |
| 5 | Tool calling, agents, MCP | |
| 6 | Real Arabic data | internet once, for the ARCD dataset |
| 7 | Scope one project | a real user to interview |
| 8 | Build: parsing, OCR, indexing, citations, service | Tesseract with Arabic and French |
| 9 | Build: actions, chat, streaming, web page, usability test | 3 to 5 test users |
| 10 | Evaluate: grid, local or API, intervals, cost, failures | |
| 11 | Ship: tests, settings, logs, Docker Compose, CI | Docker, a GitHub repository |
| 12 | Present: demo video, CV, interviews | OBS |

## Start

- **Linux, macOS:** `bash start.sh`
- **Windows:** double-click `start.bat`

The first start creates `.venv` and installs `requirements.txt`, and later starts do it again only when that file changes. Bench opens at http://127.0.0.1:8766. Ctrl+C in the terminal stops it.

## How it works

Each week is an arena and each day a level, played in order: **Learn**, **Practice**, **Quiz**, on Sundays the **Boss**, then **Missions**. The next level opens once the lesson is read and the quiz taken; a level is cleared when all its missions are ticked, most of them by the labs. Three stars: the lesson read, every lab passing, a perfect quiz.

- **Days 1 to 24** are exercises: fill in each `...`, press **Run**, then **Check**.
- **From day 25** the files are complete: read them function by function, guess what each example prints, run it, then run the whole file.
- **Review** brings back flashcards and missed questions after 1, 3, 7, 14 and 30 days, a little later each time you remember.

| Key | |
|---|---|
| Ctrl+Enter | Run the file |
| Ctrl+Shift+Enter | Check it |
| Ctrl+K or / | Search the lessons |
| Escape, or a click outside | Close any window |

Some labs are servers: run those with `uvicorn` in a terminal of their own, as their lesson shows. Bench stops a program after 10 minutes, or when you press Stop.

## AI models

Press **⚙**, choose a provider, paste its key, then **Save and test**. Gemini, Groq and OpenRouter have free models, Ollama runs on this computer without a key, and Anthropic is paid. The tutor uses that model, and so do the labs:

```python
from bench_llm import get_client
client = get_client()     # same shape as anthropic.Anthropic()
```

## My data

| | |
|---|---|
| `work/dayNN/` | my code and notes. Starting a lab never replaces a file that has something in it, and **Reset** keeps a copy in `work/.backups/` |
| `platform/progress.local.json` | progress, copied once a day to `platform/backups/` (the last 30 are kept) |
| `platform/llm_settings.local.json` | AI models and keys |

Git ignores the last two and the backups, so pulling a new version never touches them. Bench only listens on this computer and runs the code you write with your own rights: don't open it to a network.

Environment variables, all optional: `LAB_DIR` (instead of `work/`), `BENCH_DATA` (folder for progress and settings), `PORT` (8766), `RUN_TIMEOUT` (600 seconds).

## Changing the course

`platform/weeks/weekNN.py` holds a week's lessons, quizzes and missions, and `platform/labs/dayNN/` each lab: the file, its description in `briefs/` and its checks in `checks/`. An edit shows after a page refresh. Progress is stored by day id and by position, so add new missions, quiz questions and flashcards at the end of their list.

Lessons are Markdown plus these blocks, each closed by a line with `:::`:

| Block | Shows |
|---|---|
| `:::hook`, `:::analogy`, `:::key`, `:::mistake` | a coloured note |
| `:::reveal Title` | text that opens on a click |
| `:::predict Question` | a guess to write first; the answer comes after a line with `---` |
| `:::check` | one question: `? question`, `* right`, `- wrong`, `> why` |
| `:::cards` | flashcards, one `question :: answer` per line |
| `:::explain Prompt` | an explanation to write, with feedback from the tutor |

`platform/runner.py` lists the helpers a check can use. The tests cover the server, the AI client and the format of every lesson and lab:

```bash
.venv/bin/python -m pytest platform/tests
```

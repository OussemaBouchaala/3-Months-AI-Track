# Smoke test
**Topic:** a few real questions through the running service, with an exit code, so "it works" is a command, not a feeling.

## Real example
A shop checking its website after each deploy (different service, same idea):

```python
pages = {"/": (200, "Welcome"), "/cart": (200, "Your cart"), "/pay": (502, "")}
fails = []
for path, (status, text) in pages.items():
    if status != 200:
        fails.append(f"{path}: status {status}")
    elif not text:
        fails.append(f"{path}: empty page")
print(f"{len(pages) - len(fails)}/{len(pages)} ok", fails)
print("exit code:", 1 if fails else 0)
```

The exit code matters: in Week 11, CI runs this after `docker compose up` and stops a broken release.

## On your project
Put at least six questions of your golden dev set in `CASES`, one of them without an answer in the documents. With day 55's service running, in a terminal: `python smoke_test.py http://127.0.0.1:8000`.

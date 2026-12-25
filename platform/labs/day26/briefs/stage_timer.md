# Latency and cost per stage
**Topic:** time every stage separately; the slowest one is where optimization pays.

## Real example
A food-delivery app times each step of an order with a context manager, then sees which step makes customers wait:

```python
import time
from contextlib import contextmanager

times = {}

@contextmanager
def stage(name):
    start = time.perf_counter()
    try:
        yield
    finally:
        times[name] = times.get(name, 0) + time.perf_counter() - start

with stage("find_restaurant"):
    time.sleep(0.02)
with stage("payment"):
    time.sleep(0.15)
with stage("find_restaurant"):     # same stage again: added up
    time.sleep(0.01)
print({k: round(v, 2) for k, v in times.items()}, "slowest:", max(times, key=times.get))
```

## On your project
Wrap the four stages of your RAG in `with timer.stage(...)` the same way, and find the slowest one.

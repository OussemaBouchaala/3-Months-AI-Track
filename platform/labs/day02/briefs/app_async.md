# Four ways to wait
**Topic:** `async def` runs on the event loop; plain `def` runs in a thread pool.

## Real example
A weather endpoint asks a slow service. Here are the wrong way and two right ways, timed with three requests at once:

```python
import asyncio, time
from starlette.concurrency import run_in_threadpool

def old_library():           # a library that can only block
    time.sleep(0.5)

async def blocks():      old_library()
async def awaits():      await asyncio.sleep(0.5)
async def in_a_thread(): await run_in_threadpool(old_library)

async def main():
    for way in (blocks, awaits, in_a_thread):
        start = time.perf_counter()
        await asyncio.gather(way(), way(), way())
        print(f"{way.__name__:12} {time.perf_counter() - start:.1f}s")

asyncio.run(main())
```

Notice: the blocking version takes three times as long, although nothing was computing.

## Your mission
Build four endpoints that each wait 2 seconds in a different way.

## Steps
1. `/blocking`: `async def` + `time.sleep(2)` (blocks the loop on purpose).
2. `/awaiting`: `async def` + `await asyncio.sleep(2)`.
3. `/threaded`: plain `def` + `time.sleep(2)`.
4. `/fixed`: `async def` + `await run_in_threadpool(time.sleep, 2)`.
5. Start it in a terminal: `uvicorn app_async:app --port 8001`.

## Done when
**Check** confirms each endpoint waits the right way (no server needed).

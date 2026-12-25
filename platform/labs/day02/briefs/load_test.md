# Measure it
**Topic:** `asyncio.gather` runs many requests at once.

## Real example
Asking three shops for a price, one after another and then all at once:

```python
import asyncio, time

async def ask(shop):
    await asyncio.sleep(0.3)      # the network
    return f"{shop}: ok"

async def main():
    shops = ["Carthage", "Sousse", "Sfax"]
    start = time.perf_counter()
    for shop in shops:
        await ask(shop)
    print(f"one by one: {time.perf_counter() - start:.1f}s")

    start = time.perf_counter()
    waiting = [ask(shop) for shop in shops]
    print(await asyncio.gather(*waiting))
    print(f"together:   {time.perf_counter() - start:.1f}s")

asyncio.run(main())
```

Notice: `ask(shop)` alone starts nothing. The three calls overlap only when `gather` runs them.

## Your mission
Fire 5 concurrent requests at each endpoint and time them.

## Steps
1. In `hit`, build `n` coroutines `client.get(path)` and `await asyncio.gather(*requests)`.
2. With `app_async` running in your terminal, predict the 4 timings, then **Run**.
3. Copy the measured table into your notes with one reason per line.

## Done when
**Check** shows the 5 requests overlap (about one request's time, not five).

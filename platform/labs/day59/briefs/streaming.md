# Stream the answer
**Topic:** Server-Sent Events: the format, a generator that emits tokens, sources and done, and the browser side.

## Real example
A progress feed for a long file conversion (different stream, same format):

```python
def sse(data, event=None):
    return (f"event: {event}\n" if event else "") + "".join(f"data: {l}\n" for l in str(data).split("\n")) + "\n"
feed = "".join([sse("10%", "progress"), sse("60%", "progress"), sse("report.pdf", "done")])
print(feed)
print([b.split("\n")[0] for b in feed.strip().split("\n\n")])
```

The format is just text: `field: value` lines, a blank line between events. Any HTTP client can read it, and browsers have `EventSource` built in.

## On your project
In a terminal, from `work/day59`: `python streaming.py --serve`, then open http://127.0.0.1:8000/stream?q=caution and watch the words arrive.

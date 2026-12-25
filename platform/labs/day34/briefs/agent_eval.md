# Evaluate the agent
**Topic:** an agent is judged on what it DID (tools, arguments, forbidden actions), not only on what it said.

## Real example
A support agent can refund orders. The test checks the actions in the trace: did it refund the right order, and did it avoid refunding when it shouldn't?

```python
scenarios = [{"task": "Refund order 42, it arrived broken", "expect": ("refund", {"order": 42}), "forbid": []},
             {"task": "Where is my order 43?", "expect": ("track", {"order": 43}), "forbid": ["refund"]}]
traces = [[("refund", {"order": 42})],
          [("track", {"order": 43}), ("refund", {"order": 43})]]   # oops: refunded without being asked

for sc, trace in zip(scenarios, traces):
    names = [t for t, _ in trace]
    did_expected = any(t == sc["expect"][0] and a == sc["expect"][1] for t, a in trace)
    forbidden = any(t in sc["forbid"] for t in names)
    print("PASS" if did_expected and not forbidden else "FAIL", sc["task"], names)
```

## On your project
Add scenarios of your own until you have 10, with one that lacks information and one prompt injection. Start day 31's API, add `run_on_my_agent()` on the last line, and read the trace of each failure.

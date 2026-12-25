# Why it fails
**Topic:** sort every failure into one bucket; the biggest bucket tells you what to fix.

## Real example
A delivery company sorts its 200 late orders by cause instead of staring at "8% late". Order matters: the first rule that matches wins.

```python
from collections import Counter

orders = [{"late": False}, {"late": True, "traffic": True}, {"late": True, "kitchen_slow": True},
          {"late": True, "traffic": True}, {"late": True}]

def bucket(o):
    if not o["late"]:
        return "ok"
    if o.get("kitchen_slow"):
        return "kitchen"
    if o.get("traffic"):
        return "traffic"
    return "unknown"

counts = Counter(bucket(o) for o in orders)
print(counts, "-> fix first:", max((b for b in counts if b != "ok"), key=counts.get))
```

## On your project
Add `run_on_my_results()` on the last line and run the file: it reads what day 27 saved. Then read three examples of the biggest bucket and write down what you'd change.

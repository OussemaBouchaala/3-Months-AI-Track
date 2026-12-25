# The final evaluation
**Topic:** aggregate per-question results, attach intervals, check targets, and recommend the config that meets the constraints.

## Real example
Choosing a laptop under a budget and a weight limit (different choice, same rule: constraints first, then the best score):

```python
laptops = {"A": {"score": 92, "price": 3900, "kg": 1.3}, "B": {"score": 88, "price": 2600, "kg": 1.4},
           "C": {"score": 85, "price": 2400, "kg": 2.3}}
ok = {n: l for n, l in laptops.items() if l["price"] <= 3000 and l["kg"] <= 1.6}
print("pick:", max(ok, key=lambda n: (ok[n]["score"], -ok[n]["price"])))
```

The best laptop overall (A) is out of budget. A recommendation that ignores the constraints is not a recommendation.

## On your project
Run your two or three finalists **once** on `golden_test.jsonl`, save their rows in `test_runs.json`, then run this file for the table you'll publish.

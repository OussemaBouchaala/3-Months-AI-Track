# The experiment grid
**Topic:** expand configurations, drop the pointless ones, give each run a stable key, and resume after a crash.

## Real example
A bakery testing recipes: flour x hydration x proofing time (different experiments, same bookkeeping):

```python
import itertools, hashlib, json
space = {"flour": ["T55", "T65"], "hydration": [0.65, 0.75], "proof_h": [2, 12]}
runs = [dict(zip(space, v)) for v in itertools.product(*space.values())]
runs = [r for r in runs if not (r["flour"] == "T55" and r["proof_h"] == 12)]   # known to fail
for r in runs[:3]:
    print(hashlib.sha1(json.dumps(r, sort_keys=True).encode()).hexdigest()[:8], r)
print(len(runs), "bakes")
```

If the oven breaks after bake 4, the keys tell you exactly which bakes are left.

## On your project
Edit `SPACE` for your project and look at the number of configurations. If it's more than you can run in one night, cut it.

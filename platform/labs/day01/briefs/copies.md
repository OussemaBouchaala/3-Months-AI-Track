# Shallow vs deep copy
**Topic:** `.copy()` copies the outer container only; `copy.deepcopy()` copies everything inside.

## Real example
A teacher copies last year's class plan and changes one group:

```python
import copy

plan = {"room": "B12", "groups": [["Amira", "Sami"], ["Nour"]]}
quick = plan.copy()
full = copy.deepcopy(plan)

plan["room"] = "C3"
plan["groups"][1].append("Ines")
print("quick:", quick)
print("full: ", full)
```

Notice: `quick` kept its own room, but its groups are the **same** inner lists, so Ines appears there too.

## Your mission
Copy a model config two ways, change the original, and see which copy follows.

## Steps
1. `shallow = config.copy()` and `deep = copy.deepcopy(config)`.
2. Predict the three prints, then **Run**.
3. Explain why `shallow["layers"]` changed but `shallow["lr"]` did not.

## Done when
**Check** confirms the shallow copy shares `layers` and the deep copy doesn't.

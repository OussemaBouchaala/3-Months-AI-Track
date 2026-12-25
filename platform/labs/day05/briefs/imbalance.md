# The accuracy trap
**Topic:** with 0.5% positives, "always negative" scores 99.5% accuracy and catches nothing.

## Real example
A spam filter that never says "spam", in a mailbox where 2 mails out of 100 are spam:

```python
mails = ["spam"] * 2 + ["ok"] * 98
lazy = ["ok"] * 100

right = sum(guess == truth for guess, truth in zip(lazy, mails))
caught = sum(guess == truth == "spam" for guess, truth in zip(lazy, mails))
print(f"accuracy {right / 100:.0%}")
print(f"recall   {caught / 2:.0%}")
```

Notice: 98% accuracy, and not one spam caught. Look for the metrics that notice it.

## Your mission
Score a do-nothing model and a real one with six metrics, and find the ones that expose the fake.

## Steps
1. In `evaluate`, return a dict with `accuracy`, `precision`, `recall`, `f1` (from `y_pred`) and `roc_auc`, `pr_auc` (from `scores`).
2. **Run** and compare the dummy with logistic regression.
3. List the revealing metric names in `EXPOSES_DUMMY`.

## Done when
**Check** confirms all six metrics and the ones you picked.

# Target leakage
**Topic:** a feature only known because of the label makes any model look perfect.

## Real example
Predicting which patients have the flu, with a table exported **after** the visit:

```python
patients = [   # (fever, got_flu_medicine, has_flu)
    (1, 1, 1), (0, 1, 1), (1, 0, 0), (0, 0, 0), (1, 1, 1), (1, 0, 0)]

for name, column in (("fever", 0), ("got_flu_medicine", 1)):
    right = sum(row[column] == row[2] for row in patients)
    print(f"{name:17} predicts {right}/6")
```

Notice: the medicine column is perfect, because the doctor gives it after the diagnosis. At prediction time it's always empty.

## Your mission
Build a leaky feature on purpose and watch the score jump.

## Steps
1. `leak = y + rng.normal(0, 0.1, n)`.
2. `cv_score`: mean 5-fold accuracy of `LogisticRegression(max_iter=1000)`.
3. **Run**: honest vs leaky.
4. Write one real example from your own work in `MY_EXAMPLE`.

## Done when
**Check** sees a modest honest score and a near-perfect leaky one.

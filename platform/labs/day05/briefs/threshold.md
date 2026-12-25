# Choose a threshold
**Topic:** 0.5 is only a default; pick the threshold from the cost of each error.

## Real example
An airport scanner gives each bag a risk score. Which score should open a bag?

```python
bags = [(0.95, 1), (0.80, 1), (0.70, 0), (0.60, 1), (0.40, 0), (0.30, 1), (0.10, 0)]   # (score, dangerous?)

for threshold in (0.9, 0.5, 0.2):
    opened = [danger for score, danger in bags if score >= threshold]
    precision, recall = sum(opened) / len(opened), sum(opened) / 4
    print(f"open from {threshold}: precision {precision:.2f}, recall {recall:.2f}")
```

Notice: to miss nothing (recall 1.00), you open more harmless bags. An airport accepts that price.

## Your mission
Find the threshold with the best precision while still catching 80% of positives.

## Steps
1. In `best_threshold`, keep indexes where `recall >= min_recall`.
2. Among them, take the one with the highest precision; return threshold, precision, recall.
3. **Run**, then mark your point on the curve with `plt.scatter`.

## Done when
**Check** matches the reference choice for recall 0.8 and 0.95.

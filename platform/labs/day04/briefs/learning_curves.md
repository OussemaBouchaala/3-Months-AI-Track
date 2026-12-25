# Read a learning curve
**Topic:** curves that stay apart mean variance; curves that meet low mean bias.

## Real example
Two weather forecasters, tested after more and more days of training:

```python
import matplotlib.pyplot as plt

days = [10, 50, 100, 200, 400]
memorizer = {"train": [1.0, 1.0, 1.0, 1.0, 1.0], "validation": [.52, .60, .66, .71, .75]}
simple = {"train": [.80, .70, .67, .66, .66], "validation": [.50, .60, .63, .64, .65]}

figure, axes = plt.subplots(1, 2, figsize=(8, 3), sharey=True)
for axis, name, scores in zip(axes, ("memorizer", "too simple"), (memorizer, simple)):
    axis.plot(days, scores["train"], label="train")
    axis.plot(days, scores["validation"], label="validation")
    axis.set_title(name)
axes[0].legend()
plt.show()
```

Notice: on the left there's a gap that is still closing, so more days will help. On the right the lines have met, so they won't.

## Your mission
Compare an unlimited decision tree with `max_depth=3` as the training set grows.

## Steps
1. `curve`: call `learning_curve(model, X, y, cv=5, train_sizes=np.linspace(0.1, 1.0, 8))` and average the scores with `.mean(axis=1)`.
2. **Run**: two charts appear side by side.
3. Describe how the gap changes in `GAP_EXPLANATION`.

## Done when
**Check** sees a ~100% train score for the deep tree and a smaller gap at depth 3.

# Build the golden set
**Topic:** your project's test set: real questions, validated, deduplicated, covered by category and language, split once into dev and test.

## Real example
Splitting customer reviews by product so every product appears in the test set (a stratified split):

```python
import random
reviews = [("phone", i) for i in range(8)] + [("laptop", i) for i in range(4)] + [("tv", 0), ("tv", 1)]
dev, test = [], []
for cat in sorted({c for c, _ in reviews}):
    group = [r for r in reviews if r[0] == cat]
    random.Random(0).shuffle(group)
    k = max(1, round(len(group) * 0.3))
    test += group[:k]; dev += group[k:]
print(len(dev), "dev", len(test), "test:", sorted({c for c, _ in test}))
```

A plain random split could leave "tv" out of the test set entirely, and you'd never know the model fails on TVs.

## On your project
Fill `GOLDEN` with at least 20 questions from your interview, in the languages people used, with two the documents can't answer. Running the file writes `golden_dev.jsonl` and `golden_test.jsonl`: tune on dev only.

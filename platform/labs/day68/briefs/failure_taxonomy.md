# Failure taxonomy
**Topic:** one cause per failure, counted, sorted into a Pareto list, and sliced by language and document type.

## Real example
A call center sorting complaints by cause (different failures, same method):

```python
from collections import Counter
complaints = ["late delivery"] * 9 + ["wrong item"] * 4 + ["rude agent"] * 2 + ["billing"] * 1
counts = Counter(complaints).most_common()
total, run = len(complaints), 0
for cause, n in counts:
    run += n
    print(f"{cause:14} {n:2}  cumulative {run / total:.0%}")
```

Fixing deliveries alone removes 56% of complaints. The Pareto list tells you where one week of work pays most.

## On your project
Write `../day64/per_question.jsonl` from your best configuration (one line per question, with the fields of the demo), run the file, and read three examples of the top category.

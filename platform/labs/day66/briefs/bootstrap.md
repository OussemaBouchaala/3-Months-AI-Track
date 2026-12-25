# Confidence intervals
**Topic:** bootstrap a confidence interval for a score, and a paired interval for the difference between two configs.

## Real example
A shop measuring the share of customers who return within a month, from only 40 customers:

```python
import random
returned = [1] * 13 + [0] * 27
rng = random.Random(0)
means = sorted(sum(rng.choices(returned, k=40)) / 40 for _ in range(2000))
print(f"{sum(returned) / 40:.2f} [{means[50]:.2f}, {means[1949]:.2f}]")
```

"32%" sounds precise; "32%, somewhere between 18% and 48%" is the honest version with 40 customers.

## On your project
Put an interval on every score of your results table. With 50 questions, expect about 10 points on each side.

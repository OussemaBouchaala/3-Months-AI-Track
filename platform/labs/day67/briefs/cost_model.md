# The cost model
**Topic:** per-query API cost with caching, local hardware cost per month, capacity at peak, and the break-even volume.

## Real example
Renting vs buying a delivery van (a different cost decision, the same break-even logic):

```python
import math
rent_per_day = 120          # TND
buy_monthly = 1500 + 400    # loan + insurance and maintenance, TND
print("buying wins above", math.ceil(buy_monthly / rent_per_day), "days of use per month")
```

Below 16 days a month, renting is cheaper. The same shape decides API vs local GPU: a fixed monthly cost against a price per use.

## On your project
Update `PRICES` from the providers' pages and write the date next to them. Use the average tokens from your logs and the volume from your interview.

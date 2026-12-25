# Why random splits lie on time series
**Topic:** neighbouring time steps are near-duplicates; forward splits are the honest test.

## Real example
Guess a day's temperature by copying the closest day you know. First with a shuffled split, then with the last days held out:

```python
temperature = [20 + day * 0.5 for day in range(20)]      # spring: it gets warmer

def error(known, asked):
    return sum(abs(temperature[day] - temperature[min(known, key=lambda k: abs(k - day))]) for day in asked) / len(asked)

print("shuffled:", error(known=[d for d in range(20) if d % 4], asked=range(0, 20, 4)))
print("forward: ", error(known=range(15), asked=range(15, 20)))
```

Notice: with the shuffled split, yesterday's temperature is always in the training set. In real life, tomorrow has no such neighbour.

## Your mission
Score the same forest with shuffled K-fold and with `TimeSeriesSplit`, and explain the gap.

## Steps
1. `make_series`: `np.cumsum(noise) + 2 * np.sin(2 * np.pi * t / 24)`.
2. `lag_features`: rows `[y[t-1], ..., y[t-lags]]`, target `y[t]`.
3. `score`: mean R² of the forest under a given splitter.
4. **Run**, then link the gap to your MmCows result in `GAP_EXPLANATION`.
5. Bonus: `groups_stay_apart` with `GroupKFold`.

## Done when
**Check** sees shuffled K-fold score far above `TimeSeriesSplit`.

# Underfit to overfit
**Topic:** the gap between train and validation error tells bias from variance.

## Real example
Guessing house prices from their size, with a rule that is too simple and one that memorizes:

```python
train = {50: 100, 80: 170, 120: 230}      # m2: thousand TND
new = {60: 125, 100: 200}

average = sum(train.values()) / len(train)
rules = {
    "always the average": lambda size: average,
    "2 per m2":           lambda size: 2 * size,
    "memorized":          lambda size: train.get(size, 0),
}
for name, rule in rules.items():
    error = lambda homes: sum(abs(rule(size) - price) for size, price in homes.items()) / len(homes)
    print(f"{name:20} train error {error(train):5.1f}   new homes {error(new):5.1f}")
```

Notice: the memorized rule is perfect on the homes it has seen and the worst on new ones. The average is bad on both.

## Your mission
Fit polynomials of degree 1 to 15 and watch both errors.

## Steps
1. `fit_degree`: `make_pipeline(PolynomialFeatures(degree), LinearRegression())`, fit on train, return both MSEs.
2. **Run** and read the table.
3. Plot train and validation MSE against degree (two `plt.plot` calls, log scale).
4. Set `BEST_DEGREE` and explain why high degrees fail.

## Done when
**Check** sees underfitting at 1, overfitting at 15, and your best degree.

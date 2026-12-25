# Measure on Arabic
**Topic:** same metrics, new language: recall at document level, answer spans, and a delta column against the baseline.

## Real example
A team tests 3 spell-checkers against the simplest one. Showing the change against a baseline makes the table readable at a glance:

```python
rows = [{"variant": "no spell-check", "acc": 0.71}, {"variant": "dictionary", "acc": 0.78}, {"variant": "model", "acc": 0.69}]
base = rows[0]["acc"]
print("| variant | acc | Δ |\n|---|---|---|")
for r in rows:
    print(f"| {r['variant']} | {r['acc']:.2f} | {r['acc'] - base:+.2f} |")
```

The `+` in `:+.2f` always prints the sign, so losses stand out as clearly as gains.

## On your project
After days 36 and 40, with Ollama running, add `run_on_arcd()` on the last line. `arabic_results.md` then shows, on 100 real questions, how much normalization and stemming help.

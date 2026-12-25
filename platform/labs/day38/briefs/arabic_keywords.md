# Arabic keyword search
**Topic:** Arabic glues "and", "the", "with", "their" onto words; strip them so keywords can match.

## Real example
An English search engine does the same with plurals and "-ing" (a toy stemmer, rules longest-first, and never cut a word too short):

```python
SUFFIXES = ["ings", "ing", "es", "s"]

def stem(w, min_len=3):
    for s in SUFFIXES:
        if w.endswith(s) and len(w) - len(s) >= min_len:
            return w[: -len(s)]
    return w

for w in ["bookings", "booking", "books", "bus", "is"]:
    print(w, "->", stem(w))
```

"bus" stays "bus" thanks to the minimum length. Arabic needs prefixes too: و (and), ال (the), ب (with), ل (for).

## On your project
Use `tokenize_ar` in your BM25 search of day 20 when the text is Arabic. Day 41 measures how much it helps.

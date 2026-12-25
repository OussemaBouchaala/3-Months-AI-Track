# Citations you can trust
**Topic:** one marker format, no invalid numbers, every sentence cited, and a cheap check that the source supports the sentence.

## Real example
A fact-checker comparing a news summary with its quotes (different domain, same word-overlap trick):

```python
import re
words = lambda t: {w for w in re.findall(r"\w+", t.lower()) if len(w) >= 4}
quote = "The minister announced a budget of 300 million for new schools in 2026."
claims = ["The budget for schools is 300 million.", "The minister resigned after the announcement."]
for c in claims:
    share = len(words(c) & words(quote)) / len(words(c))
    print(f"{share:.2f}", "supported" if share >= 0.5 else "CHECK", "-", c)
```

Word overlap is crude (it misses paraphrases and can't see negation), but it's free, instant, and catches the worst case: a citation that points to a chunk about something else.

## On your project
Log the coverage and the unsupported claims of every answer from now on: they tell you which answers to read first.

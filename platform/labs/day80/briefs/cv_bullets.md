# CV bullets that say something
**Topic:** a linter for CV lines: strong verb, a number, a tool, no filler, 10-30 words.

## Real example
The same work, written twice (a different job, the same rewrite):

```python
before = "Responsible for various tasks related to customer support automation."
after = "Automated 60% of tier-1 support tickets with a Python classifier, cutting first-response time from 4 hours to 9 minutes."
for b in (before, after):
    has_number = any(c.isdigit() for c in b)
    print(f"{'number' if has_number else 'NO NUMBER':9} | {b.split()[0]:12} | {b}")
```

The second one answers what you did, with what, and what changed, in one line.

## On your project
Write `BULLETS` from your own numbers until each one scores 100, then paste them in your CV with the link to the repository.

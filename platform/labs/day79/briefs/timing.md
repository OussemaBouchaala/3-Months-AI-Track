# Time the rehearsal
**Topic:** estimate speaking time per scene, add the app's waiting time, and compare with real rehearsal laps.

## Real example
A wedding speech planned at 3 minutes (different stage, same trap):

```python
speech = "Thank you all for coming tonight " * 70           # about 420 words
wpm = 130
print(f"{len(speech.split()) / wpm:.1f} minutes at {wpm} words per minute")
print("cut about", len(speech.split()) - 3 * wpm, "words")
```

Writing feels short; saying it out loud at a calm pace is longer. Count words before you rehearse.

## On your project
Rehearse twice with a stopwatch, one lap per scene, and enter the laps. Cut words where you run long.

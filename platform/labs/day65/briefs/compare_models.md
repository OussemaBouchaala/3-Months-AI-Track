# Local vs API model
**Topic:** per-category scores, pairwise judging with swapped positions, and a paired comparison on the same questions.

## Real example
Two translators compared by a reviewer who tends to prefer whatever they read first (different task, same bias):

```python
verdicts = {  # (A=Lina, B=Omar) then swapped (A=Omar, B=Lina)
    "doc1": ("A", "B"),   # Lina wins both orders -> Lina
    "doc2": ("A", "A"),   # "first one" both times -> position bias, call it a tie
    "doc3": ("B", "A"),   # Omar wins both orders -> Omar
}
def outcome(ab, ba):
    return "Lina" if (ab, ba) == ("A", "B") else "Omar" if (ab, ba) == ("B", "A") else "tie"
print({d: outcome(*v) for d, v in verdicts.items()})
```

LLM judges have the same first-position bias. Judging both orders and only counting consistent wins removes it.

## On your project
Save one line per question for each model (id, question, sources, answer, category, correct) in `answers_local.jsonl` and `answers_api.jsonl`, then run the file again: it uses them.

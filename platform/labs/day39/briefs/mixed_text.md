# Mixed scripts and Arabizi
**Topic:** detect script and language per text (and per run) before deciding how to process it.

## Real example
A customer-support inbox routes messages to the right team by language. A tiny detector counts known words and characters, no model needed:

```python
import re

FR = {"bonjour", "merci", "commande", "le", "la", "est"}
EN = {"hello", "thanks", "order", "the", "is", "my"}

def route(msg):
    toks = re.findall(r"\w+", msg.lower())
    if sum(bool(re.search("[ء-ي]", t)) for t in toks) >= len(toks) / 2:
        return "arabic team"
    return "french team" if sum(t in FR for t in toks) >= sum(t in EN for t in toks) else "english team"

for m in ["Bonjour, ma commande est en retard", "Hello, my order is late", "طلبيتي متأخرة"]:
    print(route(m), "<-", m)
```

## On your project
Put ten real titles from Tayara in the list at the bottom, and note where the language is wrong.

# The real action, done safely
**Topic:** propose, preview in plain language, confirm once, expire, audit. The model never presses the button.

## Real example
A bank transfer screen works the same way (different action, same steps):

```python
import hashlib, json
pending, done = {}, {}
def propose(to, amount):
    aid = hashlib.sha256(json.dumps({"to": to, "amount": amount}, sort_keys=True).encode()).hexdigest()[:8]
    pending[aid] = (to, amount)
    return aid, f"Send {amount} TND to {to}?"
def confirm(aid):
    if aid in done: return "already sent"
    to, amount = pending.pop(aid)
    done[aid] = True
    return f"sent {amount} TND to {to}"
aid, text = propose("Sami", 150)
print(text); print(confirm(aid)); print(confirm(aid))
```

The double-click doesn't send twice, and nothing is sent until a human reads the sentence and says yes.

## On your project
Start day 31's API on port 8003, then in a terminal, from `work/day57`: `python action_tool.py --real`. Confirm twice and look at the API: there's one visit.

# Guardrails for actions
**Topic:** retries for flaky errors, confirmation for writes, idempotency against doubles, documents as data.

## Real example
A payment bot. The network times out once; the retry must not charge the card twice. The idempotency key makes the second attempt a no-op:

```python
import hashlib, json

charged = set()

def key(name, args):
    return hashlib.sha256((name + json.dumps(args, sort_keys=True)).encode()).hexdigest()[:16]

def charge(args):
    k = key("charge", args)
    if k in charged:
        return {"ok": True, "result": "already charged, nothing done"}
    charged.add(k)
    return {"ok": True, "result": f"charged {args['amount']} TND"}

print(charge({"card": "1234", "amount": 150}))
print(charge({"amount": 150, "card": "1234"}))   # retry after a timeout, keys in another order
```

## On your project
Go through the tools of your own project and mark each one *read* or *write*. Every *write* needs the three guards of this file: a key, a confirmation, and a limit on retries.

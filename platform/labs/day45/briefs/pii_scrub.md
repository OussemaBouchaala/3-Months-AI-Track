# Mask personal data
**Topic:** detect phones, IDs, emails and bank numbers with regex, mask them consistently, and put them back only where it's safe.

## Real example
Masking order numbers in support tickets (a different kind of ID, same idea):

```python
import re
mapping, reverse = {}, {}
def mask(m):
    v = m.group()
    if v not in reverse:
        reverse[v] = f"[ORDER_{len(reverse) + 1}]"
        mapping[reverse[v]] = v
    return reverse[v]
t = re.sub(r"\bCMD-\d{6}\b", mask, "CMD-123456 late, CMD-777777 ok, CMD-123456 again")
print(t)
print(mapping)
```

`re.sub` accepts a function: perfect for numbered placeholders that stay consistent.

## On your project
Run it on five real messages from your interview, and add a pattern for whatever slips through.

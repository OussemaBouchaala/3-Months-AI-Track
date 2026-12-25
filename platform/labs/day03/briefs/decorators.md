# Decorators from memory
**Topic:** a decorator takes a function and returns a wrapper; closures make it work.

## Real example
A function that should only be called with positive amounts. Instead of adding the test to every function, wrap them:

```python
import functools

def positive_only(fn):
    @functools.wraps(fn)
    def wrapper(amount):
        if amount <= 0:
            return "refused"
        return fn(amount)
    return wrapper

@positive_only
def deposit(amount):
    """Put money in."""
    return f"deposited {amount}"

print(deposit(50), "|", deposit(-5))
print(deposit.__name__, "|", deposit.__doc__)
```

Notice: `wrapper` returns what `fn` returned, and `wraps` keeps the name and the docstring.

## Your mission
Write `@timed`, then `@retry(times=3)`, which needs one more level of nesting.

## Steps
1. `timed`: define `wrapper(*args, **kwargs)`, time the call, print it, return the result. Add `@functools.wraps(fn)`.
2. `retry`: inside `decorator`, loop `range(times)`, return on success, remember the last exception, re-raise it at the end.
3. **Run** to see `flaky()` succeed on the third attempt.

## Done when
**Check** confirms results, names and docstrings are kept, and retry gives up after 3 tries.

# Settings and secrets
**Topic:** typed configuration from environment variables and a .env file, every error at once, secrets redacted.

## Real example
A Flask-style app that crashes one missing variable at a time, versus reporting them all (different app, same pain):

```python
env = {"PORT": "eighty"}
needed = {"DB_URL": str, "PORT": int, "SECRET": str}
problems = []
for name, kind in needed.items():
    if name not in env:
        problems.append(f"{name} is required")
        continue
    try:
        kind(env[name])
    except ValueError:
        problems.append(f"{name}: invalid {kind.__name__} {env[name]!r}")
print("; ".join(problems))
```

One run shows all three problems. Deploying on the agency's PC, that's one fix-and-retry instead of three.

## On your project
Create a `.env` for your project, add it to `.gitignore`, and commit a `.env.example` with fake values. Then search your code for `sk-` and `localhost:5432`: nothing should be left.

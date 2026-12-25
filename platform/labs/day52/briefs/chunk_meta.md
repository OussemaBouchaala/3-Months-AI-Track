# Chunks with metadata
**Topic:** sections, stable ids, content hashes and a contextual header, so a chunk knows where it comes from.

## Real example
Recipes split by heading, each step keeping its recipe and section (a different corpus, same idea):

```python
import hashlib
text = "# Couscous\n## Ingredients\nSemolina, lamb.\n## Steps\nSteam twice."
section, out = "", []
for line in text.splitlines():
    if line.startswith("#"):
        section = line.lstrip("#").strip()
    else:
        out.append({"section": section, "text": line, "hash": hashlib.sha1(line.encode()).hexdigest()[:8],
                    "embed_text": f"Couscous > {section}\n{line}"})
for c in out:
    print(c)
```

"Steam twice." alone is meaningless to an embedding model; "Couscous > Steps / Steam twice." isn't.

## On your project
Adapt the `HEADING` pattern to your documents, run the file, and read the `embed_text` of five chunks.

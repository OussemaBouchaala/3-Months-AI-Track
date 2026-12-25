# OCR for scanned pages
**Topic:** detect pages without text, OCR only those, then remove what layout adds: hyphenation, headers, page numbers.

## Real example
Cleaning a book's scanned pages (different documents, the same layout noise):

```python
import re
from collections import Counter
pages = ["THE OLD HOUSE\nIt was a cold mor-\nning.\n12", "THE OLD HOUSE\nShe opened the door.\n13"]
seen = Counter(l for p in pages for l in set(p.splitlines()))
clean = []
for p in pages:
    lines = [l for l in p.splitlines() if seen[l] < len(pages) and not l.strip().isdigit()]
    clean.append(re.sub(r"(?<=[a-z])-\n(?=[a-z])", "", "\n".join(lines)))
print(clean)
```

The running title on every page and the page numbers would otherwise end up inside your chunks, and in every embedding.

## On your project
Install Tesseract with Arabic and French, then try one real scan in a terminal, from `work/day51`: `python ocr_pipeline.py contract.pdf`. Read every page scored under 0.9.

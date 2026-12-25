# Parse real documents
**Topic:** one function per format, clean text out, and a batch that survives a broken file.

## Real example
Extracting text from a spreadsheet saved as CSV, with invisible characters cleaned (a different format, same goal):

```python
import csv, io, re, unicodedata
raw = "﻿nom;ville\n‏سلمى;سوسة\nAli ;  Sfax\n"
rows = list(csv.reader(io.StringIO(raw), delimiter=";"))
clean = [[re.sub(r"\s+", " ", unicodedata.normalize("NFKC", c).replace("﻿", "").replace("‏", "")).strip() for c in r] for r in rows]
print(rows[0], "->", clean[0])
print(clean)
```

The BOM (`﻿`) at the start of an exported file and RLM marks in Arabic text are invisible, but they break string comparisons and keyword search.

## On your project
Put your documents in `work/docs` and run the file. Then read the skipped files and the shortest texts: that's where parsing goes wrong.

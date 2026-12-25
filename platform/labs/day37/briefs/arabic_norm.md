# Normalize Arabic text
**Topic:** many spellings, one form: diacritics, alef variants, taa marbuta, digits.

## Real example
A phone-contacts app matches names however people typed them. The same idea with Latin text: accents and case are "noise" for matching, so both sides get normalized the same way before comparing:

```python
import unicodedata

def norm(s):
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")   # drop accent marks
    return " ".join(s.lower().split())

saved = ["Hélène  Ben Ali", "Raphaël Trabelsi"]
typed = "helene ben ali"
print([name for name in saved if norm(name) == norm(typed)])
```

Arabic diacritics are also "Mn" marks, which is why stripping them works the same way.

## On your project
Paste ten real Arabic messages or titles into `samples` and look for a letter that still differs.

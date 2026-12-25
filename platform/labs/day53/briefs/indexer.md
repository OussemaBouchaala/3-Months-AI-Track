# Incremental indexing
**Topic:** hash every file, compare with the last run, and only re-index what changed.

## Real example
A photo backup that only uploads new or edited photos (different files, same manifest trick):

```python
old = {"img1.jpg": "aa", "img2.jpg": "bb", "img3.jpg": "cc"}
new = {"img1.jpg": "aa", "img2.jpg": "b2", "img4.jpg": "dd"}
print("upload:", sorted(set(new) - set(old)))
print("re-upload:", [n for n in new if n in old and new[n] != old[n]])
print("remove from cloud:", sorted(set(old) - set(new)))
```

Hashing the content (not the modified date) means a copied or touched-but-unchanged file costs nothing.

## On your project
With Postgres and Ollama running, in a terminal, from `work/day53`: `python indexer.py --real`. Run it twice: the second run should index nothing. Then edit one document and run it again.

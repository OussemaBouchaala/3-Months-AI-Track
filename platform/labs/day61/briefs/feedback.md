# Collect feedback
**Topic:** a SQLite table for thumbs up/down, safe SQL, daily stats, and an export of the failures.

## Real example
Why `?` placeholders matter (a different table, the classic attack):

```python
import sqlite3
c = sqlite3.connect(":memory:")
c.execute("CREATE TABLE users (name TEXT)")
c.execute("INSERT INTO users VALUES ('amel'), ('sami')")
evil = "x' OR '1'='1"
print("f-string:", c.execute(f"SELECT count(*) FROM users WHERE name = '{evil}'").fetchone())
print("placeholder:", c.execute("SELECT count(*) FROM users WHERE name = ?", (evil,)).fetchone())
```

The f-string version returns every row; the placeholder version treats the input as plain text.

## On your project
Add `POST /feedback` to the chat service of day 58, and two buttons, 👍 and 👎, under each answer of the page.

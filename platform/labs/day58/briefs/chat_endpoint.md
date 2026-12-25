# The chat endpoint
**Topic:** sessions, short history, follow-up questions that still retrieve the right chunks, and routing to the action desk.

## Real example
A help desk bot that remembers the topic for short follow-ups (different domain, same trick):

```python
history = []
def query_for(message):
    last = next((m for role, m in reversed(history) if role == "user"), None)
    return f"{last} {message}" if last and len(message.split()) <= 5 else message
for msg in ["How do I reset my router password?", "and for the wifi one?"]:
    print("search:", query_for(msg))
    history.append(("user", msg))
```

"and for the wifi one?" alone retrieves nothing useful; joined to the previous question, it finds the right page.

## On your project
Plug in the real `answer` from day 55 and hold a conversation of four messages. A follow-up like "et avec un chat ?" should still get the right answer.

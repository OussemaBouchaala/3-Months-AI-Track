# An API the agent can act on
**Topic:** business rules belong in code behind the API, so no prompt (or prompt injection) can skip them.

## Real example
A clinic's booking endpoint. Whatever the chatbot says, the API refuses a Sunday or a booking in the past, and tells the caller exactly why:

```python
from datetime import datetime, timedelta
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel

app = FastAPI()

class Appointment(BaseModel):
    patient: str
    when: datetime

@app.post("/appointments", status_code=201)
def book(a: Appointment):
    problems = []
    if a.when.weekday() == 6:
        problems.append("closed on Sunday")
    if a.when < datetime.now():
        problems.append("in the past")
    if problems:
        raise HTTPException(422, detail={"problems": problems})
    return {"patient": a.patient, "when": a.when.isoformat()}

client = TestClient(app)
next_monday = datetime.now() + timedelta(days=(7 - datetime.now().weekday()))
print(client.post("/appointments", json={"patient": "Amel", "when": next_monday.replace(hour=10).isoformat()}).status_code)
print(client.post("/appointments", json={"patient": "Amel", "when": "2020-01-05T10:00"}).json())
```

## On your project
Start the API in a terminal, from `work/day31`: `uvicorn visits_api:app --port 8003`. Open http://127.0.0.1:8003/docs and break each rule once. Days 32, 34 and 57 talk to this API.

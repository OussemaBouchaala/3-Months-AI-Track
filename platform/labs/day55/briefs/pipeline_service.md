# The pipeline as a service
**Topic:** one `/ask` endpoint over the whole pipeline, with the retriever and model injected so tests need no database.

## Real example
A weather service whose data source is injected (different service, same pattern):

```python
from fastapi import FastAPI
from fastapi.testclient import TestClient

def create_app(get_temp):
    app = FastAPI()
    @app.get("/temp/{city}")
    def temp(city: str):
        return {"city": city, "celsius": get_temp(city)}
    return app

fake = lambda city: {"Sousse": 24, "Tunis": 21}.get(city)
print(TestClient(create_app(fake)).get("/temp/Sousse").json())
```

In production you pass the real API client; in tests a dict. Same app code, no network in tests.

## On your project
In a terminal, from `work/day55`: `python pipeline_service.py --serve`, then ask five questions of your golden set at http://127.0.0.1:8000/docs.

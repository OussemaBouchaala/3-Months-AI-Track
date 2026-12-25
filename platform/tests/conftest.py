"""The tests use a temporary folder for lab files, progress and settings, never the learner's own."""
import os
import sys
import tempfile
from pathlib import Path

import pytest

data = Path(tempfile.mkdtemp(prefix="bench-tests-"))
os.environ.update(LAB_DIR=str(data / "work"), BENCH_DATA=str(data), RUN_TIMEOUT="3")
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


@pytest.fixture
def folder():
    return data


@pytest.fixture
def client():
    from fastapi.testclient import TestClient

    import server
    with TestClient(server.app, base_url="http://127.0.0.1:8766") as client:
        yield client

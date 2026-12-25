"""The AI client against a small fake provider on this computer."""
import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import bench_llm
import pytest


@pytest.fixture
def provider(monkeypatch, folder):
    """Set `provider.replies` to [(status, body or list of stream events, headers), ...], then read `provider.requests`."""
    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            size = int(self.headers.get("Content-Length", 0))
            fake.requests.append((self.path, dict(self.headers), json.loads(self.rfile.read(size) or "null")))
            status, body, headers = (*fake.replies.pop(0), {})[:3]
            events = "".join(f"data: {json.dumps(e)}\n\n" for e in body) + "data: [DONE]\n\n" if isinstance(body, list) else None
            text = (events or json.dumps(body)).encode()
            self.send_response(status)
            for name, value in {**headers, "Content-Length": len(text)}.items():
                self.send_header(name, str(value))
            self.end_headers()
            self.wfile.write(text)

        do_GET = do_POST

        def log_message(self, *_):
            pass

    fake = HTTPServer(("127.0.0.1", 0), Handler)
    fake.replies, fake.requests = [], []
    threading.Thread(target=fake.serve_forever, daemon=True).start()
    for config in bench_llm.PROVIDERS.values():
        monkeypatch.setitem(config, "base", f"http://127.0.0.1:{fake.server_port}")
    for name in ("GEMINI_API_KEY", "GROQ_API_KEY", "OPENROUTER_API_KEY", "ANTHROPIC_API_KEY", "LLM_PROVIDER"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(bench_llm, "refused", set())
    (folder / "llm_settings.local.json").unlink(missing_ok=True)
    yield fake
    fake.shutdown()


def openai_reply(text):
    return {"choices": [{"message": {"content": text}}], "usage": {"prompt_tokens": 7, "completion_tokens": 3}}


def test_settings_from_the_old_version_still_work(provider, folder):
    (folder / "llm_settings.local.json").write_text(
        '{"provider": "groq", "keys": {"groq": "k1"}, "models": {"groq": "qwen/qwen3.8-27b"}}')
    provider.replies = [(200, openai_reply("<think>hmm</think>\n\nHello"))]
    message = bench_llm.get_client().messages.create(model="claude-haiku-4-5", max_tokens=5, system="Be nice",
                                                     messages=[{"role": "user", "content": "hi"}])
    assert message.content[0].text == "Hello" and message.usage.input_tokens == 7
    path, headers, body = provider.requests[0]
    assert (path, headers["Authorization"], body["model"]) == ("/chat/completions", "Bearer k1", "qwen/qwen3.8-27b")
    assert body["messages"][0] == {"role": "system", "content": "Be nice"} and body["max_tokens"] >= 1024


def test_a_refused_option_is_dropped_and_remembered(provider):
    bench_llm.save_settings("anthropic", "k", "claude-x")
    reply = {"content": [{"type": "thinking", "thinking": ""}, {"type": "text", "text": "ok"}], "usage": {"input_tokens": 1}}
    provider.replies = [(400, {"error": {"message": "`temperature` is not supported"}}),
                        (400, {"error": {"message": "thinking.type disabled is not supported"}}), (200, reply), (200, reply)]
    assert bench_llm.chat([], temperature=0)[0] == "ok"
    assert bench_llm.chat([], temperature=0)[0] == "ok"
    assert len(provider.requests) == 4 and not {"temperature", "thinking"} & provider.requests[-1][2].keys()


def test_labs_wait_when_the_free_limit_is_reached(provider, monkeypatch):
    waited = []
    monkeypatch.setattr(bench_llm.time, "sleep", waited.append)
    bench_llm.save_settings("gemini", "k")
    limit = (429, {"error": {"message": "Quota reached. Please retry in 1m2.5s."}})
    provider.replies = [limit, (200, openai_reply("done"))]
    message = bench_llm.get_client().messages.create(messages=[])
    assert message.content[0].text == "done" and waited == [63]
    provider.replies = [(429, {"error": {"message": "Daily quota. Please retry in 14h2m1s."}})]
    with pytest.raises(bench_llm.LLMError, match="another model"):
        bench_llm.get_client().messages.create(messages=[])


def test_the_tutor_streams_its_answer(provider, client):
    client.post("/api/ai", json={"provider": "openrouter", "key": "secret-1234"})
    provider.replies = [(200, [{"choices": [{"delta": {"content": t}}]} for t in ("<th", "ink>no", "</think>", "Bon", "jour")])]
    question = {"messages": [{"role": "user", "content": "?"}], "context": {"code": "x = {1}", "page": "a {lesson}"}}
    assert client.post("/api/ask", json=question).text == "Bonjour"
    assert "a {lesson}" in provider.requests[0][2]["messages"][0]["content"]
    client.post("/api/ai", json={"provider": "anthropic", "key": "k"})
    provider.replies = [(200, [{"type": "message_start"}, {"type": "content_block_delta", "delta": {"text": "Salut"}}])]
    assert client.post("/api/ask", json=question).text == "Salut"


def test_problems_are_explained(provider, client):
    assert "No AI model is connected" in client.post("/api/ai/test").json()["detail"]
    client.post("/api/ai", json={"provider": "gemini"})
    assert "No API key saved" in client.post("/api/ai/test").json()["detail"]
    client.post("/api/ai", json={"provider": "gemini", "key": "bad"})
    provider.replies = [(401, {"error": {"message": "nope"}}), (404, {"error": "gone"})]
    assert "key was refused" in client.post("/api/ai/test").json()["detail"]
    assert "List models" in client.post("/api/ask", json={"messages": []}).json()["detail"]


def test_settings_never_show_or_lose_a_key(provider, client, folder, monkeypatch):
    client.post("/api/ai", json={"provider": "groq", "key": "first-key-9999"})
    shown = client.post("/api/ai", json={"provider": "groq", "model": "other"}).json()
    assert shown["providers"]["groq"]["key"] == "9999" and shown["providers"]["groq"]["model"] == "other"
    assert "first-key" not in json.dumps(shown)
    monkeypatch.setenv("GEMINI_API_KEY", "from-the-environment")
    client.post("/api/ai", json={"provider": "gemini"})
    saved = (folder / "llm_settings.local.json").read_text()
    assert "first-key-9999" in saved and "from-the-environment" not in saved


def test_only_chat_models_are_listed(provider):
    bench_llm.save_settings("openrouter", "k")
    provider.replies = [(200, {"data": [{"id": n} for n in ("a:free", "paid", "openrouter/free", "whisper:free")]})]
    assert bench_llm.list_models() == ["a:free", "openrouter/free"]

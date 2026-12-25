"""One small client for every AI model Bench can use: the tutor and the labs share it.

Choose a provider once in Bench (Settings). Four of them are free:

    gemini, groq, openrouter    a free API key
    ollama                      open models on your own computer, no key
    anthropic                   paid

In a lab, the client has the shape of the Anthropic SDK, whatever the provider:

    from bench_llm import get_client, current_model
    message = get_client().messages.create(model=current_model(), max_tokens=200, system="...",
                                           messages=[{"role": "user", "content": "hi"}])
    message.content[0].text, message.usage.input_tokens, message.usage.output_tokens

The choice and the keys are saved in platform/llm_settings.local.json, which git ignores.
Only the standard library is used, so there is nothing to install.
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from types import SimpleNamespace

SETTINGS_FILE = Path(os.environ.get("BENCH_DATA", Path(__file__).resolve().parent), "llm_settings.local.json")

PROVIDERS = {
    "gemini": {
        "label": "Google Gemini", "about": "free key", "model": "gemini-flash-lite-latest",
        "base": "https://generativelanguage.googleapis.com/v1beta/openai", "key_url": "https://aistudio.google.com/apikey",
        "options": {"reasoning_effort": "low"},
    },
    "groq": {
        "label": "Groq", "about": "free key, open models, very fast", "model": "qwen/qwen3.8-27b",
        "base": "https://api.groq.com/openai/v1", "key_url": "https://console.groq.com/keys",
        "options": {"reasoning_effort": "none"},
    },
    "openrouter": {
        "label": "OpenRouter", "about": "free key, many free models", "model": "openrouter/free",
        "base": "https://openrouter.ai/api/v1", "key_url": "https://openrouter.ai/keys",
        "options": {"reasoning": {"effort": "low", "exclude": True}},
    },
    "ollama": {
        "label": "Ollama", "about": "open models on this computer, no key", "model": "qwen2.5:3b",
        "base": "http://localhost:11434/v1", "key_url": "https://ollama.com/download",
        "options": {},
    },
    "anthropic": {
        "label": "Anthropic Claude", "about": "paid", "model": "claude-haiku-5-5",
        "base": "https://api.anthropic.com/v1", "key_url": "https://platform.claude.com/settings/keys",
        "options": {"thinking": {"type": "disabled"}},
    },
}
# Settings that not every model accepts: when one is refused, the request is sent again without it.
OPTIONAL = ("temperature", "reasoning_effort", "reasoning", "thinking")
refused = set()
# Many models think before they answer, and those hidden tokens count against max_tokens.
ROOM_TO_THINK = 2048


class LLMError(RuntimeError):
    """What went wrong with a model, and what to do about it."""

    def __init__(self, message, code=None, wait=None):
        super().__init__(message)
        self.code, self.wait = code, wait      # HTTP status, and how many seconds to wait before trying again


# ---------------------------------------------------------------- settings
def saved_settings():
    try:
        data = json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        data = {}
    return {"provider": data.get("provider", ""), "keys": data.get("keys") or {}, "models": data.get("models") or {}}


def save_settings(provider, key="", model=""):
    """Choose a provider. Without a key, the one already saved stays; without a model, Bench's default is used."""
    settings = saved_settings()
    settings["provider"] = provider
    if key:
        settings["keys"][provider] = key
    settings["models"][provider] = "" if model == PROVIDERS[provider]["model"] else model
    SETTINGS_FILE.write_text(json.dumps(settings, indent=2), encoding="utf-8")


def load_settings():
    """The saved settings, with GEMINI_API_KEY, GROQ_API_KEY, ... and LLM_PROVIDER first if they are set."""
    settings = saved_settings()
    for name in PROVIDERS:
        if key := os.environ.get(f"{name.upper()}_API_KEY"):
            settings["keys"][name] = key
    settings["provider"] = os.environ.get("LLM_PROVIDER") or settings["provider"] \
        or next((name for name in PROVIDERS if settings["keys"].get(name)), "")
    return settings


def current_provider():
    provider = load_settings()["provider"]
    if provider not in PROVIDERS:
        raise LLMError("No AI model is connected yet. Open Settings in Bench, choose a free provider such as "
                       "Google Gemini, paste its key and press Save and test.")
    return provider


def current_model(provider=None):
    provider = provider or current_provider()
    return load_settings()["models"].get(provider) or PROVIDERS[provider]["model"]


# ---------------------------------------------------------------- requests
def _open(provider, path, payload=None):
    """Send one request to a provider. Returns the open response, or raises a readable LLMError."""
    config, key = PROVIDERS[provider], load_settings()["keys"].get(provider, "")
    if not key and provider != "ollama":
        raise LLMError(f"No API key saved for {config['label']}. Get one at {config['key_url']}, then paste it in Settings.")
    headers = {"x-api-key": key, "anthropic-version": "2023-06-01"} if provider == "anthropic" \
        else {"Authorization": f"Bearer {key or 'ollama'}"}
    request = urllib.request.Request(config["base"] + path, json.dumps(payload).encode() if payload else None, {
        **headers, "Content-Type": "application/json", "User-Agent": "Bench/2.0"})   # some hosts block Python's default
    try:
        return urllib.request.urlopen(request, timeout=120)
    except urllib.error.HTTPError as error:
        raise _readable(provider, error) from None
    except (urllib.error.URLError, TimeoutError) as error:
        if provider == "ollama":
            raise LLMError("Can't reach Ollama. Install it from https://ollama.com/download, open it (or run `ollama "
                           f"serve`), then `ollama pull {config['model']}`.") from None
        raise LLMError(f"Can't reach {config['label']}: {getattr(error, 'reason', error)}. "
                       "Check your internet connection and try again.") from None


def _readable(provider, error):
    body = error.read().decode("utf-8", "replace")
    try:
        details = json.loads(body)
        details = details[0] if isinstance(details, list) else details
        message = details["error"]["message"]
    except (ValueError, KeyError, IndexError, TypeError):
        message = body
    code, message = error.code, message.strip()[:500]
    said = f" {PROVIDERS[provider]['label']} said ({code}): {message}"
    if code in (429, 503, 529):
        after = error.headers.get("Retry-After", "")
        told = re.search(r" in (?:(\d+)h)?(?:(\d+)m)?(\d+)(?:\.\d+)?s", message)      # "try again in 1m12.5s"
        wait = int(told[1] or 0) * 3600 + int(told[2] or 0) * 60 + int(told[3]) + 1 if told \
            else int(after) if after.isdigit() else 20
        return LLMError("The free limit is reached, or the model is busy: wait a little, or choose another model in "
                        "Settings." + said, code, wait)
    if code in (401, 403) or "api key" in message.lower():
        return LLMError("The API key was refused. Copy it again into Settings." + said, code)
    if code == 404:
        return LLMError("This model isn't available any more. In Settings, press List models and choose another." + said, code)
    if code == 402 or "credit" in message.lower():
        return LLMError("This account has no credit left. Choose a free provider in Settings." + said, code)
    return LLMError("The model returned an error." + said, code)


def _ask(messages, system, max_tokens, temperature, model, provider, stream, patience=0):
    """Send a conversation, waiting out rate limits for up to `patience` seconds. Returns the open response."""
    model = model or current_model(provider)
    payload = {"model": model, "messages": list(messages), "max_tokens": max_tokens, "stream": stream,
               **PROVIDERS[provider]["options"], "temperature": temperature}
    payload = {name: value for name, value in payload.items() if value is not None and (model, name) not in refused}
    if provider == "anthropic":
        path = "/messages"
        if system:
            payload["system"] = system
    else:
        path = "/chat/completions"
        if system:
            payload["messages"].insert(0, {"role": "system", "content": system})
        if provider != "ollama":
            payload["max_tokens"] = max(max_tokens, ROOM_TO_THINK)
    while True:
        try:
            return _open(provider, path, payload)
        except LLMError as error:
            unwanted = [name for name in OPTIONAL if name in payload and name.split("_")[0] in str(error).lower()]
            if error.code == 400 and unwanted:
                del payload[unwanted[0]]
                refused.add((model, unwanted[0]))
                payload["max_tokens"] = max(payload["max_tokens"], ROOM_TO_THINK)
            elif error.wait and error.wait <= patience:
                print(f"The model's free limit is reached: trying again in {error.wait:.0f} s", file=sys.stderr)
                time.sleep(error.wait)
                patience -= error.wait
            else:
                raise


def chat(messages, system=None, temperature=None, max_tokens=800, model=None, provider=None, patience=0):
    """Send a conversation. Returns (text, tokens in, tokens out)."""
    provider = provider or current_provider()
    with _ask(messages, system, max_tokens, temperature, model, provider, False, patience) as response:
        reply = json.load(response)
    usage = reply.get("usage") or {}
    if provider == "anthropic":
        text = "".join(block.get("text", "") for block in reply.get("content", []))
        return text, usage.get("input_tokens", 0), usage.get("output_tokens", 0)
    text = (reply.get("choices") or [{}])[0].get("message", {}).get("content") or ""
    return "".join(_without_thinking([text])), usage.get("prompt_tokens", 0), usage.get("completion_tokens", 0)


def stream(messages, system=None, max_tokens=2000):
    """Send a conversation and yield the answer piece by piece."""
    provider = current_provider()

    def pieces():
        with _ask(messages, system, max_tokens, None, None, provider, True) as response:
            for line in response:
                if line.startswith(b"data: {"):
                    event = json.loads(line[6:])
                    if event.get("error"):
                        raise LLMError(f"The answer stopped: {event['error']}")
                    delta = event.get("delta") if provider == "anthropic" else (event.get("choices") or [{}])[0].get("delta")
                    yield (delta or {}).get("text" if provider == "anthropic" else "content") or ""

    return _without_thinking(pieces())


def _without_thinking(pieces):
    """Some open models write their reasoning first, between <think> tags: keep only the answer."""
    start = ""
    for piece in pieces:
        if start is None:
            yield piece
            continue
        start += piece
        if "</think>" in start:
            yield start.split("</think>")[-1].lstrip()
            start = None
        elif start.strip() and not start.lstrip().startswith("<think>"[:len(start.lstrip())]):
            yield start
            start = None
    if start and not start.lstrip().startswith("<think>"):
        yield start


def list_models():
    """The chat models the saved key can use."""
    provider = current_provider()
    with _open(provider, "/models") as response:
        names = {model.get("id", "").removeprefix("models/") for model in json.load(response).get("data", [])}
    if provider == "gemini":
        names = {name for name in names if name.startswith("gemini")}
    if provider == "openrouter":
        names = {name for name in names if name.endswith(":free") or name == "openrouter/free"}
    not_chat = ("whisper", "tts", "audio", "speech", "live", "image", "guard", "embed", "bge", "orpheus", "robotics", "computer-use")
    return sorted(name for name in names if name and not any(word in name.lower() for word in not_chat))


# ---------------------------------------------------------------- the client used in labs
class Client:
    """Used like anthropic.Anthropic(), but talks to the provider chosen in Settings."""

    def __init__(self):
        self.messages = SimpleNamespace(create=self._create)

    @staticmethod
    def _create(messages, model=None, max_tokens=800, system=None, temperature=None, **_):
        provider = current_provider()
        if model and model.startswith("claude") and provider != "anthropic":
            model = None      # a Claude name means nothing to the other providers: use the one from Settings
        text, tokens_in, tokens_out = chat(messages, system, temperature, max_tokens, model, provider, patience=180)
        return SimpleNamespace(content=[SimpleNamespace(type="text", text=text)], model=model or current_model(provider),
                               usage=SimpleNamespace(input_tokens=tokens_in, output_tokens=tokens_out))


def get_client():
    current_provider()      # fails now, with a helpful message, instead of at the first call
    return Client()


if __name__ == "__main__":
    print(current_provider(), current_model())
    print(chat([{"role": "user", "content": "Say hello in Tunisian Arabic, in one line."}])[0])

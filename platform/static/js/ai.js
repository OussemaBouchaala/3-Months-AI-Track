// The AI tutor: a panel that knows the lesson, the code and the output on screen.
import { $, S, api, esc } from "./core.js";
import { context } from "./bench.js";
import { steps } from "./levels.js";
import { md } from "./markdown.js";
import { openSettings } from "./settings.js";

const panel = $("#tutor");
let messages = [];

/** Stream an answer into `out` as it is written. Resolves to its text, or "" if it failed. */
export async function ask(conversation, out, mode = "tutor") {
  const step = steps(S.day).find(one => one.key === S.step).label, page = $("#guide").innerText;
  let text = "";
  out.innerHTML = `<p class="hint">Thinking…</p>`;
  try {
    const { body } = await api("/api/ask", { messages: conversation, mode, context: { level: S.day.title, step, page, ...context() } });
    const reader = body.pipeThrough(new TextDecoderStream()).getReader();
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      text += part.value;
      const inCode = (text.match(/^```/gm) || []).length % 2;
      out.innerHTML = md(inCode ? text + "\n```" : text);
    }
    return text;
  } catch (error) {
    out.innerHTML = `${text ? md(text) : ""}<p class="error">${text ? "The answer was cut off." : esc(error.message)}</p><button class="link" data-ai-settings>AI settings</button>`;
    return "";
  }
}

const say = (who, html) => { $("#chat").insertAdjacentHTML("beforeend", `<div class="${who}" dir="auto">${html}</div>`); return $("#chat").lastElementChild; };
function restart() {
  messages = [];
  $("#chat").innerHTML = "";
  say("tutor", `<p>I can see this lesson, your code and its output. What isn't clear?</p>
    ${["Explain this more simply, with a real-life example.", "Give me a hint, without the solution.", "Why does my code fail?", "Quiz me with 3 short questions, one at a time."]
      .map(question => `<button class="btn" data-tutor="${esc(question)}">${esc(question)}</button>`).join("")}`);
}

async function askTutor(question) {
  panel.showPopover();
  if ($("#send").disabled) return;
  const chat = $("#chat");
  say("me", esc(question));
  messages.push({ role: "user", content: question });
  $("#send").disabled = true;
  const box = say("tutor", ""), follow = new MutationObserver(() => { chat.scrollTop = Math.min(chat.scrollHeight, box.offsetTop - 60); });
  follow.observe(box, { childList: true });         // keep the start of the answer in view
  const answer = await ask(messages, box);
  follow.disconnect();
  $("#send").disabled = false;
  if (answer) messages.push({ role: "assistant", content: answer }); else messages.pop();
}

panel.innerHTML = `<header><h2>AI tutor</h2><button class="btn quiet" id="restart">New chat</button><button class="btn quiet" popovertarget="tutor">Close</button></header>
  <div id="chat"></div><form><textarea rows="2" placeholder="Ask anything" aria-label="Your question"></textarea><button class="btn main" id="send">Send</button></form>`;
restart();
const form = $("form", panel), box = $("textarea", panel);
form.onsubmit = event => {
  event.preventDefault();
  if (!box.value.trim() || $("#send").disabled) return;
  askTutor(box.value.trim());
  box.value = "";
};
box.onkeydown = event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); form.requestSubmit(); } };
panel.addEventListener("toggle", event => event.newState === "open" && box.focus());
$("#restart").onclick = restart;
document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (button?.dataset.tutor) askTutor(button.dataset.tutor);
  if (button && "aiSettings" in button.dataset) openSettings();
});

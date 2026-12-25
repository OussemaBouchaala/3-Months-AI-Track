// Turns lessons, briefs and tutor answers into HTML: Markdown, plus the interactive blocks of a lesson.
import { ask } from "./ai.js";
import { run, scratch } from "./bench.js";
import { $, S, esc, json, shuffle, toast } from "./core.js";
import { addToNotes } from "./notes.js";
import CodeMirror from "../vendor/codemirror.js";

/* ---------- Text ---------- */
export function inline(text) {
  const codes = [];
  return esc(text)
    .replace(/`([^`]+)`/g, (_, code) => `\u0000${codes.push(code) - 1}\u0000`)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(?<![*\w])\*([^*\s](?:[^*]*[^*\s])?)\*(?![*\w])/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
}

const MODES = { python: "python", bash: "shell", yaml: "yaml", dockerfile: "dockerfile", json: "application/json", sql: "text/x-sql", html: "htmlmixed" };
export function highlight(code, language = "python") {
  let html = "";
  CodeMirror.runMode(code, MODES[language] || "text/plain", (text, style) => {
    html += style ? `<span class="${style.split(" ").map(name => "cm-" + name).join(" ")}">${esc(text)}</span>` : esc(text);
  });
  return html;
}

function table(lines) {
  const cells = line => line.replace(/^\||\|$/g, "").split("|").map(cell => inline(cell.trim()));
  const [head, , ...rows] = lines.map(cells);
  return `<div class="table"><table><tr>${head.map(cell => `<th>${cell}</th>`).join("")}</tr>${
    rows.map(row => `<tr>${row.map(cell => `<td dir="auto">${cell}</td>`).join("")}</tr>`).join("")}</table></div>`;
}

function paragraphs(text) {
  let html = "", open = null;       // the block being read: {tag, lines, start}
  const close = () => {
    if (open?.tag === "p") html += `<p dir="auto">${inline(open.lines.join(" "))}</p>`;
    else if (open?.tag === "table") html += table(open.lines);
    else if (open) html += `<${open.tag}${open.start > 1 ? ` start="${open.start}"` : ""}>${open.lines.map(item => `<li dir="auto">${inline(item)}</li>`).join("")}</${open.tag}>`;
    open = null;
  };
  const add = (tag, line, start) => {
    if (open?.tag !== tag) { close(); open = { tag, lines: [], start }; }
    open.lines.push(line);
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const heading = line.match(/^(#{2,4}) (.*)/), bullet = line.match(/^[-*] (.*)/), number = line.match(/^(\d+)\. (.*)/);
    if (!line) close();
    else if (heading) { close(); html += `<h${heading[1].length + 1}>${inline(heading[2])}</h${heading[1].length + 1}>`; }
    else if (bullet) add("ul", bullet[1]);
    else if (number) add("ol", number[2], +number[1]);
    else if (line.startsWith("|")) add("table", line);
    else if (open && open.tag !== "p" && open.tag !== "table") open.lines[open.lines.length - 1] += " " + line;
    else add("p", line);
  }
  close();
  return html;
}

const code = (text, language) => `<div class="snippet"><pre><code>${highlight(text, language)}</code></pre>
  <div class="snippet-bar"><button data-copy>Copy</button>${language === "python"
    ? `<button data-edit title="Open it in the scratchpad">Edit</button><button data-run>Run</button>` : ""}</div>
  <textarea hidden>${esc(text)}</textarea></div>`;

/** Markdown and lesson blocks (":::name title", then text, then ":::") as HTML. */
export function md(source) {
  let html = "", last = 0;
  for (const block of source.matchAll(/^:::(\w+)[ \t]*(.*)\n([\s\S]*?)^:::[ \t]*$|^```(\w*)\n([\s\S]*?)^```[ \t]*$/gm)) {
    html += paragraphs(source.slice(last, block.index));
    html += block[1] ? (BLOCKS[block[1]] || BLOCKS.key)(block[2].trim(), block[3].trim()) : code(block[5].replace(/\n$/, ""), block[4]);
    last = block.index + block[0].length;
  }
  return html + paragraphs(source.slice(last));
}

/* ---------- Lesson blocks ---------- */
const note = (name, label) => (title, body) => `<div class="note ${name}"><b class="tag">${title ? inline(title) : label}</b>${md(body)}</div>`;
const activity = (name, label, body) => `<div class="activity ${name}"><b class="tag">${label}</b>${body}</div>`;

/** "front :: back" lines of a cards block. */
export const cardsOf = body => body.split("\n").filter(line => line.includes("::")).map(line => line.split("::").map(side => side.trim()));

const BLOCKS = {
  hook: note("hook", "Real situation"),
  analogy: note("analogy", "Think of it like this"),
  key: note("key", "Remember this"),
  mistake: note("mistake", "Common mistake"),
  reveal: (title, body) => `<details class="note"><summary>${inline(title)}</summary>${md(body)}</details>`,
  predict(question, body) {
    const [more, answer] = body.split(/^---$/m);
    return activity("predict", "Predict first", `<p class="ask">${inline(question)}</p>${md(more)}
      <textarea placeholder="Your guess, even a rough one: guessing first makes the answer stick" aria-label="Your guess"></textarea>
      <button class="btn" data-reveal disabled>Show the answer</button><div class="answer" hidden>${md(answer || "")}</div>`);
  },
  check(title, body) {
    const lines = body.split("\n"), of = mark => lines.filter(line => line.startsWith(mark + " ")).map(line => line.slice(2));
    const options = [...of("*"), ...of("-")];
    return activity("check", "Quick check", choice({ q: of("?")[0] || title, options, answer: 0, explain: of(">").join(" ") }));
  },
  cards: (title, body) => activity("cards", title || "Flashcards: say the answer, then flip", `<div class="flashcards">${cardsOf(body).map(([front, back]) =>
    `<button data-flip aria-label="Flip the card"><span dir="auto">${inline(front)}</span><span dir="auto" hidden>${inline(back)}</span></button>`).join("")}</div>`),
  explain: (question, body) => activity("explain", "Explain it in your own words", `<p class="ask">${inline(question || body)}</p>
      <textarea placeholder="As if you were teaching a friend, in 2 to 4 sentences" aria-label="Your explanation"></textarea>
      <button class="btn" data-feedback disabled>Get feedback</button> <button class="btn" data-keep disabled>Save to my notes</button>
      <div class="answer" hidden></div>`),
};

/** A multiple-choice question: used in lessons, quizzes and reviews. Each click dispatches a "choice" event. */
export function choice({ q, options, answer, explain }) {
  const [question, ...rest] = q.split("\n");
  return `<div class="choice"><p class="ask" dir="auto">${inline(question)}</p>${rest.length ? `<pre><code>${highlight(rest.join("\n").trim())}</code></pre>` : ""}
    ${shuffle(options.map((text, i) => `<button data-choice="${i === answer ? 1 : 0}" dir="auto">${inline(text)}</button>`)).join("")}
    <div class="why" hidden>${inline(explain || "")}</div></div>`;
}
function choose(button) {
  const box = button.closest(".choice"), right = button.dataset.choice === "1";
  box.querySelectorAll("[data-choice]").forEach(option => {
    option.disabled = true;
    if (option.dataset.choice === "1") option.classList.add("right");
  });
  if (!right) button.classList.add("wrong");
  const why = $(".why", box);
  why.hidden = false;
  why.insertAdjacentHTML("afterbegin", right ? "<b>Right.</b> " : "<b>Not quite.</b> ");
  box.dispatchEvent(new CustomEvent("choice", { bubbles: true, detail: right }));
}

/* ---------- One listener for every block, wherever it appears ---------- */
document.addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;
  const is = name => name in button.dataset, block = button.closest(".activity"), snippet = button.closest(".snippet");
  if (is("choice")) return choose(button);
  if (is("flip")) return [...button.children].forEach(side => { side.hidden = !side.hidden; });
  if (is("reveal")) { $(".answer", block).hidden = false; return button.remove(); }
  if (is("keep")) { await addToNotes(S.day, $("textarea", block).value.trim()); button.disabled = true; return toast("Added to this level's notes"); }
  if (is("feedback")) {
    const answer = $(".answer", block), text = $("textarea", block).value.trim();
    button.disabled = true;
    answer.hidden = false;
    await ask([{ role: "user", content: `Question: ${$(".ask", block).innerText}\n\nMy explanation: ${text}` }], answer, "feedback");
    button.disabled = false;
  }
  if (!snippet) return;
  const source = $("textarea", snippet).value;
  if (is("copy")) { await navigator.clipboard.writeText(source); toast("Copied"); }
  if (is("edit")) { button.closest("[popover]")?.hidePopover(); scratch(source); }
  if (is("run")) {
    if (!$(".output", snippet)) snippet.insertAdjacentHTML("beforeend", `<div class="output"></div>`);
    run({ day: S.day.folder, name: "example.py", content: source, keep: false }, $(".output", snippet), button);
  }
});
document.addEventListener("input", event => {
  const block = event.target.closest(".activity");
  if (!block) return;
  const long = event.target.value.trim().length;
  block.querySelectorAll("[data-reveal]").forEach(button => { button.disabled = long < 2; });
  block.querySelectorAll("[data-feedback], [data-keep]").forEach(button => { button.disabled = long < 15; });
});

/** Split a text on its "## " headings (not the ones inside code): [{title, body}]. */
export function sections(source) {
  const parts = [{ title: "", body: [] }];
  let inCode = false;
  for (const line of source.trim().split("\n")) {
    if (line.startsWith("```")) inCode = !inCode;
    if (!inCode && line.startsWith("## ")) parts.push({ title: line.slice(3).trim(), body: [] });
    else parts.at(-1).body.push(line);
  }
  return parts.map(part => ({ title: part.title, body: part.body.join("\n").trim() })).filter(part => part.title || part.body);
}

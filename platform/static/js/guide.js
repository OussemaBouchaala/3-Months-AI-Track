// The left side of the page: one screen for each step of a level.
import { goTo, refresh } from "./app.js";
import { load, reset, reveal, runFile, checkFile, showFile } from "./bench.js";
import { $, P, S, active, addDays, api, esc, json, place, save, today } from "./core.js";
import { celebrate } from "./game.js";
import { cleared, next, passes, starsHTML, steps, tickMissions, tickedBy } from "./levels.js";
import { openMap } from "./map.js";
import { choice, highlight, inline, md, sections } from "./markdown.js";

const guide = $("#guide");
const show = html => { guide.innerHTML = `<div class="page">${html}</div>`; guide.scrollTop = 0; };
const nextBar = note => `<div class="next">${note ? `<span class="hint">${note}</span>` : ""}<button class="btn main" data-next>${nextLabel()}</button></div>`;

/** Where the Next button leads: the next file, the next step, or the next level. */
function destination() {
  const list = steps(S.day), i = list.findIndex(step => step.key === S.step);
  if (S.step === "practice" && S.file < S.day.files.length - 1) return { file: S.file + 1, label: S.day.files[S.file + 1].title };
  if (list[i + 1]) return { step: list[i + 1].key, label: list[i + 1].label };
  return next(S.day) && { day: next(S.day), label: next(S.day).title };
}
const nextLabel = () => destination() ? `Next: ${inline(destination().label)} →` : "Open the map";

export const showGuide = () => ({ learn, practice, quiz: () => quiz("quiz"), boss: () => quiz("retest"), missions })[S.step]();

guide.addEventListener("click", event => {
  const data = event.target.closest("button")?.dataset;
  if (!data) return;
  if ("next" in data) {
    if (S.step === "learn" && !P.lessons[S.day.id]) { P.lessons[S.day.id] = true; active(); }
    const to = destination();
    if (!to) openMap(); else if (to.file) openFile(to.file); else goTo(to.day || S.day, to.step);
  }
  if ("file" in data) openFile(+data.file);
});

/* ---------- Learn: the lesson, one part at a time ---------- */
function learn() {
  const day = S.day, parts = sections(day.lesson), at = place(day);
  const part = i => `<section>${parts[i].title ? `<h2>${inline(parts[i].title)}<button class="link quiet" title="Ask the AI tutor"
    data-tutor="${esc(`I don't fully understand "${parts[i].title}". Explain it more simply, with another real-life example.`)}">Not clear?</button></h2>` : ""}${md(parts[i].body)}</section>`;
  let shown = P.lessons[day.id] || at.learnAll ? parts.length : Math.min(at.learnUpto || 1, parts.length);

  show(`<p class="lead">${inline(day.why)}</p><p class="goal"><b>Goal</b> ${inline(day.done_when)}</p>
    <div id="parts">${parts.slice(0, shown).map((_, i) => part(i)).join("")}</div><div id="more"></div>`);
  const footer = () => {
    $("#more").innerHTML = shown < parts.length
      ? `<div class="next"><button class="link quiet" data-all>Show the whole lesson</button><button class="btn main" data-more>${inline(parts[shown].title)} ↓</button>
         <progress max="${parts.length}" value="${shown}" aria-label="Part ${shown} of ${parts.length}"></progress></div>`
      : (day.resources.length ? `<p class="resources"><b>Go deeper</b> ${day.resources.map(link => `<a href="${esc(link.url)}" target="_blank" rel="noopener">${esc(link.label)}</a>`).join(" · ")}</p>` : "")
        + nextBar(P.lessons[day.id] ? "" : "This marks the lesson as read.");
  };
  $("#more").onclick = event => {
    if (event.target.matches("[data-more], [data-all]")) {
      const from = shown;
      shown = event.target.matches("[data-all]") ? parts.length : shown + 1;
      at.learnUpto = shown;
      if (shown === parts.length) at.learnAll = true;
      save();
      for (let i = from; i < shown; i++) $("#parts").insertAdjacentHTML("beforeend", part(i));     // what was answered above stays
      footer();
      $("#parts").children[from].scrollIntoView({ behavior: "smooth" });
    }
  };
  footer();
}

/* ---------- Practice ---------- */
function openFile(i) {
  S.file = place(S.day).ex = i;
  save();
  practice();
  showFile();
}
/** The parts of the screen that change when checks pass. */
function status() {
  const day = S.day, lab = day.files[S.file];
  $("#fileNav").innerHTML = day.files.length < 2 ? "" : day.files.map((file, i) =>
    `<button data-file="${i}" class="${i === S.file ? "on" : ""} ${passes(day, file) ? "passed" : ""}">${passes(day, file) ? "✓ " : ""}${esc(file.name)}</button>`).join("");
  $("#passed").innerHTML = passes(day, lab) ? `<p class="done">✓ All checks pass.</p>` : "";
  $("#next").innerHTML = nextBar(lab.has_check && !passes(day, lab) ? "You can come back to it any time." : "");
}
document.addEventListener("checked", () => {
  if (S.step === "practice") status();
  const day = S.day, before = cleared(day);
  tickMissions(day);
  refresh();
  if (!before && cleared(day)) celebrate(day);
});

function practice() {
  const lab = S.day.files[S.file], guided = lab.study && lab.name.endsWith(".py"), [topic, ...rest] = lab.brief.split("\n");
  const parts = sections(rest.join("\n")), example = parts.find(part => part.title === "Real example"), others = parts.filter(part => part !== example);
  const warmUp = example && md(example.body), text = others.map(part => (part.title ? `<h3>${inline(part.title)}</h3>` : "") + md(part.body)).join("");
  show(`<nav id="fileNav"></nav><h2>${inline(lab.title)}</h2><p class="lead">${inline(topic.replace("**Topic:** ", ""))}</p>
    ${!example ? "" : lab.study ? `<details class="note"><summary>Warm-up: the same idea on a smaller problem</summary>${warmUp}</details>`
      : `<h3>A real example first</h3>${warmUp}`}
    ${guided ? "" : text}<div id="walkthrough"></div>${guided ? text : ""}<div id="passed"></div>
    ${lab.has_check && !lab.study ? `<button class="link quiet" data-tutor="Give me a hint for the next step of this exercise, without the solution.">Stuck? Ask for a hint</button>` : ""}
    <div id="next"></div>`);
  status();
  if (guided) walkthrough(S.day, lab);
}

/** Study files: read each function, guess what its example prints, run it, then run the whole file. */
async function walkthrough(day, lab) {
  const file = await load(day, lab), box = $("#walkthrough"), content = () => file.doc.getValue();
  if (/\bTODO\b/.test(content()) && !/\bTODO\b/.test(lab.starter)) {
    box.innerHTML = `<div class="note mistake"><b class="tag">An older version</b><p>This file still has blanks to fill in. The complete version explains every part.</p>
      <button class="btn" id="complete">Load the complete version</button></div>`;
    $("#complete").onclick = async () => { await showFile(); await reset(); practice(); };
    return;
  }
  const { intro, steps: parts, main, error } = await json("/api/walkthrough", { day: file.day, name: file.name, content: content() });
  if (day !== S.day || lab !== day.files[S.file] || S.step !== "practice") return;
  const source = example => `<span class="prompt">&gt;&gt;&gt;</span> ${highlight(example.source).replace(/\n/g, `\n<span class="prompt">...</span> `)}`;
  box.innerHTML = error ? `<p class="note mistake">This file can't be read. ${esc(error)}</p>` : `${md(intro.startsWith(lab.title + ".\n") ? intro.slice(lab.title.length + 1) : intro)}
    ${parts.map((part, i) => `<section class="part"><h2><code>${esc(part.signature.split("(")[0])}</code><button class="link quiet" data-reveal-name="${esc(part.name)}">Show in the editor</button></h2>
      ${md(part.explain)}<div class="snippet"><pre><code>${highlight(part.code)}</code></pre></div>
      ${part.examples.length ? `<div class="activity"><b class="tag">What will this print?${part.note ? ` (${inline(part.note)})` : ""}</b>
        <pre class="session">${part.examples.map(source).join("\n")}</pre><button class="btn" data-example="${i}">Run it</button></div>` : ""}</section>`).join("")}
    <section class="part"><h2>The whole file</h2>${main ? `<p>This is what <b>Run</b> does:</p><div class="snippet"><pre><code>${highlight(main)}</code></pre></div>` : ""}
      <button class="btn main" id="runAll">Run the whole file</button>${lab.has_check ? ` <button class="btn" id="checkAll">Check it</button>` : ""}</section>`;
  box.onclick = async event => {
    const button = event.target.closest("button"), data = button?.dataset || {};
    if (data.revealName) reveal(data.revealName);
    if (button?.id === "runAll") runFile();
    if (button?.id === "checkAll") checkFile();
    if (!data.example) return;
    const part = parts[data.example], session = button.previousElementSibling;
    button.disabled = true;
    try {
      const found = await json("/api/example", { day: file.day, name: file.name, content: content(), step: part.name });
      if (found.error) throw new Error(found.error);
      session.innerHTML = found.results.map(result => source(result)
        + (result.got ? `\n<span class="${result.error && !result.ok ? "error" : "result"}">${esc(result.got)}</span>` : "")
        + (result.yours ? `\n<span class="prompt"># from your own files, so it may differ from the docstring</span>`
          : result.ok ? "" : `\n<span class="prompt"># the docstring says: ${esc(result.want)}</span>`)).join("\n");
      P.examplesRun += 1;
      active();
    } catch (failure) {
      session.innerHTML = `<span class="error">${esc(failure.message)}</span>`;
    }
    button.disabled = false;
    button.textContent = "Run it again";
  };
}

/* ---------- Quiz and boss: answer from memory, with the explanation at once ---------- */
function quiz(kind) {
  const day = S.day, boss = kind === "retest", questions = day[kind], best = P[kind][day.id];
  let right = 0, left = questions.length;
  show(`<p class="lead">${boss ? "Ten questions on the whole week. 8 right answers win the arena." : "Answer from memory: that is what makes it stick."}${best ? ` Your best: ${best.best} of ${best.total}.` : ""}</p>
    ${questions.map(question => `<section class="question">${choice(question)}</section>`).join("")}<div id="result"></div>`);
  $(".page", guide).addEventListener("choice", event => {
    const i = [...guide.querySelectorAll(".question")].indexOf(event.target.closest(".question")), card = `${day.id}:q${i}`;
    if (event.detail) right++;
    else if (!boss) P.review[card] = { box: 0, due: addDays(today(), 1), seen: (P.review[card]?.seen || 0) + 1, last: today() };     // back tomorrow
    if (--left) return save();
    const before = cleared(day), better = !best || right / questions.length >= best.best / best.total;
    P[kind][day.id] = { ...(better ? { best: right, total: questions.length } : best), attempts: (best?.attempts || 0) + 1, last: right };
    active();
    tickMissions(day);
    refresh();
    const won = boss ? right >= 8 : right === questions.length;
    $("#result").innerHTML = `<p class="${won ? "done" : "lead"}"><b>${right} of ${questions.length}.</b> ${boss ? (won ? "Boss defeated!" : "Not yet: go back to the topics you missed, then try again.")
      : won ? "Perfect, that's a star ★" : "The ones you missed come back in tomorrow's review."} <button class="link" id="retry">Try again</button></p>${nextBar()}`;
    $("#retry").onclick = () => quiz(kind);
    $("#result").scrollIntoView({ behavior: "smooth", block: "nearest" });
    if (!before && cleared(day)) celebrate(day);
  });
}

/* ---------- Missions: what clears the level ---------- */
function missions() {
  const day = S.day, list = P.tasks[day.id] ??= [];
  show(`<p class="lead">${cleared(day) ? `Level cleared ${starsHTML(day)}` : "Finish these to clear the level. Labs, notes and the boss tick theirs for you."}</p>
    <div class="tasks">${day.tasks.map((task, i) => `<label><input type="checkbox" value="${i}" ${list[i] ? "checked" : ""}><span>${inline(task)}${
      list[i] && tickedBy(day, i) ? ` <small>✓ ${tickedBy(day, i)}</small>` : ""}</span></label>`).join("")}</div>
    <p class="goal"><b>Done when</b> ${inline(day.done_when)}</p>${nextBar(cleared(day) ? "" : "Missions can wait: come back any time.")}`);
  $(".tasks").onchange = event => {
    const before = cleared(day);
    list[event.target.value] = event.target.checked;
    active();
    refresh();
    missions();
    if (!before && cleared(day)) celebrate(day);
  };
}

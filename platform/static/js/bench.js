// The code side of the page: the editor, running and checking files, and their output.
import { $, P, S, active, api, esc, json, plural, save, toast } from "./core.js";
import { passes } from "./levels.js";
import { inline } from "./markdown.js";
import CodeMirror from "../vendor/codemirror.js";

/* ---------- Running code ---------- */
/** Run a file and show its output in `out` as it is printed. Meanwhile `button` stops it. Resolves to {printed, code, ...}. */
export async function run(file, out, button) {
  const id = crypto.randomUUID(), label = button.textContent;
  let printed = "", end = {}, rest = "";
  out.innerHTML = `<pre></pre><p class="ending">Running…</p>`;
  button.textContent = "Stop";
  const stop = event => { event.stopImmediatePropagation(); api(`/api/stop/${id}`, {}); };
  button.addEventListener("click", stop, true);
  try {
    const reader = (await api("/api/run", { ...file, id })).body.pipeThrough(new TextDecoderStream()).getReader();
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      const lines = (rest + part.value).split("\n");
      rest = lines.pop();
      const atEnd = out.scrollTop + out.clientHeight > out.scrollHeight - 30;
      for (const { out: text, err, ...more } of lines.map(line => JSON.parse(line))) {
        if (text) { $("pre", out).append(text); printed += text; }
        else if (err) $("pre", out).append(Object.assign(document.createElement("span"), { className: "error", textContent: err }));
        else end = more;
      }
      if (atEnd) out.scrollTop = out.scrollHeight;
    }
    $(".ending", out).innerHTML = (end.stopped ? `<b class="bad">${esc(end.stopped)}</b>` : end.code ? `<b class="bad">Ended with an error</b>` : `<b class="good">Finished</b>`)
      + ` ${end.seconds} s${!printed && !end.code && !end.images.length ? " · nothing was printed" : ""}`;
    out.insertAdjacentHTML("beforeend", end.images.map(png => `<img alt="Figure" src="data:image/png;base64,${png}">`).join(""));
    active();
  } catch (error) {
    $(".ending", out).innerHTML = `<b class="bad">${esc(error.message)}</b>`;
  }
  button.removeEventListener("click", stop, true);
  button.textContent = label;
  return { printed, ...end };
}

/* ---------- The files: each one keeps its own text, undo history and pending save ---------- */
const files = {};        // "day01/defaults.py" -> {day, name, lab, doc, timer}
let current = null;      // the one in the editor
let editor;

const SCRATCH = { name: "scratch.py", title: "Scratchpad", starter: "# Try any idea here while you read.\n" };
const mode = name => name.endsWith(".py") ? "python" : /\.ya?ml$/.test(name) ? "yaml" : name.endsWith(".json") ? "application/json"
  : name.endsWith(".md") ? "markdown" : name.endsWith(".html") ? "htmlmixed" : name === "Dockerfile" ? "dockerfile" : "text/plain";
const read = async (day, name) => (await json(`/api/file?day=${day}&name=${encodeURIComponent(name)}`)).content;

/** Load a file, or its starter when it doesn't exist yet. */
export async function load(day, lab) {
  const key = `${day.folder}/${lab.name}`, content = await read(day.folder, lab.name);
  const file = files[key] ??= { key, day: day.folder, name: lab.name, lab, doc: new CodeMirror.Doc("", mode(lab.name)) };
  const text = content.trim() ? content : lab.starter;
  if (!file.timer && file.doc.getValue() !== text) file.doc.setValue(text);      // it may have changed in another editor
  if (!content.trim() && lab !== SCRATCH) write(file);      // later labs import it
  return file;
}
async function write(file) {
  clearTimeout(file.timer);
  file.timer = null;
  try { await api("/api/file", { day: file.day, name: file.name, content: file.doc.getValue() }); status(""); }
  catch (error) { status(`Not saved: ${error.message}`); }
}
const status = text => { $("#saveState").textContent = text; };

/* ---------- The panel ---------- */
const practising = () => S.step === "practice";
const wanted = () => practising() ? S.day.files[S.file] : SCRATCH;

/** Show the file that goes with the current step. */
export async function showFile() {
  const day = S.day, lab = wanted(), graded = lab !== SCRATCH, python = lab.name.endsWith(".py");
  const predicts = graded && python && !lab.study;
  $("#fileName").innerHTML = graded ? `${esc(lab.title)} <small>${esc(day.folder)}/${esc(lab.name)}</small>` : `Scratchpad <small>not graded</small>`;
  $("#check").hidden = !lab.has_check;
  $("#run").hidden = !python;
  $("#prediction").hidden = !predicts;
  $("#prediction textarea").value = P.predictions[`${day.folder}/${lab.name}`] || "";
  const file = await load(day, lab);
  if (day !== S.day || lab !== wanted()) return;       // the learner has moved on while it was loading
  if (file !== current) {
    current = file;
    editor.swapDoc(file.doc);
    status("");
    $("#output").innerHTML = `<p class="hint">${!graded ? "Ctrl+Enter runs your code." : !python ? "Read the file, then press <b>Check</b>."
      : lab.study ? "Follow the parts on the left, then <b>Run</b> the whole file." : "Write what you expect it to print, <b>Run</b> it, then <b>Check</b> it."}</p>`;
  }
  editor.refresh();
}

/** Open or fold the panel. The choice is remembered separately for practice and for reading. */
function setBench(open, remember = true) {
  if (remember) { P.settings[practising() ? "benchCollapsed" : "scratchOpen"] = practising() ? !open : open; save(); }
  $("main").classList.toggle("with-bench", open);
  if (open) editor.refresh();
}
export const benchOpen = () => $("main").classList.contains("with-bench");
/** Open the panel or not, as the learner last left it for this kind of step. On a phone, the lesson comes first. */
export function placeBench() {
  $("main").dataset.step = S.step;
  setBench(innerWidth > 860 && (practising() ? !P.settings.benchCollapsed : S.step === "learn" && !!P.settings.scratchOpen), false);
}

/** Put a lesson example in the scratchpad and open it. */
export async function scratch(code) {
  const file = await load(S.day, SCRATCH);
  file.doc.setValue(code + "\n");
  write(file);
  setBench(true);
  showFile();
  editor.focus();
}
/** Show where a function is defined in the open file. */
export function reveal(name) {
  setBench(true);
  const line = editor.getValue().split("\n").findIndex(text => new RegExp(`^\\s*(async\\s+)?(def|class)\\s+${name.split(".").pop()}\\b`).test(text));
  editor.setCursor(line, 0);
  editor.scrollIntoView({ line, ch: 0 }, editor.getScrollInfo().clientHeight / 3);
  editor.focus();
}
export const context = () => ({ file: current?.key || "", code: benchOpen() ? editor.getValue() : "", output: benchOpen() ? $("#output").innerText.slice(-4000) : "" });

/* ---------- Run, check, reset ---------- */
export async function runFile() {
  const file = current, button = $("#run");
  if (button.hidden || button.textContent === "Stop") return;
  setBench(true);
  const prediction = $("#prediction").hidden ? "" : $("#prediction textarea").value.trim();
  clearTimeout(file.timer);
  file.timer = null;
  status("");
  const { printed } = await run({ day: file.day, name: file.name, content: file.doc.getValue() }, $("#output"), button);
  if (prediction && file === current) $("#output").insertAdjacentHTML("afterbegin", compare(prediction, printed || ""));
}

/** The prediction, line by line, ignoring spaces: "[1,2]" is as good as "[1, 2]". */
function compare(prediction, printed) {
  const lines = text => text.split("\n").filter(line => line.trim()), bare = line => line?.replace(/\s+/g, "");
  const expected = lines(prediction), actual = lines(printed), hits = expected.map((line, i) => bare(line) === bare(actual[i]));
  return `<div class="compare"><b>You predicted ${hits.filter(Boolean).length} of ${plural(actual.length, "line")}</b>${
    expected.map((line, i) => `<span class="${hits[i] ? "good" : "bad"}">${hits[i] ? "✓" : "✗"} ${esc(line)}</span>`).join("")}</div>`;
}

export async function checkFile() {
  const file = current, lab = file.lab, day = S.day, button = $("#check"), out = $("#output");
  if (button.hidden || button.disabled) return;
  setBench(true);
  button.disabled = true;
  out.innerHTML = `<p class="hint">Checking…</p>`;
  clearTimeout(file.timer);
  file.timer = null;
  status("");
  try {
    const { results, error } = await json("/api/check", { day: file.day, name: file.name, content: file.doc.getValue() });
    if (error) throw new Error(error);
    const passed = results.filter(result => result.ok).length, before = passes(day, lab);
    P.checks[file.key] = { passed, total: results.length, at: new Date().toISOString() };
    out.innerHTML = `<p class="ending"><b class="${passed === results.length ? "good" : "bad"}">${passed} of ${results.length} checks pass</b></p>
      <ul class="checks">${results.map(({ ok, label, hint, detail }) => `<li class="${ok ? "good" : "bad"}">${inline(label)}${
        ok ? "" : (hint ? `<small>${inline(hint)}</small>` : "") + (detail ? `<pre>${esc(detail)}</pre>` : "")}</li>`).join("")}</ul>`;
    active();
    if (passes(day, lab) !== before) document.dispatchEvent(new CustomEvent("checked"));
  } catch (error) {
    out.innerHTML = `<pre class="error">${esc(error.message)}</pre>`;
  }
  button.disabled = false;
}

export async function reset() {
  const file = current, mine = file.doc.getValue();
  const put = async text => {
    clearTimeout(file.timer);
    file.timer = null;
    file.doc.setValue(text);
    await api("/api/file?backup=true", { day: file.day, name: file.name, content: text });
  };
  await put(file.lab.starter);
  toast("Back to the original. Your version is kept in work/.backups.", ["Undo", () => put(mine)]);
}

export function startBench() {
  $("#bench").innerHTML = `
    <div class="bench-head"><span id="fileName"></span><span id="saveState"></span><button id="fold" title="Hide the editor">Hide</button></div>
    <div id="editor"></div>
    <label id="prediction">What will it print?<textarea placeholder="One line per printed line"></textarea></label>
    <div class="bench-bar"><button class="btn main" id="run" title="Ctrl+Enter">Run</button><button class="btn" id="check" title="Ctrl+Shift+Enter">Check</button>
      <button class="btn quiet" id="reset" title="Put the original file back; yours is kept as a backup">Reset</button></div>
    <div class="output" id="output"></div>`;
  editor = CodeMirror($("#editor"), { theme: "bench", lineNumbers: true, lineWrapping: true, indentUnit: 4, matchBrackets: true, extraKeys: {
    Tab: cm => cm.somethingSelected() ? cm.indentSelection("add") : cm.replaceSelection("    "),
    "Ctrl-Enter": runFile, "Cmd-Enter": runFile, "Shift-Ctrl-Enter": checkFile, "Shift-Cmd-Enter": checkFile,
    "Ctrl-S": () => write(current), "Cmd-S": () => write(current) } });
  editor.on("change", (_, change) => {
    if (change.origin === "setValue") return;
    const file = current;
    status("Saving…");
    clearTimeout(file.timer);
    file.timer = setTimeout(() => write(file), 700);
  });
  $("#run").onclick = runFile;
  $("#check").onclick = checkFile;
  $("#reset").onclick = reset;
  $("#fold").onclick = () => setBench(false);
  $("#unfold").onclick = () => setBench(true);
  const split = $("#split"), resize = width => { $("main").style.setProperty("--bench", `${width}%`); P.settings.benchWidth = width; };
  if (P.settings.benchWidth) resize(P.settings.benchWidth);
  split.onpointerdown = event => split.setPointerCapture(event.pointerId);
  split.onpointermove = event => split.hasPointerCapture(event.pointerId) && resize(Math.min(75, Math.max(25, Math.round(100 - event.clientX / innerWidth * 100))));
  split.onpointerup = () => { save(); editor.refresh(); };
  $("#prediction textarea").oninput = event => { P.predictions[current.key] = event.target.value; save(); };
  addEventListener("focus", () => S.day && showFile());          // the file may have been edited elsewhere
  document.addEventListener("visibilitychange", () => document.hidden && Object.values(files).filter(file => file.timer).forEach(write));
}

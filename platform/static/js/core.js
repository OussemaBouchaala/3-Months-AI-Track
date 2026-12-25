// What every other file uses: small helpers, the state of the page, progress, and windows.

export const $ = (selector, root = document) => root.querySelector(selector);
export const esc = text => String(text).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const shuffle = list => list.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(pair => pair[1]);

// Dates are local days written as "2026-10-05".
export const addDays = (day, n) => { const d = new Date(day + "T12:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv"); };
export const today = () => new Date().toLocaleDateString("sv");

// What is on screen: the weeks of the course, and the level, step and file being worked on.
export const S = { weeks: [], days: [], day: null, step: "learn", file: 0 };

export async function api(path, body) {
  let response;
  try {                                    // keepalive: a save must arrive even if the page is being closed
    response = await fetch(path, body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: document.hidden });
  } catch {
    throw new Error("Bench's server isn't answering. Is it still running in your terminal?");
  }
  if (!response.ok) {
    const { detail } = await response.json().catch(() => ({}));
    throw new Error(typeof detail === "string" ? detail : `Error ${response.status}`);
  }
  return response;
}
export const json = async (path, body) => (await api(path, body)).json();

/* ---------- Progress: change P, then call save(). Only the values that changed are sent. ---------- */
export const P = {};
const EMPTY = { tasks: {}, quiz: {}, retest: {}, predictions: {}, checks: {}, lessons: {}, notes: {}, steps: {}, activity: [],
  settings: {}, last: {}, review: {}, reviewLog: {}, reviewNew: {}, badges: {}, xpLog: {}, examplesRun: 0 };
let saved = {}, timer, sending = Promise.resolve();
const listeners = [];
export const onProgress = listener => listeners.push(listener);

export function loadProgress(data) {
  saved = structuredClone(data);
  Object.assign(P, structuredClone(EMPTY), data);
}
const isGroup = x => x && typeof x === "object" && !Array.isArray(x);
function changes(before, now, path = []) {
  return [...new Set([...Object.keys(before), ...Object.keys(now)])].flatMap(key =>
    JSON.stringify(before[key]) === JSON.stringify(now[key]) ? []
      : isGroup(before[key]) && isGroup(now[key]) ? changes(before[key], now[key], [...path, key])
      : [[[...path, key], now[key] ?? null]]);
}
export function save() {
  clearTimeout(timer);
  timer = setTimeout(send, 400);
  listeners.forEach(listener => listener());
}
function send() {
  clearTimeout(timer);
  sending = sending.then(async () => {
    const list = changes(saved, P), now = structuredClone(P);
    if (!list.length) return;
    try { await api("/api/progress", { changes: list }); saved = now; }
    catch (error) { toast(`Your progress isn't saved yet. ${error.message}`); timer = setTimeout(send, 5000); }
  });
}
document.addEventListener("visibilitychange", () => document.hidden && send());

/** Remember that something was done today, for the streak. */
export function active() {
  if (!P.activity.includes(today())) P.activity.push(today());
  save();
}
/** The saved position in a level: {last step, file, parts read}. */
export const place = day => P.steps[day.id] ??= {};

/* ---------- Windows and messages ---------- */
/** Open a window over the page. Escape, a click outside it or a [data-close] button closes it. */
export function openWindow(name, html, onClose) {
  closeWindows();
  const box = document.createElement("dialog");
  let outside = false;
  box.className = name;
  box.innerHTML = `<div class="window">${html}</div>`;
  box.onpointerdown = event => { outside = event.target === box; };
  box.addEventListener("click", event => {
    if (event.target.closest("[data-close]") || (outside && event.target === box)) box.close();
  });
  box.onclose = () => { box.remove(); onClose?.(); };
  document.body.append(box);
  box.showModal();
  return box;
}
export const closeWindows = () => document.querySelectorAll("dialog[open]").forEach(box => box.close());

/** A short message at the bottom of the page. `action` is [label, function] for an optional button. */
export function toast(message, action) {
  $("#toast")?.remove();
  const box = Object.assign(document.createElement("div"), { id: "toast", textContent: message, popover: "manual" });
  box.setAttribute("role", "status");
  if (action) {
    const button = Object.assign(document.createElement("button"), { textContent: action[0] });
    button.onclick = () => { box.remove(); action[1](); };
    box.append(button);
  }
  ($("dialog[open]") || document.body).append(box);        // inside an open window, or its button couldn't be clicked
  box.showPopover();
  setTimeout(() => box.remove(), action ? 7000 : 3000);
}

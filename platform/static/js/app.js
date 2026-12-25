// Starts the page, and draws the header and the bar with the level's steps.
import { benchOpen, checkFile, placeBench, runFile, showFile, startBench } from "./bench.js";
import { $, P, S, closeWindows, esc, json, loadProgress, place, save, toast } from "./core.js";
import { openTrophies, rank, startGame } from "./game.js";
import { showGuide } from "./guide.js";
import { cleared, find, firstOpenStep, locked, starsHTML, steps, streaks, tickMissions, week } from "./levels.js";
import { openMap, openSearch } from "./map.js";
import { inline } from "./markdown.js";
import { openNotes } from "./notes.js";
import { due, openReview } from "./review.js";
import { openSettings } from "./settings.js";

/** Redraw the header and the step bar. */
export function refresh() {
  const day = S.day, arena = week(day), { title, part, points } = rank(), streak = streaks().now, waiting = due().length;
  document.title = `${day.title} · Bench`;
  $("#arena").innerHTML = `<small>Arena ${arena.n}</small><b>${esc(arena.title)}</b>`;
  $("#levels").innerHTML = arena.days.map((one, i) => `<button data-day="${one.id}" class="${one === day ? "current" : ""} ${cleared(one) ? "cleared" : locked(one) ? "locked" : ""}"
    title="${esc(one.title)}" ${one === day ? `aria-current="true"` : ""}><i class="dot">${cleared(one) ? "✓" : i + 1}</i>${starsHTML(one)}</button>`).join("");
  $("#review").innerHTML = `Review${waiting ? ` <b class="count">${waiting}</b>` : ""}`;
  $("#rank").innerHTML = `<b>${esc(title)}</b><progress max="1" value="${part}"></progress><small>${points.toLocaleString("en")} XP${streak ? ` · 🔥 ${streak}` : ""}</small>`;
  $("#title").innerHTML = `<small>Level ${S.days.indexOf(day) + 1} of ${S.days.length}</small><h1>${inline(day.title)}</h1>`;
  $("#steps").innerHTML = steps(day).map(({ key, label, done, note }) =>
    `<a href="#${day.id}/${key}" class="${key === S.step ? "current" : ""} ${done ? "done" : ""}" ${key === S.step ? `aria-current="step"` : ""}>${done ? "✓ " : ""}${label}${note ? ` <small>${note}</small>` : ""}</a>`).join("");
}

/** Open a level, at a step or where it was left. `part` scrolls to a part of the lesson. */
export function goTo(day, step = "", part) {
  const known = steps(day).map(one => one.key), left = place(day).last;
  S.day = day;
  S.step = known.includes(step) ? step : cleared(day) ? "learn" : known.includes(left) ? left : firstOpenStep(day);
  S.file = Math.min(place(day).ex || 0, day.files.length - 1);
  place(day).last = S.step;
  P.last = { day: day.id };
  if (part !== undefined) place(day).learnUpto = Math.max(place(day).learnUpto || 1, part + 1);
  tickMissions(day);
  save();
  closeWindows();
  const address = `#${day.id}/${S.step}`;
  if (location.hash !== address) history.pushState(null, "", address);
  refresh();
  showGuide();
  placeBench();
  showFile();
  if (part) $("#parts").children[part]?.scrollIntoView();
}
/** Open a level if it is unlocked, or ask first. */
export function tryLevel(day, part) {
  const open = () => goTo(day, part === undefined ? "" : "learn", part);
  if (locked(day)) toast("This level opens after the one before it: read its lesson and take its quiz.", ["Open it anyway", open]);
  else open();
}
function openAddress() {
  const [id, step] = location.hash.slice(1).split("/");
  goTo(find(id) || find(P.last.day) || S.days.find(day => !cleared(day)) || S.days[0], step);
}

$("#arena").onclick = () => openMap();
$("#levels").onclick = event => { const id = event.target.closest("button")?.dataset.day; if (id) tryLevel(find(id)); };
$("#review").onclick = () => openReview();
$("#rank").onclick = openTrophies;
$("#settings").onclick = openSettings;
$("#openNotes").onclick = openNotes;
addEventListener("hashchange", openAddress);
addEventListener("keydown", event => {
  const ctrl = event.ctrlKey || event.metaKey, typing = event.target.closest("input, textarea, .CodeMirror, dialog");
  if ((ctrl && event.key === "k") || (event.key === "/" && !typing)) { event.preventDefault(); openSearch(); }
  if (ctrl && event.key === "Enter" && benchOpen() && !typing) event.shiftKey ? checkFile() : runFile();
});

const { weeks, progress } = await json("/api/course").catch(error => {
  document.body.innerHTML = `<p class="fatal">${esc(error.message)}</p>`;
  throw error;
});
S.weeks = weeks;
S.days = weeks.flatMap(one => one.days);
loadProgress(progress);
startGame();
startBench();
openAddress();

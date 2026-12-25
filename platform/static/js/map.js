// The map: every arena and level, what is open, and a search through the lessons.
import { tryLevel } from "./app.js";
import { $, P, S, addDays, esc, openWindow, today } from "./core.js";
import { champion } from "./game.js";
import { cleared, locked, next, pathHTML, starsHTML, week } from "./levels.js";
import { inline, sections } from "./markdown.js";
import { openReview } from "./review.js";

/** "44 of 84 levels cleared. At your pace, you finish around 8 March." */
function progressLine() {
  const done = S.days.filter(cleared).length, left = S.days.length - done, first = [...P.activity].sort()[0];
  const days = first ? Math.round((new Date(today()) - new Date(first)) / 864e5) + 1 : 0;
  const finish = done > 2 && left && new Date(addDays(today(), Math.ceil(left * days / done)) + "T12:00");
  return `${done} of ${S.days.length} levels cleared${finish ? `. At your pace, you finish around ${finish.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : ""}.`;
}

const level = day => `<button data-day="${day.id}" class="${day === S.day ? "current" : ""} ${cleared(day) ? "cleared" : locked(day) ? "locked" : ""}">
  <i class="dot">${cleared(day) ? "✓" : locked(day) ? "🔒" : S.days.indexOf(day) % 7 + 1}</i><span>${inline(day.title)}</span>${locked(day) ? "" : starsHTML(day)}</button>`;

const arena = week => `<section class="arena ${week.days.includes(S.day) ? "current" : ""}">
  <small>Arena ${week.n} · ${esc(week.phase)}</small><h3>${esc(week.title)}${champion(week) ? ` <span title="Champion of this arena">🏆</span>` : ""}</h3><p>${inline(week.goal)}</p>
  ${week.days.map(level).join("")}
  ${week.days.some(day => P.lessons[day.id]) ? `<button class="link quiet" data-recap="${week.n}">Review this arena's cards</button>` : ""}</section>`;

/** Lesson parts that contain every word of the search. */
function search(text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean), found = [];
  for (const day of S.days) sections(day.lesson).forEach(({ title, body }, part) => {
    const all = `${day.title} ${title} ${body}`.toLowerCase();
    if (!words.every(word => all.includes(word))) return;
    const at = Math.max(0, body.toLowerCase().indexOf(words[0]) - 60), inTitle = words.every(word => `${day.title} ${title}`.toLowerCase().includes(word));
    found.push({ day, part, title, inTitle, text: body.slice(at, at + 170).replace(/^:::\w*|[`*#|]|:::/gm, "").replace(at ? /^\S*\s/ : "", "") });
  });
  found.sort((a, b) => b.inTitle - a.inTitle);
  return found.length ? found.slice(0, 40).map(({ day, part, title, text }) => `<button data-day="${day.id}" data-part="${part}"><b>${inline(title || day.title)}</b><small>${inline(day.title)}</small><span>${esc(text)}</span></button>`).join("")
    : `<p class="hint">No lesson mentions that.</p>`;
}

/** Open the map. After a level is cleared, `won` = {day, news, points} shows what it earned, and the next level opening. */
export function openMap(won) {
  const after = won && next(won.day);
  const box = openWindow("map", `<header><h2>Map</h2><input type="search" placeholder="Search the lessons" aria-label="Search the lessons"><button class="btn quiet" data-close>Close</button></header>
    ${won ? `<div class="won"><h2>Level cleared: ${inline(won.day.title)}</h2>${starsHTML(won.day)}<p>${[`+${won.points} XP today`, ...won.news].map(esc).join(" · ")}</p>
      ${after ? `<div class="path">${pathHTML(week(after), won.day, after)}</div><button class="btn main" data-day="${after.id}">Play the next level: ${inline(after.title)}</button>`
        : `<p>That was the last level. You finished the course!</p>`}</div>`
      : `<p class="hint">${progressLine()}</p>`}
    <div class="arenas">${S.weeks.map(arena).join("")}</div><div class="found" hidden></div>`);
  const input = $("input", box), arenas = $(".arenas", box), found = $(".found", box);
  input.oninput = () => {
    arenas.hidden = !!input.value.trim();
    found.hidden = !arenas.hidden;
    if (!found.hidden) found.innerHTML = search(input.value);
  };
  box.addEventListener("click", ({ target }) => {
    const { day, part, recap } = target.closest("button")?.dataset || {};
    if (recap) openReview(S.weeks[recap - 1].days, `Review: ${S.weeks[recap - 1].title}`);
    if (day) tryLevel(S.days.find(one => one.id === day), part && +part);
  });
  if (won) $(".won .btn", box)?.focus(); else $(".arena.current", box).scrollIntoView({ block: "nearest" });
  return box;
}
export const openSearch = () => $("input", openMap()).focus();

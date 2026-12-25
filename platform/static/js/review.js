// Spaced repetition: every flashcard and quiz question of the lessons read so far. A remembered card comes
// back later and later (it climbs the boxes), a forgotten one comes back tomorrow.
import { $, P, S, active, addDays, esc, openWindow, plural, shuffle, today } from "./core.js";
import { refresh } from "./app.js";
import { confetti } from "./game.js";
import { cardsOf, choice, inline } from "./markdown.js";

export const INTERVALS = [1, 1, 3, 7, 14, 30];      // days until a card comes back, for each box
export const NEW_PER_DAY = 12;
const SESSION = 20;

/** All cards of the levels read, or of the given days. A card's id is its place in the lesson, so never reorder them. */
export function deck(days = S.days) {
  return days.filter(day => P.lessons[day.id]).flatMap(day => [
    ...[...day.lesson.matchAll(/^:::cards[^\n]*\n([\s\S]*?)^:::[ \t]*$/gm)].flatMap(block => cardsOf(block[1]))
      .map(([front, back], i) => ({ id: `${day.id}:c${i}`, day, front, back })),
    ...day.quiz.map((quiz, i) => ({ id: `${day.id}:q${i}`, day, quiz })),
  ]);
}
/** The cards to review now: the ones that are due, then a few new ones. */
export function due(days) {
  const cards = deck(days), known = cards.filter(card => P.review[card.id]), when = card => P.review[card.id].due;
  const fresh = days ? SESSION : Math.max(0, NEW_PER_DAY - (P.reviewNew[today()] || 0));
  return [...known.filter(card => when(card) <= today()).sort((a, b) => when(a).localeCompare(when(b))),
    ...cards.filter(card => !P.review[card.id]).slice(0, fresh)].slice(0, SESSION);
}
function grade(card, remembered) {
  const before = P.review[card.id], now = today(), box = remembered ? Math.min(INTERVALS.length - 1, (before?.box || 0) + 1) : 0;
  if (!before) P.reviewNew[now] = (P.reviewNew[now] || 0) + 1;
  P.review[card.id] = { box, due: addDays(now, INTERVALS[box]), seen: (before?.seen || 0) + 1, last: now };
  P.reviewLog[now] = (P.reviewLog[now] || 0) + 1;
  active();
}

/** Review today's cards, or the cards of some days ("Recap" on the map). */
export function openReview(days, title = "Review") {
  const cards = shuffle(due(days)), retried = new Set();
  let i = 0, remembered = 0;
  const box = openWindow("review", `<header><h2>${esc(title)}</h2><span id="count"></span><button class="btn quiet" data-close>Close</button></header>
    <progress max="1" value="0"></progress><div id="card"></div>`, refresh);
  const card = $("#card", box);

  const answered = right => {
    const current = cards[i++];
    grade(current, right);
    if (right) remembered++;
    else if (!retried.has(current.id)) { retried.add(current.id); cards.push(current); }     // once more at the end
    show();
  };
  function show() {
    $("progress", box).value = cards.length ? i / cards.length : 1;
    $("#count", box).textContent = cards[i] ? `${i + 1} of ${cards.length}` : "";
    if (!cards[i]) {
      if (i) confetti();
      card.innerHTML = `<div class="center"><h2>${i ? `${remembered} of ${i} remembered` : "Nothing to review now"}</h2>
        <p class="hint">${i ? "Forgotten cards come back tomorrow, the others in a few days." : deck().length ? `All ${plural(deck().length, "card")} are planned for later days.`
          : "Cards join your deck when you finish a lesson."}</p><button class="btn main" data-close>Done</button></div>`;
      return $("button", card).focus();
    }
    const { day, front, back, quiz } = cards[i], tag = `<small>${esc(day.title)}${P.review[cards[i].id] ? "" : " · new"}</small>`;
    card.innerHTML = quiz ? `${tag}${choice(quiz)}<div class="next"><button class="btn main" data-go hidden>Next</button></div>`
      : `${tag}<p class="ask" dir="auto">${inline(front)}</p><p class="answer" dir="auto" hidden>${inline(back)}</p>
        <div class="next"><button class="btn" data-forgot hidden>Forgot</button><button class="btn main" data-remembered hidden>Remembered</button><button class="btn main" data-show>Show the answer</button></div>`;
    $("[data-show]", card)?.focus();
  }
  card.addEventListener("choice", event => {
    const button = $("[data-go]", card);
    button.hidden = false;
    button.onclick = () => answered(event.detail);
    button.focus();
  });
  card.addEventListener("click", event => {
    const data = event.target.dataset;
    if ("show" in data) {
      card.querySelectorAll("[hidden]").forEach(part => { part.hidden = false; });
      event.target.remove();
      $("[data-remembered]", card).focus();
    }
    if ("forgot" in data) answered(false);
    if ("remembered" in data) answered(true);
  });
  box.addEventListener("keydown", event => {        // 1-4 choose, 1 forgot, 2 remembered; Enter and Space press the main button
    const choices = [...card.querySelectorAll("[data-choice]:enabled")], buttons = choices.length ? choices : ["forgot", "remembered"].map(name => $(`[data-${name}]:not([hidden])`, card));
    buttons[+event.key - 1]?.click();
  });
  show();
}

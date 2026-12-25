// The rules of the course: what a level is made of, when it is done or open, stars and XP.
import { P, S, addDays, esc, save, today } from "./core.js";

export const week = day => S.weeks.find(w => w.days.includes(day));
export const find = id => S.days.find(day => day.id === id);
export const next = day => S.days[S.days.indexOf(day) + 1];
const count = object => Object.values(object).filter(Boolean).length;

/* ---------- Steps ---------- */
const checkedFiles = day => day.files.filter(file => file.has_check);
export function passes(day, file) {
  const check = P.checks[`${day.folder}/${file.name}`];
  return !!check && check.passed === check.total;
}
const filesDone = day => checkedFiles(day).filter(file => passes(day, file)).length;
const tasksDone = day => day.tasks.filter((_, i) => P.tasks[day.id]?.[i]).length;
export const cleared = day => tasksDone(day) === day.tasks.length;
export const bossBeaten = day => (P.retest[day.id]?.best || 0) >= 8;

/** The steps of a level in playing order: {key, label, done, note}. */
export function steps(day) {
  const quiz = P.quiz[day.id], boss = P.retest[day.id];
  return [
    { key: "learn", label: "Learn", done: !!P.lessons[day.id] },
    { key: "practice", label: "Practice", done: filesDone(day) === checkedFiles(day).length, note: `${filesDone(day)}/${checkedFiles(day).length}` },
    { key: "quiz", label: "Quiz", done: !!quiz, note: quiz && `${quiz.best}/${quiz.total}` },
    day.retest && { key: "boss", label: "Boss", done: bossBeaten(day), note: boss && `${boss.best}/${boss.total}` },
    { key: "missions", label: "Missions", done: cleared(day), note: `${tasksDone(day)}/${day.tasks.length}` },
  ].filter(Boolean);
}
export const firstOpenStep = day => (steps(day).find(step => !step.done) || steps(day).at(-1)).key;

/** Three stars: the lesson read, every lab passing, a perfect quiz. */
export function stars(day) {
  const quiz = P.quiz[day.id];
  return [!!P.lessons[day.id], filesDone(day) === checkedFiles(day).length, !!quiz && quiz.best === quiz.total];
}
export const starsHTML = day => `<span class="stars">${stars(day).map(on => `<i class="${on ? "on" : ""}">★</i>`).join("")}</span>`;

/* ---------- Unlocking: a level opens once the one before it is played ---------- */
export const played = day => cleared(day) || !!(P.lessons[day.id] && P.quiz[day.id]);
const started = day => !!(P.lessons[day.id] || P.quiz[day.id] || tasksDone(day) || P.steps[day.id]);
export function locked(day) {
  const before = S.days[S.days.indexOf(day) - 1];
  return !!before && !played(before) && !started(day);
}

/** The levels of a week as a path of round buttons. */
export const pathHTML = ({ days }, current, opening) => days.map((day, i) => `<button data-day="${day.id}" title="${esc(day.title)}"
  class="${cleared(day) ? "cleared" : locked(day) ? "locked" : ""} ${day === current ? "current" : ""} ${day === opening ? "opening" : ""}">
  <i class="dot">${cleared(day) ? "✓" : i + 1}</i>${starsHTML(day)}</button>`).join("");

/* ---------- Missions that tick themselves ---------- */
/** Why a mission is ticked by Bench, or "" when the learner ticks it. */
export function tickedBy(day, i) {
  if (day.files.some(file => file.tasks.includes(i))) return "by your lab";
  if (day.notes_task === i) return "by your notes";
  if (day.retest_task === i) return "by the boss";
  return "";
}
export function tickMissions(day) {
  const list = P.tasks[day.id] ??= [];
  const done = i => day.files.some(file => file.tasks.includes(i))
    ? day.files.filter(file => file.tasks.includes(i)).every(file => passes(day, file))
    : day.notes_task === i ? (P.notes[day.id] || 0) >= 40 : day.retest_task === i && bossBeaten(day);
  const fresh = day.tasks.map((_, i) => i).filter(i => !list[i] && done(i));
  fresh.forEach(i => { list[i] = true; });
  if (fresh.length) save();
}

/* ---------- XP and streaks ---------- */
export const reviewsDone = () => Object.values(P.reviewLog).reduce((sum, n) => sum + n, 0);
export const labsPassed = () => Object.values(P.checks).filter(check => check.passed === check.total).length;
export function xp() {
  const tasks = Object.values(P.tasks).reduce((sum, list) => sum + list.filter(Boolean).length, 0);
  const quizzes = Object.values(P.quiz).reduce((sum, quiz) => sum + quiz.best, 0);
  const bosses = Object.values(P.retest).filter(boss => boss.best >= 8).length;
  return 10 * tasks + 5 * quizzes + 50 * bosses + 20 * labsPassed() + 10 * count(P.lessons)
    + 2 * reviewsDone() + 25 * count(P.badges) + Math.min(P.examplesRun, 300);
}
export function streaks() {
  const days = new Set(P.activity);
  let best = 0, run = 0, last = "";
  for (const day of [...days].sort()) {
    run = last && addDays(last, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    last = day;
  }
  return { now: last >= addDays(today(), -1) ? run : 0, best };
}

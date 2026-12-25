// Ranks, badges and celebrations.
import { $, P, S, addDays, esc, onProgress, openWindow, save, toast, today } from "./core.js";
import { refresh } from "./app.js";
import { bossBeaten, cleared, labsPassed, next, played, reviewsDone, stars, streaks, xp } from "./levels.js";
import { openMap } from "./map.js";
import { INTERVALS, NEW_PER_DAY, deck, due, openReview } from "./review.js";

const RANKS = ["Notebook Novice", "Tensor Tinkerer", "Prompt Apprentice", "Chunk Wrangler", "Retrieval Ranger", "Embedding Explorer",
  "Agent Handler", "Eval Engineer", "Pipeline Pilot", "RAG Architect", "Production Builder", "AI Engineer"];
const DAILY_GOAL = 60;
const xpFor = rank => 80 * rank * rank;

export function rank() {
  const points = xp(), n = Math.min(RANKS.length - 1, Math.floor(Math.sqrt(points / 80))), top = n === RANKS.length - 1;
  return { n, title: RANKS[n], points, left: top ? 0 : xpFor(n + 1) - points, part: top ? 1 : (points - xpFor(n)) / (xpFor(n + 1) - xpFor(n)) };
}

/* ---------- Badges ---------- */
const many = (object, test = Boolean) => Object.values(object).filter(test).length;
const mastered = () => many(P.review, card => card.box >= 4);
export const champion = week => week.days.every(cleared) || week.days.some(bossBeaten);
const champions = numbers => S.weeks.filter(week => numbers.includes(week.n)).every(champion);
const BADGES = [
  ["first-light", "💡", "First Light", "Read your first lesson", () => many(P.lessons) >= 1],
  ["bookworm", "📚", "Bookworm", "Read 25 lessons", () => many(P.lessons) >= 25],
  ["green-check", "✅", "Green Check", "Pass your first lab", () => labsPassed() >= 1],
  ["bug-squasher", "🪲", "Bug Squasher", "Pass 20 labs", () => labsPassed() >= 20],
  ["flawless", "🎯", "Flawless", "Get a perfect quiz", () => many(P.quiz, quiz => quiz.best === quiz.total) >= 1],
  ["three-star", "⭐", "Three-Star General", "Earn 3 stars on 10 levels", () => S.days.filter(day => stars(day).every(Boolean)).length >= 10],
  ["boss-slayer", "🐉", "Boss Slayer", "Beat a Sunday boss", () => S.days.some(bossBeaten)],
  ["on-fire", "🔥", "On Fire", "A 3-day streak", () => streaks().best >= 3],
  ["unstoppable", "⚡", "Unstoppable", "A 7-day streak", () => streaks().best >= 7],
  ["marathon", "🏃", "Marathon", "A 21-day streak", () => streaks().best >= 21],
  ["scribe", "✍️", "Scribe", "Write notes for 5 levels", () => many(P.notes, length => length >= 40) >= 5],
  ["first-recall", "🧠", "First Recall", "Review 5 cards", () => reviewsDone() >= 5],
  ["long-memory", "🗄️", "Long-Term Memory", "Review 100 cards", () => reviewsDone() >= 100],
  ["iron-memory", "🛡️", "Iron Memory", "Master 25 cards", () => mastered() >= 25],
  ["explorer", "🔭", "Code Explorer", "Run 25 examples", () => P.examplesRun >= 25],
  ["goal-getter", "🎖️", "Goal Getter", `Earn ${DAILY_GOAL} XP in a day`, () => many(P.xpLog, points => points >= DAILY_GOAL) >= 1],
  ...Array.from({ length: 12 }, (_, i) => [`arena-${i + 1}`, "🏆", `Arena ${i + 1} Champion`, `Clear arena ${i + 1} or beat its boss`, () => champions([i + 1])]),
  ["phase-1", "🥉", "Phase 1 Complete", "Champion of arenas 1 to 6", () => champions([1, 2, 3, 4, 5, 6])],
  ["phase-2", "🥇", "AI Engineer", "Champion of all 12 arenas", () => S.weeks.every(champion)],
].map(([id, icon, name, goal, test]) => ({ id, icon, name, goal, test }));

function countToday() {
  if (P.xpDay?.date !== today()) P.xpDay = { date: today(), start: xp() };
  return P.xpLog[today()] = Math.max(0, xp() - P.xpDay.start);
}

/** Give what has just been earned. Returns a line for each badge, rank and unlocked level. */
function award() {
  const news = [], fresh = BADGES.filter(badge => !P.badges[badge.id] && badge.test());
  for (const badge of fresh) { P.badges[badge.id] = today(); news.push(`${badge.icon} New badge: ${badge.name}`); }
  if (rank().n > P.rank) news.push(`⬆️ New rank: ${rank().title}`);
  P.rank = Math.max(P.rank, rank().n);
  const opened = S.days.filter(day => played(day) && !P.playedSeen.includes(day.id));
  P.playedSeen.push(...opened.map(day => day.id));
  const ahead = opened.map(next).filter(day => day && !played(day)).at(-1);
  if (ahead) news.push(`🔓 Level unlocked: ${ahead.title}`);
  countToday();
  return news;
}

/** What was earned before this version, or before the page opened, isn't announced again. */
export function startGame() {
  P.playedSeen ??= [];
  award();
  P.rank = rank().n;
  let timer;
  onProgress(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const news = award();
      if (!news.length) return;
      save();
      refresh();
      if (news.some(line => !line.startsWith("🔓"))) confetti(70);
      news.forEach((line, i) => setTimeout(toast, i * 2600, line));
    }, 600);
  });
}

/** A level is cleared: the map opens on it, with what it earned, and the next level unlocks. */
export function celebrate(day) {
  const news = award().filter(line => !line.startsWith("🔓"));
  save();
  refresh();
  openMap({ day, news, points: P.xpLog[today()] });
  confetti(160);
}

/* ---------- Trophy room ---------- */
export function openTrophies() {
  const { n, title, points, left, part } = rank(), { now, best } = streaks(), boxes = INTERVALS.map((_, i) => many(P.review, card => card.box === i));
  const monday = addDays(today(), -77 - (new Date().getDay() + 6) % 7);
  const shade = day => { const points = P.xpLog[day] || (P.activity.includes(day) ? 10 : 0); return [0, 1, 20, 45, 80].findLastIndex(level => points >= level); };
  const box = openWindow("trophies", `<header><h2>Trophies</h2><button class="btn quiet" data-close>Close</button></header>
    <section class="rank"><div><h3>${esc(title)}</h3><progress max="1" value="${part}"></progress>
      <p class="hint">Rank ${n + 1} of ${RANKS.length} · ${points.toLocaleString("en")} XP${left ? ` · ${left.toLocaleString("en")} to ${esc(RANKS[n + 1])}` : ""}</p></div>
      <dl><div><dt>${countToday()}<small>/${DAILY_GOAL}</small></dt><dd>XP today</dd></div><div><dt>${now}</dt><dd>day streak</dd></div><div><dt>${best}</dt><dd>best streak</dd></div></dl></section>
    <section><h3>Last 12 weeks</h3><div class="heat">${Array.from({ length: 84 }, (_, i) => addDays(monday, i)).map(day =>
      `<i class="l${shade(day)}" title="${day}: ${P.xpLog[day] || 0} XP" ${day > today() ? "hidden" : ""}></i>`).join("")}</div></section>
    <section><h3>Memory</h3><p class="hint">Each time you remember a card it moves one box to the right and comes back later.</p>
      <div class="boxes"><div><b>${deck().length - Object.keys(P.review).length}</b>new<small>${NEW_PER_DAY} a day</small></div>${boxes.map((count, i) =>
        `<div><b>${count}</b>${i ? `box ${i}` : "forgotten"}<small>${INTERVALS[i] === 1 ? "every day" : `every ${INTERVALS[i]} days`}</small></div>`).join("")}</div>
      ${due().length ? `<button class="btn main" data-review>Review ${due().length} cards</button>` : ""}</section>
    <section><h3>Badges <small>${many(P.badges)} of ${BADGES.length}</small></h3><div class="badges">${BADGES.map(({ id, icon, name, goal }) =>
      `<div class="${P.badges[id] ? "on" : ""}"><span>${icon}</span><b>${esc(name)}</b><small>${esc(goal)}</small></div>`).join("")}</div></section>`);
  $("[data-review]", box)?.addEventListener("click", () => openReview());
}

/* ---------- Confetti ---------- */
export function confetti(pieces = 120) {
  if (P.settings.calm || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = Object.assign(document.createElement("canvas"), { className: "confetti", width: innerWidth, height: innerHeight, popover: "manual" });
  document.body.append(canvas);
  canvas.showPopover();
  const draw = canvas.getContext("2d"), colors = ["#2650E0", "#E8A317", "#1E8556", "#FFE066", "#7A5AF8"];
  const bits = Array.from({ length: pieces }, (_, i) => ({ x: innerWidth / 2 + (Math.random() - 0.5) * 200, y: innerHeight / 3,
    dx: (Math.random() - 0.5) * 16, dy: Math.random() * -14 - 4, size: 5 + Math.random() * 5, angle: Math.random() * 6, color: colors[i % 5] }));
  let frame = 0;
  (function tick() {
    draw.clearRect(0, 0, canvas.width, canvas.height);
    for (const bit of bits) {
      bit.dy += 0.35; bit.x += bit.dx; bit.y += bit.dy; bit.angle += 0.1;
      draw.setTransform(Math.cos(bit.angle), Math.sin(bit.angle), -Math.sin(bit.angle), Math.cos(bit.angle), bit.x, bit.y);
      draw.fillStyle = bit.color;
      draw.fillRect(-bit.size / 2, -bit.size / 3, bit.size, bit.size * 0.6);
    }
    draw.resetTransform();
    if (frame++ < 120) requestAnimationFrame(tick); else canvas.remove();
  })();
}

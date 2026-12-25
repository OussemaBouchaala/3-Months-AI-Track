// The learner's notes for a level, saved to work/dayNN/notes.md.
import { $, P, S, active, api, json } from "./core.js";

const url = day => `/api/file?day=${day.folder}&name=notes.md`;
async function write(day, text) {
  await api("/api/file", { day: day.folder, name: "notes.md", content: text });
  P.notes[day.id] = text.trim().length;
  active();
}
export async function addToNotes(day, text) {
  const { content } = await json(url(day));
  await write(day, content.trim() ? `${content.trimEnd()}\n\n${text}\n` : `${text}\n`);
}

export async function openNotes() {
  const day = S.day, panel = $("#notes"), box = $("textarea", panel);
  $("h2", panel).textContent = day.title;
  $("small", panel).textContent = `Saved to ${day.folder}/notes.md`;
  box.value = (await json(url(day))).content;
  let timer;
  const flush = () => { if (timer) { clearTimeout(timer); timer = null; write(day, box.value); } };
  box.oninput = () => { clearTimeout(timer); timer = setTimeout(flush, 600); };
  panel.ontoggle = event => event.newState === "closed" && flush();
  panel.showPopover();
  box.focus();
}

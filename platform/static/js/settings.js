// Settings: the AI model for the tutor and the labs, the colours, and the animations.
import { $, P, api, esc, json, openWindow, save } from "./core.js";

export async function openSettings() {
  let ai = await json("/api/ai"), name = ai.provider || "gemini";
  const box = openWindow("settings", `<header><h2>Settings</h2><button class="btn quiet" data-close>Close</button></header>
    <section><h3>AI model</h3><p class="hint">Used by the tutor and by your labs. Your key stays on this computer.</p>
      <div class="options">${Object.entries(ai.providers).map(([id, { label, about }]) =>
        `<label><input type="radio" name="provider" value="${id}" ${id === name ? "checked" : ""}><span><b>${esc(label)}</b><small>${esc(about)}</small></span></label>`).join("")}</div>
      <form></form></section>
    <section><h3>Look</h3><div class="options">${[["", "Same as the computer"], ["light", "Light"], ["dark", "Dark"]].map(([theme, label]) =>
        `<label><input type="radio" name="theme" value="${theme}" ${theme === (localStorage.theme || "") ? "checked" : ""}><span>${label}</span></label>`).join("")}</div>
      <label class="switch"><input type="checkbox" name="calm" ${P.settings.calm ? "checked" : ""}> No confetti</label></section>`);
  const form = $("form", box), say = html => { $("#aiState", form).innerHTML = html; };

  function show() {
    const { key, key_url, model, default: usual } = ai.providers[name], local = name === "ollama";
    form.innerHTML = `${local ? `<p>1. <a href="${key_url}" target="_blank" rel="noopener">Install Ollama</a> and start it.<br>2. In a terminal: <code>ollama pull ${esc(usual)}</code></p>`
      : `<label>API key <a href="${key_url}" target="_blank" rel="noopener">Get a key</a>
          <span class="with-eye"><input name="key" type="password" autocomplete="off" placeholder="${key ? `Saved, ends with ${esc(key)}` : "Paste it here"}"><button type="button" id="eye" aria-label="Show the key">Show</button></span></label>`}
      <label>Model <button type="button" class="link" id="list">List the models</button><input name="model" value="${esc(model)}" placeholder="${esc(usual)}" autocomplete="off"></label>
      <div id="models"></div><button class="btn main">Save and test</button> <span id="aiState" role="status"></span>`;
  }
  async function store() {
    ai = await json("/api/ai", { provider: name, key: form.elements.key?.value || "", model: form.elements.model.value });
  }
  form.onsubmit = async event => {
    event.preventDefault();
    say("Testing…");
    try {
      await store();
      await api("/api/ai/test", {});
      show();
      say(`<b class="good">✓ It works. The tutor and your labs now use ${esc(ai.providers[name].model)}.</b>`);
    } catch (error) { say(`<b class="bad">${esc(error.message)}</b>`); }
  };
  form.onclick = async ({ target }) => {
    if (target.id === "eye") {
      const hidden = form.elements.key.type === "password";
      form.elements.key.type = hidden ? "text" : "password";
      target.textContent = hidden ? "Hide" : "Show";
    }
    if (target.dataset.model) { form.elements.model.value = target.dataset.model; $("#models", form).innerHTML = ""; }
    if (target.id === "list") {
      say("Loading…");
      try {
        await store();
        const { models } = await json("/api/ai/models");
        $("#models", form).innerHTML = models.map(model => `<button type="button" data-model="${esc(model)}">${esc(model)}</button>`).join("");
        say("");
      } catch (error) { say(`<b class="bad">${esc(error.message)}</b>`); }
    }
  };
  box.onchange = ({ target }) => {
    if (target.name === "provider") { name = target.value; show(); }
    if (target.name === "theme") document.documentElement.dataset.theme = localStorage.theme = target.value;
    if (target.name === "calm") { P.settings.calm = target.checked; save(); }
  };
  show();
}

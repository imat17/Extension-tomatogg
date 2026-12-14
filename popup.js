import { resetGarage, displayGarage, setGarageSearchStatus } from "./garage.js";

const el = id => document.getElementById(id);
const fallback = { id: "583035530", name: "Jeez_Us17", server: "eu" };

async function readProfile() {
  const cookie = name => chrome.cookies.get({ url: "https://tomato.gg/", name });
  const [idCookie, nameCookie] = await Promise.all([cookie("logged_in_id"), cookie("logged_in_username")]);
  const id = idCookie?.value;
  if (!/^\d+$/.test(id ?? "")) return fallback;
  const server = Number(id) < 1e9 ? "eu" : Number(id) < 2e9 ? "com" : "asia";
  return { id, server, name: decodeURIComponent(nameCookie?.value || id) };
}

function table(container, headers, rows, styles = []) {
  const grid = document.createElement("table");
  const heading = grid.createTHead().insertRow();
  for (const [index, label] of headers.entries()) {
    const cell = document.createElement("th");
    cell.style.color = styles[0]?.[index]?.color || "";
    cell.style.backgroundColor = styles[0]?.[index]?.background || "";
    cell.scope = "col";
    cell.textContent = label;
    heading.append(cell);
  }
  const body = grid.createTBody();
  for (const [rowIndex, values] of rows.entries()) {
    const row = body.insertRow();
    if (/^WN(8|X)$/.test(values[0])) row.className = "rating-row";
    for (const [index, value] of values.entries()) {
      const cell = row.insertCell();
      const style = styles[rowIndex + 1]?.[index];
      cell.style.backgroundColor = style?.background || "";
      const parts = value.split(/\n+/).map(part => part.trim()).filter(Boolean);
      for (const part of parts) {
        const line = document.createElement("span");
        line.textContent = part;
        line.style.color = (part === parts.at(-1) && style?.comparison) || style?.color || "";
        cell.append(line);
      }
    }
  }
  container.replaceChildren(grid);
}

function element(tag, className, value) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = value ?? "";
  return node;
}

function ratingBadge(rating) {
  const badge = element("span", "rating-badge", rating.value);
  badge.style.backgroundColor = rating.background || "";
  badge.style.color = rating.color || "";
  return badge;
}

function battleMetricIcon(file, label) {
  const icon = document.createElement("img");
  icon.className = "battle-metric-icon";
  icon.src = "https://tomato.gg/result_icons/" + file + ".webp";
  icon.alt = icon.title = label;
  return icon;
}

function battleCard(battle) {
  const card = element("article", "battle");
  if (battle.result === "Victoire") card.classList.add("win");
  if (battle.result === "Défaite") card.classList.add("loss");
  const vehicle = element("div", "vehicle-slot");
  if (battle.mapImage) {
    const scenery = element("img", "map-scenery");
    scenery.alt = "";
    scenery.src = battle.mapImage;
    scenery.addEventListener("error", () => scenery.remove(), { once: true });
    vehicle.append(scenery);
  }
  if (battle.thumbnail) {
    const image = document.createElement("img");
    image.alt = "";
    image.src = battle.thumbnail;
    image.addEventListener("error", () => image.remove(), { once: true });
    vehicle.append(image);
  }
  const identity = element("div", "identity");
  const name = element("h3", "", battle.tank);
  if (battle.tier && battle.tier !== "—") name.prepend(element("small", "", battle.tier));
  identity.append(name, element("div", "map", battle.map));
  if (battle.age) {
    const english = battle.age.match(/^(\d+) (second|minute|hour|day|week|month|year)s? ago$/i);
    const age = english ? new Intl.RelativeTimeFormat("fr").format(-Number(english[1]), english[2].toLowerCase()) : battle.age;
    identity.append(element("small", "battle-age", age.charAt(0).toUpperCase() + age.slice(1)));
  }
  identity.append(element("small", "result", battle.result));
  if (battle.mark) {
    const mark = element("span", "battle-mark");
    mark.title = "Marque d’excellence";
    const icon = document.createElement("img");
    icon.src = "https://tomato.gg/result_icons/mark.webp";
    icon.alt = mark.title;
    mark.append(icon, battle.mark);
    identity.append(mark);
  }
  card.append(vehicle, identity);
  const damage = element("span", "");
  const directDamage = element("span", "battle-damage-value");
  const damageIcon = battleMetricIcon("damage", "Dégâts");
  damageIcon.alt = "";
  directDamage.append(damageIcon, battle.damage);
  damage.append(directDamage);
  if (battle.assistance && battle.assistance !== "—") {
    const assistance = element("small", "battle-assistance");
    assistance.append(battleMetricIcon("assist", "Dégâts d’assistance"), battle.assistance);
    damage.append(assistance);
  }
  const fields = [["Dégâts", damage, "battle-damage"], ["Frags", battle.frags]];
  const amount = (battle.credits || "").replace(/\s/g, "").replace("−", "-");
  const credits = /^[+-]?\d+$/.test(amount) ? Number(amount) : null;
  const balance = element("span", "", "—");
  if (credits !== null) {
    balance.textContent = credits.toLocaleString("fr-FR", { signDisplay: "exceptZero" });
    if (credits > 0) balance.className = "credit-gain";
    if (credits < 0) balance.className = "credit-loss";
  }
  fields.push(["Crédits", balance, "battle-credits"]);
  if (battle.rating) fields.push([battle.rating.label, ratingBadge(battle.rating)]);
  const metrics = element("div", "battle-metrics");
  for (const [label, value, className = ""] of fields) {
    const metric = element("dl", className);
    const number = element("dd", "");
    number.append(value);
    metric.append(element("dt", "", label), number);
    metrics.append(metric);
  }
  card.append(metrics);
  return card;
}

function showBattles(entries) {
  const battles = entries.map(entry => {
    if (!Array.isArray(entry)) return entry;
    const [tank, map, result, damage, frags] = entry;
    return { tank, map, result, damage, frags };
  });
  el("battles").replaceChildren(...battles.map(battleCard));
}

function showSession(session) {
  const box = el("battleSummary");
  box.replaceChildren();
  if (!session) {
    box.append(element("p", "session-empty", "Récapitulatif de session indisponible sur ce profil."));
    return;
  }
  const card = element("article", "session");
  card.append(element("h3", "", "Dernière session · " + session.title.replace(/Battles?/i, "batailles")));
  const metrics = element("div", "session-metrics");
  for (const { label, value, background } of session.metrics) {
    const item = element("dl", "");
    const number = element("dd", "", value);
    number.style.backgroundColor = background;
    if (/^\d+(?:[.,]\d+)?%$/.test(value)) {
      const ring = element("span", "session-ring");
      ring.style.setProperty("--wins", value.replace(",", "."));
      number.prepend(ring);
    }
    item.append(element("dt", "", label.replace(/(\d+)W\s*-\s*(\d+)L/, "$1 V · $2 D")), number);
    metrics.append(item);
  }
  card.append(metrics);
  const totals = element("div", "session-totals");
  for (const badge of session.badges) {
    if (badge.label) totals.append(element("span", "", (badge.label === "Credits" ? "Crédits" : badge.label) + "  " + badge.value));
  }
  card.append(totals);
  const tanks = element("div", "session-tanks");
  for (const tank of session.tanks) {
    const item = element("div", "");
    if (tank.thumbnail) {
      const image = element("img", "session-tank-image");
      image.alt = "";
      image.src = tank.thumbnail;
      image.addEventListener("error", () => image.remove(), { once: true });
      item.append(image);
    }
    item.append(element("strong", "", tank.name), element("small", "", tank.record?.replace(/W/g, " V").replace(/L/g, " D")));
    if (tank.rating) {
      const score = element("small", "");
      score.append(ratingBadge(tank.rating), " " + tank.rating.label);
      item.append(score);
    }
    item.append(element("small", "", tank.figures.join(" · ").replace(/(\d)(WN[8X])/, "$1 $2")));
    tanks.append(item);
  }
  card.append(tanks);
  box.append(card);
}

const ownProfile = await readProfile().catch(() => fallback);
let profile = ownProfile;
el("name").textContent = profile.name;
function showProfile(info = []) {
  el("profile-info").replaceChildren();
  el("resources").replaceChildren();
  for (const badge of info) {
    const resource = badge.group === "resource";
    if (resource && (ownProfile === fallback || profile.id !== ownProfile.id)) continue;
    const item = element("span", "profile-badge");
    item.title = badge.label;
    item.setAttribute("aria-label", badge.label + " " + badge.value);
    item.style.color = badge.color;
    if (badge.src) {
      const icon = element("img", "");
      icon.alt = "";
      icon.src = badge.src;
      item.append(icon);
    } else if (badge.group !== "clan") {
      item.append(badge.label + " ");
    }
    item.append(badge.value);
    el(resource ? "resources" : "profile-info").append(item);
  }
}

let count = 0;
function display(data) {
  showProfile(data.profileInfo);
  const [headers, ...rows] = data.stats;
  el("stats").replaceChildren();
  el("battles").replaceChildren();
  if (headers && rows.length) {
    headers[0] ||= "Statistique";
    const compactHeaders = headers.map(label => label.replace(/^(\d+) Days?$/, "$1 j").replace("1000 Battles", "1 000 bat.").replace("Overall", "Global"));
    table(el("stats"), compactHeaders, rows, data.statStyles);
  }
  count = data.battles.length;
  el("more").hidden = !data.hasMore;
  showSession(data.session);
  showBattles(data.battles);
  el("statStatus").textContent = rows.length ? "" : "Statistiques indisponibles.";
  el("battleStatus").textContent = data.battles.length ? "" : data.battleStatus || "Journal indisponible sur cette page.";
  el("status").textContent = "Relevé le " + new Date(data.time).toLocaleString("fr-FR");
}

let view = "summary";
const viewButtons = [...document.querySelectorAll("[data-view]")];
const modeButtons = Array.from(document.querySelectorAll("[data-mode]"));
let mode = (await chrome.storage.local.get("ratingMode")).ratingMode === "WNX" ? "WNX" : "WN8";
function updateSwitch(busy) {
  for (const button of viewButtons) {
    button.disabled = false;
    button.setAttribute("aria-pressed", String(button.dataset.view === view));
  }
  for (const button of modeButtons) {
    button.disabled = busy;
    button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
  }
}

let requestNumber = 0;
let partialKey = null;
let renderedGarage = null;
const garageFreshness = 5 * 60 * 1000;

chrome.runtime.onMessage.addListener(message => {
  if (message.type !== "garageProgress" || message.key !== partialKey) return;
  displayGarage(message, mode);
  renderedGarage = { key: message.key, time: 0 };
  el("garage-progress").textContent = "Chargement du garage… " + message.tanks.length + " chars lus. Résultats provisoires.";
});

function showData(data, ratingMode, key) {
  if (view === "summary") return display(data);
  displayGarage(data, ratingMode);
  renderedGarage = { key, time: data.time };
  el("status").textContent = "Relevé le " + new Date(data.time).toLocaleString("fr-FR");
}

async function loadProfile({ force = false, target = 1, requestedMode = mode } = {}) {
  const request = ++requestNumber;
  const garage = view === "garage";
  const region = profile.server === "com" ? "NA" : profile.server.toUpperCase();
  const key = garage ? ["garage", region, profile.id, requestedMode].join(":") : profile.id + ":" + requestedMode;
  partialKey = null;
  const mounted = garage && renderedGarage?.key === key ? renderedGarage : null;
  if (mounted?.time && !force && Date.now() - mounted.time < garageFreshness) {
    setGarageSearchStatus("ready");
    el("status").textContent = "Relevé le " + new Date(mounted.time).toLocaleString("fr-FR");
    el("garage-progress").hidden = true;
    updateSwitch(false);
    el("refresh").disabled = el("more").disabled = false;
    updatePicker();
    return;
  }
  updateSwitch(true);
  el("refresh").disabled = el("more").disabled = true;
  updatePicker();
  el("garage-progress").hidden = true;
  el("garage-progress").textContent = "Chargement du garage…";
  let garageSearchStatus = "ready";
  try {
    const storage = garage ? chrome.storage.local : chrome.storage.session;
    const cached = (await storage.get(key))[key];
    if (request !== requestNumber) return;
    const needsRefresh = !cached || force || Date.now() - cached.time >= (garage ? garageFreshness : 60000);
    if (garage && needsRefresh) setGarageSearchStatus("loading");
    if (cached) {
      mode = requestedMode;
      if (!mounted || mounted.time !== cached.time) showData(cached, mode, key);
      else el("status").textContent = "Relevé le " + new Date(cached.time).toLocaleString("fr-FR");
      updateSwitch(true);
    }
    if (needsRefresh) {
      if (garage) {
        el("garage-progress").hidden = false;
        if (cached) el("garage-progress").textContent = "Actualisation du garage…";
        else if (mounted || !el("garage-table").hasChildNodes()) partialKey = key;
      } else el("status").textContent = "Chargement des statistiques " + requestedMode + "…";
      const result = await chrome.runtime.sendMessage({ type: garage ? "readGarage" : "readProfile", id: profile.id, name: profile.name, region, target, mode: requestedMode });
      if (request !== requestNumber) return;
      if (!result?.data) throw new Error(result?.error || "Lecture impossible.");
      showData(result.data, requestedMode, key);
    }
    mode = requestedMode;
    await chrome.storage.local.set({ ratingMode: mode });
  } catch (error) {
    if (request === requestNumber) {
      el("status").textContent = error.message;
      if (garage) garageSearchStatus = "incomplete";
    }
  } finally {
    if (request === requestNumber) {
      partialKey = null;
      if (garage) setGarageSearchStatus(garageSearchStatus);
      el("garage-progress").hidden = true;
      updateSwitch(false);
      el("refresh").disabled = el("more").disabled = false;
      updatePicker();
    }
  }
}
el("refresh").addEventListener("click", () => loadProfile({ force: true, target: count || 1 }));
el("more").addEventListener("click", () => loadProfile({ force: true, target: count + 1 }));
await chrome.storage.local.remove("apiKey");
for (const button of modeButtons) {
  button.addEventListener("click", () => {
    if (button.dataset.mode !== mode) loadProfile({ requestedMode: button.dataset.mode, target: count || 1, force: view === "summary" });
  });
}
const picker = el("profile-picker");
let profiles = [ownProfile];
let loadingFavorites = false;
function updatePicker() {
  picker.disabled = loadingFavorites || el("refresh").disabled;
}

function renderOptions() {
  picker.replaceChildren(...profiles.map(player => {
    const prefix = player.id === ownProfile.id ? (ownProfile === fallback ? "Profil par défaut" : "Mon profil") + " · " : "";
    const option = element("button", "", prefix + player.name);
    option.dataset.id = player.id;
    option.setAttribute("aria-current", String(player.id === profile.id));
    return option;
  }));
  updatePicker();
}

el("favorites").addEventListener("toggle", async () => {
  if (!el("favorites").open || loadingFavorites) return;
  loadingFavorites = true;
  updatePicker();
  el("favorite-status").textContent = "Lecture des favoris…";
  try {
    const result = await chrome.runtime.sendMessage({ type: "favorites" });
    if (!result?.players) throw new Error(result?.error || "Favoris indisponibles.");
    const friends = result.players.filter(player => player.id !== ownProfile.id);
    profiles = [ownProfile, ...friends];
    if (!profiles.some(player => player.id === profile.id)) profiles.push(profile);
    renderOptions();
    el("favorite-status").textContent = friends.length ? "" : "Aucun autre joueur favori. Ajoute un joueur avec l’étoile sur son profil Tomato.gg dans Brave.";
  } catch (error) {
    el("favorite-status").textContent = error.message;
  } finally {
    loadingFavorites = false;
    updatePicker();
  }
});

function closePicker() {
  el("favorites").open = false;
  el("favorites").querySelector("summary").focus();
}
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && el("favorites").open) {
    event.preventDefault();
    closePicker();
  }
});
document.addEventListener("pointerdown", event => {
  if (!el("favorites").contains(event.target)) el("favorites").open = false;
});
picker.addEventListener("click", async event => {
  const selected = profiles.find(player => player.id === event.target.dataset.id);
  if (!selected) return;
  closePicker();
  if (selected.id === profile.id) return;
  profile = selected;
  renderedGarage = null;
  resetGarage();
  renderOptions();
  el("name").textContent = profile.name;
  showProfile();
  for (const id of ["stats", "statStatus", "battleSummary", "battleStatus", "battles", "status"]) el(id).replaceChildren();
  el("more").hidden = true;
  count = 0;
  await loadProfile();
});

for (const button of viewButtons) {
  button.onclick = async () => {
    if (button.dataset.view === view) return;
    view = button.dataset.view;
    el("summary-panel").hidden = view !== "summary";
    el("garage-panel").hidden = view !== "garage";
    el("status").textContent = "";
    if (view === "garage" && renderedGarage && !renderedGarage.key.endsWith(":" + mode)) {
      renderedGarage = null;
      resetGarage();
    }
    await loadProfile();
  };
}
renderOptions();
await loadProfile();

const batchSize = 20;
const search = document.getElementById("garage-search");
const tierFilter = document.getElementById("garage-tier");
const typeFilter = document.getElementById("garage-type");
const clearFilters = document.getElementById("garage-clear-filters");
const classIcons = { Moyen: "MT", Lourd: "HT", Léger: "LT", Chasseur: "TD", Artillerie: "SPG" };
let tanks = [];
let limit = batchSize;
let mode = "WN8";
let sort = "battles";
let descending = true;
let searchStatus = "ready";
const number = new Intl.NumberFormat("fr-FR");
const types = { MT: "Moyen", HT: "Lourd", LT: "Léger", "AT-SPG": "Chasseur", TD: "Chasseur", SPG: "Artillerie" };
const masteryLabels = { 1: "3ᵉ classe", 2: "2ᵉ classe", 3: "1ʳᵉ classe", 4: "As du char" };

function normalizeName(name) {
  return name.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

function numeric(value) {
  return parseFloat(value.replace(/[\s%]/g, "").replace(",", "."));
}

function icon(src, alt, className) {
  const img = document.createElement("img");
  img.src = src;
  img.alt = alt;
  img.className = className;
  img.loading = "lazy";
  return img;
}

function render() {
  const table = document.createElement("table");
  table.className = "garage-grid";
  table.setAttribute("aria-label", "Statistiques de carrière par char");
  const header = table.createTHead().insertRow();
  for (const [label, key] of [["Char"], ["Batailles", "battles"], ["Victoires", "wins"], ["Dég./bat.", "damage"], [mode, "rating"], ["Maîtrise"], ["MoE"]]) {
    const th = document.createElement("th");
    th.scope = "col";
    if (key) {
      const button = document.createElement("button");
      button.textContent = label;
      if (key === sort) {
        th.setAttribute("aria-sort", descending ? "descending" : "ascending");
        button.textContent += descending ? " ↓" : " ↑";
      }
      button.onclick = () => {
        descending = key !== sort || !descending;
        sort = key;
        render();
        document.querySelector('.garage-grid [aria-sort] button').focus();
      };
      th.append(button);
    } else th.textContent = label;
    header.append(th);
  }
  const query = normalizeName(search.value);
  const filtered = Boolean(query || tierFilter.dataset.selected || typeFilter.dataset.selected);
  const nameMatches = query ? tanks.filter(tank => normalizeName(tank.name).includes(query)) : tanks;
  const sorted = nameMatches.filter(tank =>
    (!tierFilter.dataset.selected || tank.tier === tierFilter.dataset.selected) &&
    (!typeFilter.dataset.selected || (types[tank.type] || tank.type) === typeFilter.dataset.selected)
  ).sort((a, b) => {
    const x = numeric(a[sort]), y = numeric(b[sort]);
    if (Number.isNaN(x) || Number.isNaN(y)) return Number(Number.isNaN(x)) - Number(Number.isNaN(y));
    return descending ? y - x : x - y;
  });
  const body = table.createTBody();
  const visible = filtered ? sorted : sorted.slice(0, limit);
  for (const tank of visible) {
    const row = body.insertRow();
    const identity = row.insertCell();
    const name = document.createElement("strong");
    name.textContent = tank.name;
    const meta = document.createElement("small");
    meta.textContent = [tank.tier, types[tank.type] || tank.type].filter(Boolean).join(" · ");
    identity.append(icon(tank.image, "", "garage-thumb"), name, meta);
    for (const key of ["battles", "wins", "damage", "rating"]) {
      const value = numeric(tank[key]);
      const text = Number.isFinite(value) ? number.format(value) + (key === "wins" ? " %" : "") : tank[key];
      const cell = row.insertCell();
      if (key === "rating") {
        const badge = document.createElement("span");
        badge.className = "rating-badge";
        badge.style.backgroundColor = tank.color;
        badge.textContent = text;
        cell.append(badge);
      } else cell.textContent = text;
    }
    for (const key of ["mastery", "moe"]) {
      const cell = row.insertCell();
      const badge = tank[key];
      if (!badge) { cell.textContent = "—"; continue; }
      const label = key === "mastery" ? "Maîtrise · " + (masteryLabels[badge.alt] || badge.alt) :
        badge.alt.replace(/^World of Tanks (\d+) Marks? of Excellence/i, "$1 marque(s) d’excellence");
      const image = icon(badge.src, label, "garage-badge");
      image.title = label;
      cell.append(image);
    }
  }
  document.getElementById("garage-table").replaceChildren(table);
  const count = document.getElementById("garage-count");
  const hiddenByFilters = Boolean(query && !visible.length && nameMatches.length);
  clearFilters.hidden = !hiddenByFilters;
  if (filtered) {
    if (visible.length) {
      count.textContent = visible.length + (visible.length === 1 ? " char trouvé" : " chars trouvés");
    } else if (hiddenByFilters) {
      count.textContent = "Les filtres de rang ou de type masquent les chars qui correspondent à ce nom.";
    } else if (searchStatus === "loading") {
      count.textContent = "Recherche en cours dans le garage…";
    } else if (searchStatus === "incomplete") {
      count.textContent = "Aucun résultat dans les données disponibles. Actualisez le garage pour réessayer.";
    } else {
      count.textContent = "Aucun char ne correspond à ces critères.";
    }
  } else {
    count.textContent = tanks.length ? visible.length + " / " + tanks.length + " chars" : "Aucun char disponible.";
    if (searchStatus === "incomplete") count.append(" · Lecture incomplète");
  }
  document.getElementById("garage-more").hidden = visible.length >= sorted.length;
}

export function resetGarage() {
  limit = batchSize;
  tanks = [];
  searchStatus = "ready";
  search.value = "";
  search.disabled = true;
  for (const group of [tierFilter, typeFilter]) {
    group.dataset.selected = "";
    group.replaceChildren();
  }
  document.getElementById("garage-table").replaceChildren();
  document.getElementById("garage-count").textContent = "";
  clearFilters.hidden = true;
  document.getElementById("garage-more").hidden = true;
}

export function setGarageSearchStatus(status) {
  if (searchStatus === status) return;
  searchStatus = status;
  if (document.getElementById("garage-table").hasChildNodes()) render();
}

function updateButtons(group, values) {
  if (!values.includes(group.dataset.selected)) group.dataset.selected = "";
  group.replaceChildren(...values.map(value => {
    const button = document.createElement("button");
    button.type = "button";
    const label = group === tierFilter ? "Rang " + value : value;
    button.title = label;
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-pressed", String(group.dataset.selected === value));
    const code = group === typeFilter && classIcons[value];
    if (code) button.append(icon("icons/classes/" + code + ".svg", "", "class-icon"));
    else button.textContent = value;
    button.onclick = () => {
      group.dataset.selected = group.dataset.selected === value ? "" : value;
      for (const sibling of group.children) {
        sibling.setAttribute("aria-pressed", String(sibling === button && group.dataset.selected === value));
      }
      render();
    };
    return button;
  }));
}

export function displayGarage(data, ratingMode) {
  tanks = data.tanks;
  search.disabled = !tanks.length;
  const ranks = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  const tiers = [...new Set(tanks.map(tank => tank.tier).filter(Boolean))];
  updateButtons(tierFilter, tiers.sort((a, b) => ranks.indexOf(a) - ranks.indexOf(b)));
  const classes = new Set(tanks.map(tank => types[tank.type] || tank.type).filter(Boolean));
  updateButtons(typeFilter, [...classes].sort((a, b) => a.localeCompare(b, "fr")));
  mode = ratingMode;
  render();
}

search.addEventListener("input", render);

clearFilters.onclick = () => {
  for (const group of [tierFilter, typeFilter]) {
    group.dataset.selected = "";
    for (const button of group.children) button.setAttribute("aria-pressed", "false");
  }
  search.focus();
  render();
};

document.getElementById("garage-more").onclick = () => { limit += batchSize; render(); };

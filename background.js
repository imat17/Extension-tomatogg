import { readGaragePage } from "./garage-source.js";

// Runs in the isolated world of the temporary profile tab. Read the statistics and vehicle thumbnail shown by the site.
function readPage(expectedUrl, target, clickedAt, mode) {
  if (location.href !== expectedUrl) return null;
  const header = document.querySelector("h1")?.parentElement.parentElement;
  const iconPath = (container, file) => container?.querySelector('img[src$="/' + file + '"]');
  const profileInfo = [];
  const addBadge = (container, label, value, group) => {
    if (!value || !container) return;
    const icon = container.querySelector("img");
    const src = icon?.src.startsWith("https://tomato.gg/") ? icon.src : "";
    profileInfo.push({ label, value, src, group, color: getComputedStyle(container).color });
  };
  const clan = header?.querySelector('a[href*="/clan-stats/"]');
  addBadge(clan?.parentElement, "Clan", clan?.innerText.trim(), "clan");
  const ratingsInfo = [
    ["Personal Rating", iconPath(header, "globalrating.webp")],
    ["WTR", header?.querySelector('img[src*="/player/rating/"]')]
  ];
  for (const [label, image] of ratingsInfo) {
    const badge = image?.closest('[data-slot="badge"]');
    addBadge(badge, label, badge?.innerText.trim(), "rating");
  }
  const currencies = [
    ["money_bonds.webp", "Obligations"], ["money_gold.webp", "Or"],
    ["money_silver.webp", "Crédits"], ["freeExp.webp", "Expérience libre"]
  ];
  for (const [file, label] of currencies) {
    const item = iconPath(header, file)?.parentElement;
    const amount = item?.innerText.trim();
    if (amount && /^[\d\s.,]+$/.test(amount)) addBadge(item, label, amount, "resource");
  }
  const ratingLabel = /^WN(?:8|X)$/;
  const overview = [...document.querySelectorAll("table")].find(table =>
    [...table.rows].some(row => ratingLabel.test(row.cells[0]?.textContent.trim())));
  const statRows = Array.from(overview?.rows ?? []).filter(row => !row.querySelector("td > span.text-link"));
  const currentMode = statRows.find(row => ratingLabel.test(row.cells[0]?.textContent.trim()))?.cells[0].textContent.trim();
  if (currentMode && currentMode !== mode) {
    document.querySelector('button[value="' + mode.toLowerCase() + '"]')?.click();
    return null;
  }
  const stats = statRows.map(row => Array.from(row.cells, cell => cell.innerText.trim()));
  const statStyles = statRows.map(row => Array.from(row.cells, cell => {
    const style = getComputedStyle(cell);
    const comparison = cell.querySelector(":scope > span > span");
    let background = style.backgroundColor;
    for (let parent = cell.parentElement; parent && background === "rgba(0, 0, 0, 0)"; parent = parent.parentElement) {
      background = getComputedStyle(parent).backgroundColor;
    }
    return { background, color: style.color, comparison: comparison && getComputedStyle(comparison).color };
  }));

  function thumbnailUrl(image) {
    const src = image?.src || "";
    return /^https?:\/\/api\.worldoftanks\.(eu|com|asia)\/static\//.test(src) ? src.replace(/^http:/, "https:") : "";
  }
  function readRating(container) {
    const label = container?.textContent.match(/WN(?:8|X)/i)?.[0];
    if (!label) return null;
    const badge = Array.from(container.querySelectorAll("span, div")).find(node =>
      !node.childElementCount && /^\d[\d.,\s]*[KM]?$/i.test(node.textContent.trim())
    );
    if (!badge) return null;
    const style = getComputedStyle(badge);
    return { label, value: badge.textContent.trim(), background: style.backgroundColor, color: style.color };
  }
  const sessionDamage = document.querySelector('.unit > img[src$="/result_icons/damage.webp"]');
  const sessionMetrics = sessionDamage?.parentElement.parentElement.parentElement;
  let session = null;
  if (sessionMetrics) {
    const sessionHeader = sessionMetrics.previousElementSibling;
    const title = sessionHeader?.firstElementChild?.innerText.trim().replace(/\s+/g, " ");
    const metricLabels = {
      "damage.webp": "Dégâts / bat.", "frags.webp": "Frags / bat.", "assist.webp": "Assist. / bat."
    };
    const metrics = Array.from(sessionMetrics.querySelectorAll(".value"), value => {
      const unit = value.nextElementSibling;
      const file = unit?.querySelector("img")?.src.split("/").pop();
      return {
        label: metricLabels[file] || unit?.textContent.trim(),
        value: value.textContent.trim(),
        background: getComputedStyle(value).backgroundColor
      };
    }).filter(metric => metric.label && metric.value);
    const badgeLabels = { "mark.webp": "MoE", "experience.webp": "XP", "credits.webp": "Crédits" };
    const badges = Array.from(sessionHeader?.querySelectorAll('[data-slot="badge"]') ?? [], badge => {
      const file = badge.querySelector("img")?.src.split("/").pop();
      return { label: badgeLabels[file], value: badge.textContent.trim() };
    });
    const tanks = [...sessionMetrics.children].flatMap(tank => {
      const image = tank.querySelector('img[src*="/encyclopedia/vehicle/"]');
      if (!image) return [];
      const lines = [...(tank.children[1]?.children ?? [])];
      const ratingLine = lines.find(line => /WN(?:8|X)/.test(line.textContent));
      const rating = readRating(ratingLine);
      return [{
        name: image.alt, thumbnail: thumbnailUrl(image), record: tank.firstElementChild?.textContent.trim(),
        rating, figures: lines.filter(line => !rating || line !== ratingLine)
          .map(line => line.innerText.trim().replace(/\s+/g, " "))
      }];
    });
    if (title && metrics.length) session = { title, metrics, badges, tanks };
  }

  const rows = [...document.querySelectorAll("[result]")].filter(row =>
    iconPath(row, "result_icons/damage.webp"));
  const log = rows[0]?.parentElement.parentElement;
  const battles = rows.map(row => {
    const image = row.querySelector('img[src*="/encyclopedia/vehicle/"]');
    const vehicle = image?.parentElement;
    const mapInfo = vehicle?.firstElementChild;
    const map = mapInfo?.firstElementChild;
    const age = map?.nextElementSibling?.querySelector("span")?.innerText.trim();
    const scenery = row.querySelector('[style*="--bg-image"]');
    const mapImage = scenery && getComputedStyle(scenery).backgroundImage.match(
      /^url\("(https:\/\/tomato\.gg\/wot\/images\/maps\/stats\/[^"]+)"\)$/
    )?.[1];
    const mapName = Array.from(map?.childNodes ?? []).filter(node => node.nodeType === Node.TEXT_NODE)
      .map(node => node.textContent.trim()).join(" ");
    const datum = name => iconPath(row, "result_icons/" + name + ".webp")
      ?.closest(".icon")?.parentElement?.innerText.trim() || "—";
    const mark = iconPath(row, "result_icons/mark.webp")?.parentElement?.innerText.match(/\d+(?:[.,]\d+)?\s*%/)?.[0];
    const result = { win: "Victoire", loss: "Défaite", lose: "Défaite", draw: "Nul" }[row.getAttribute("result")] || "—";
    const scoreLabel = [...row.querySelectorAll("div")].find(node =>
      !node.childElementCount && ratingLabel.test(node.textContent.trim()));
    const tankName = vehicle?.lastElementChild;
    return {
      tank: tankName?.innerText.trim() || "—", map: mapName || "—", age, result,
      damage: datum("damage"), assistance: datum("assist"), frags: datum("frags"),
      credits: datum("credits"), mapImage: mapImage || "",
      tier: tankName?.previousElementSibling?.innerText.trim() || "—",
      rating: readRating(scoreLabel?.parentElement), mark, thumbnail: thumbnailUrl(image)
    };
  });
  const more = log?.querySelector(':scope > button[data-slot="button"]');
  const advance = more && !more.disabled && battles.length > 0 && battles.length < target && battles.length !== clickedAt;
  if (advance) more.click();
  const pageText = document.body?.innerText || "";
  let battleStatus = "";
  if (/battles are hidden|batailles (sont )?masquées/i.test(pageText)) battleStatus = "Ce joueur a masqué ses batailles.";
  else if (/example battle|exemple de bataille/i.test(pageText) && !battles.length) battleStatus = "Aucune bataille réelle affichée sur ce profil.";
  else if (/no (random )?battles (found|available|to display)|aucune bataille aléatoire/i.test(pageText)) battleStatus = "Aucune bataille aléatoire affichée.";
  const ratings = [...battles.map(battle => battle.rating), ...(session?.tanks ?? []).map(tank => tank.rating)];
  if (ratings.some(rating => rating && rating.label !== mode) ||
      session?.metrics.some(metric => /^WN(?:8|X)$/.test(metric.label) && metric.label !== mode)) return null;
  return { profileInfo, stats, statStyles, session, battles, battleStatus, hasMore: Boolean(more), advanced: Boolean(advance) };
}

function isProfilePage(candidate, expected) {
  if (!candidate) return false;
  const actual = new URL(candidate);
  const target = new URL(expected);
  const path = actual.pathname.replace(/^\/[a-z]{2}(?:-[a-z]{2})?(?=\/stats\/)/i, "");
  if (actual.origin !== target.origin || path !== target.pathname) return false;
  if (actual.searchParams.get("tab") !== target.searchParams.get("tab")) return false;
  const arena = actual.searchParams.get("arenaGui");
  return !arena || arena === target.searchParams.get("arenaGui");
}

const pending = new Map();
async function capture(url, target, mode, garageKey) {
  const tab = await chrome.tabs.create({ url, active: false });
  let latest;
  let readySince;
  try {
    let clickedAt = -1;
    let page = 1;
    let pageMismatchSince;
    let garageRestarts = 0;
    const tanks = [];
    let until = Date.now() + 25000;
    while (Date.now() < until) {
      const current = await chrome.tabs.get(tab.id);
      if (isProfilePage(current.url, url)) {
        if (garageKey) {
          const [frame] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readGaragePage, args: [current.url, mode, page] });
          const result = frame?.result;
          if (result?.page === page) {
            pageMismatchSince = undefined;
            tanks.push(...result.tanks);
            if (!result.more) return { tanks, time: Date.now() };
            chrome.runtime.sendMessage({ type: "garageProgress", key: garageKey, tanks }).catch(() => {});
            page++;
            until = Date.now() + 25000;
            continue;
          }
          if (result && page > 1) {
            // Tomato.gg can reset its pagination while the table is being loaded.
            pageMismatchSince ??= Date.now();
            if (Date.now() - pageMismatchSince >= 750 && garageRestarts < 2) {
              page = 1;
              tanks.length = 0;
              pageMismatchSince = undefined;
              garageRestarts++;
            }
          } else {
            pageMismatchSince = undefined;
          }
        } else {
          const [frame] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readPage, args: [current.url, target, clickedAt, mode] });
          latest = frame?.result;
          if (latest?.advanced) {
            clickedAt = latest.battles.length;
            until = Date.now() + 25000;
          }
          const paging = latest?.hasMore && latest.battles.length < target;
          if (!paging && latest?.stats.length > 1 && (latest.battles.length || latest.battleStatus)) {
            readySince ??= Date.now();
            if (latest.session || latest.battleStatus || Date.now() - readySince > 3500) break;
          }
        }
      }
      await new Promise(resolve => setTimeout(resolve, garageKey ? 100 : 600));
    }
    if (garageKey) throw new Error("Le garage Tomato.gg est indisponible. Réessayez avec Actualiser.");
    if (!latest?.stats.length && !latest?.battles.length && !latest?.battleStatus) {
      throw new Error("Le profil n’a pas pu être lu sur Tomato.gg. Réessayez dans un instant.");
    }
    if (latest?.hasMore && latest.battles.length < target) {
      throw new Error("Le site n’a pas chargé les batailles suivantes. Réessayez.");
    }
    return { ...latest, time: Date.now() };
  } finally {
    const current = await chrome.tabs.get(tab.id).catch(() => null);
    if (current && !current.active && (!current.url || isProfilePage(current.url, url)) &&
        (!current.pendingUrl || isProfilePage(current.pendingUrl, url))) await chrome.tabs.remove(tab.id);
  }
}

// Tomato.gg stores starred players and recent searches together in its origin storage.
function readStarredPlayers() {
  const history = JSON.parse(localStorage.getItem("history") || "[]");
  const servers = { eu: "eu", com: "com", na: "com", asia: "asia" };
  const players = new Map();
  for (const item of history) {
    if (!item?.starred || item.type !== "player" || !/^\d+$/.test(item.id) || !item.name) continue;
    const server = servers[String(item.server).toLowerCase()];
    if (server) players.set(String(item.id), { id: String(item.id), name: item.name, server });
  }
  return [...players.values()];
}

async function getFavorites() {
  const [existing] = await chrome.tabs.query({ url: "https://tomato.gg/*", status: "complete", discarded: false });
  // A small same-origin document gives access to the site's storage even when the site is closed.
  const url = "https://tomato.gg/robots.txt";
  const tab = existing || await chrome.tabs.create({ url, active: false });
  try {
    if (!existing) {
      const deadline = Date.now() + 10000;
      let current = await chrome.tabs.get(tab.id);
      while (current.url !== url || current.status !== "complete") {
        if (Date.now() >= deadline) throw new Error("Chargement de Tomato.gg trop long.");
        await new Promise(resolve => setTimeout(resolve, 150));
        current = await chrome.tabs.get(tab.id);
      }
    }
    const [frame] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readStarredPlayers });
    if (!Array.isArray(frame?.result)) throw new Error("Liste des favoris indisponible.");
    return frame.result;
  } finally {
    if (!existing) {
      const current = await chrome.tabs.get(tab.id).catch(() => null);
      if (current && !current.active && (current.pendingUrl || current.url) === url) await chrome.tabs.remove(tab.id);
    }
  }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.url !== chrome.runtime.getURL("popup.html")) return;
  if (message.type === "favorites") {
    getFavorites().then(players => reply({ players }), () => reply({ error: "Impossible de lire les favoris Tomato.gg. Rouvrez ce menu pour réessayer." }));
    return true;
  }
  const garage = message.type === "readGarage";
  if (!garage && message.type !== "readProfile") return;
  const { id, name, region } = message;
  if (!/^\d+$/.test(id) || !["EU", "NA", "ASIA"].includes(region) || typeof name !== "string") return;
  const url = "https://tomato.gg/stats/" + encodeURIComponent(name) + "-" + id + "/" + region + (garage ? "?tab=tanks&arenaGui=random" : "?arenaGui=random");
  const target = Number.isSafeInteger(message.target) && message.target > 0 ? message.target : 1;
  const mode = message.mode;
  if (!["WN8", "WNX"].includes(mode)) return;
  const garageKey = garage ? ["garage", region, id, mode].join(":") : null;
  const key = garageKey || url + "#" + mode + "-" + target;
  if (!pending.has(key)) {
    const task = capture(url, target, mode, garageKey).then(async data => {
      if (garage) {
        // The live result remains usable even if browser storage is full.
        await chrome.storage.local.set({ [garageKey]: data }).catch(() => {});
      } else await chrome.storage.session.set({ [id + ":" + mode]: data });
      return data;
    }).finally(() => pending.delete(key));
    pending.set(key, task);
  }
  pending.get(key).then(data => reply({ data }), error => reply({ error: error.message }));
  return true;
});

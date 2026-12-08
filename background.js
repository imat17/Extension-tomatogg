import { readGaragePage } from "./garage-source.js";

// Runs in the isolated world of the temporary profile tab. Read the statistics and vehicle thumbnail shown by the site.
function readPage(expectedUrl, target, clickedAt, mode) {
  if (location.href !== expectedUrl) return null;
  const header = document.querySelector('[class*="PlayerStatsHeader__Header"]');
  const profileInfo = [];
  const addBadge = (container, label, value, group) => {
    if (!value || !container) return;
    const icon = container.querySelector("img");
    const src = icon?.src.startsWith("https://tomato.gg/") ? icon.src : "";
    profileInfo.push({ label, value, src, group, color: getComputedStyle(container).color });
  };
  const clan = header?.querySelector('a[href*="/clan-stats/"]');
  addBadge(clan?.parentElement, "Clan", clan?.innerText.trim(), "clan");
  for (const label of ["Personal Rating", "WTR"]) {
    const badge = header?.querySelector('img[alt="' + label + '"]')?.closest("[data-accent-color]");
    addBadge(badge, label, badge?.innerText.trim(), "rating");
  }
  const currencies = [
    ["money_bonds.webp", "Obligations"], ["money_gold.webp", "Or"],
    ["money_silver.webp", "Crédits"], ["freeExp.webp", "Expérience libre"]
  ];
  for (const [file, label] of currencies) {
    const image = header?.querySelector('img[src$="/' + file + '"]');
    const item = image?.closest('[class*="PlayerInfoElement"]');
    const amount = item?.innerText.trim();
    if (amount && /^[\d\s.,]+$/.test(amount)) addBadge(item, label, amount, "resource");
  }
  const overview = document.querySelector('[class*="OverviewTable__Table"] table');
  const statRows = Array.from(overview?.rows ?? []).filter(row => row.cells[0]?.innerText.trim() !== "Tanks");
  const currentMode = statRows.find(row => /^WN(?:8|X)$/.test(row.cells[0]?.innerText.trim()))?.cells[0].innerText.trim();
  if (currentMode && currentMode !== mode) {
    document.querySelector('button[value="' + mode.toLowerCase() + '"]')?.click();
    return null;
  }
  const stats = statRows.map(row => Array.from(row.cells, cell => cell.innerText.trim()));
  const statStyles = statRows.map(row => Array.from(row.cells, cell => {
    const style = getComputedStyle(cell);
    const comparison = cell.querySelector('[class*="ComparisonCell"] > span');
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
  const sessionBox = document.querySelector('[class*="SessionItem__SessionOverviewContainer"]');
  let session = null;
  if (sessionBox) {
    const title = sessionBox.querySelector(":scope > span > span")?.textContent.trim();
    const metrics = Array.from(sessionBox.querySelectorAll('[class*="SessionItem__Stat-"]'), stat => {
      const value = stat.querySelector(".value");
      const unit = stat.querySelector(".unit");
      const icon = unit?.querySelector("img")?.alt;
      const label = { "damage icon": "Dégâts / bat.", "frags icon": "Frags / bat.", "assist icon": "Assist. / bat." }[icon] || unit?.textContent.trim();
      return { label, value: value?.textContent.trim(), background: value && getComputedStyle(value).backgroundColor };
    }).filter(metric => metric.label && metric.value);
    const badges = Array.from(sessionBox.querySelectorAll("[data-accent-color]"), badge => ({
      label: badge.querySelector("img")?.alt.replace(/^World of Tanks | icon$/g, ""),
      value: badge.textContent.trim()
    }));
    const tanks = Array.from(sessionBox.querySelectorAll('[class*="TankSessionInfoContainer"]'), tank => {
      const lines = Array.from(tank.children[1]?.children ?? []);
      const ratingLine = lines.find(line => /WN(?:8|X)/i.test(line.textContent));
      const rating = readRating(ratingLine);
      return {
        name: tank.querySelector("img")?.alt, thumbnail: thumbnailUrl(tank.querySelector("img")), record: tank.firstElementChild?.textContent.trim(),
        rating, figures: lines.filter(line => !rating || line !== ratingLine)
          .map(line => line.innerText.trim().replace(/\s+/g, " "))
      };
    });
    if (title && metrics.length) session = { title, metrics, badges, tanks };
  }
  const log = document.querySelector('[class*="BattlesLog__BattleLogContainer"]');
  const rows = log?.querySelectorAll('[class*="BattleRow__BattleRowTop"]') ?? [];
  const battles = Array.from(rows).map(row => {
    const text = selector => row.querySelector(selector)?.innerText.trim() || "—";
    const map = row.querySelector('[class*="ImageSection__MapName"] span');
    const age = map?.nextElementSibling?.querySelector("span")?.innerText.trim();
    const scenery = row.querySelector('[class*="ImageSection__MapImage-"]');
    const mapImage = scenery && getComputedStyle(scenery).backgroundImage.match(
      /^url\("(https:\/\/tomato\.gg\/wot\/images\/maps\/stats\/[^"]+)"\)$/
    )?.[1];
    const mapName = Array.from(map?.childNodes ?? []).filter(node => node.nodeType === Node.TEXT_NODE)
      .map(node => node.textContent.trim()).join(" ");
    const datum = name => row.querySelector('img[alt="' + name + ' icon"]')
      ?.closest('[class*="DataSection__Datum"]')?.innerText.trim() || "—";
    const markIcon = row.querySelector('img[src$="/result_icons/mark.webp"]');
    const mark = markIcon?.parentElement?.innerText.match(/\d+(?:[.,]\d+)?\s*%/)?.[0];
    const result = { win: "Victoire", loss: "Défaite", lose: "Défaite", draw: "Nul" }[row.getAttribute("result")] || "—";
    const rating = readRating(row.querySelector('[class*="DataSection__LastCol"]'));
    return {
      tank: text('[class*="ImageSection__TankName"]'), map: mapName || "—", age, result,
      damage: datum("damage"), frags: datum("frags"), credits: datum("credits"), mapImage: mapImage || "",
      tier: text('[class*="tableComponents__Tier"]'),
      rating, mark,
      thumbnail: thumbnailUrl(row.querySelector('img[alt="tank name"]'))
    };
  });
  const more = Array.from(log?.querySelectorAll("button") ?? []).find(button => /load more battles/i.test(button.textContent));
  const advance = more && !more.disabled && battles.length > 0 && battles.length < target && battles.length !== clickedAt;
  if (advance) more.click();
  const pageText = document.body?.innerText || "";
  let battleStatus = "";
  if (/battles are hidden/i.test(pageText)) battleStatus = "Ce joueur a masqué ses batailles.";
  else if (/example battle/i.test(pageText) && !battles.length) battleStatus = "Aucune bataille réelle affichée sur ce profil.";
  else if (/no battles (found|available|to display)/i.test(log?.innerText || "")) battleStatus = "Aucune bataille aléatoire affichée.";
  const ratings = [...battles.map(battle => battle.rating), ...(session?.tanks ?? []).map(tank => tank.rating)];
  if (ratings.some(rating => rating && rating.label !== mode) ||
      session?.metrics.some(metric => /^WN(?:8|X)$/.test(metric.label) && metric.label !== mode)) return null;
  return { profileInfo, stats, statStyles, session, battles, battleStatus, hasMore: Boolean(more), advanced: Boolean(advance) };
}

const pending = new Map();
async function capture(url, target, mode, garageKey) {
  const tab = await chrome.tabs.create({ url, active: false });
  let latest;
  let readySince;
  try {
    let clickedAt = -1;
    let page = 1;
    const tanks = [];
    let until = Date.now() + 25000;
    while (Date.now() < until) {
      const current = await chrome.tabs.get(tab.id);
      if (current.url === url) {
        if (garageKey) {
          const [frame] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readGaragePage, args: [url, mode, page] });
          if (frame.result) {
            tanks.push(...frame.result.tanks);
            if (!frame.result.more) return { tanks, time: Date.now() };
            chrome.runtime.sendMessage({ type: "garageProgress", key: garageKey, tanks }).catch(() => {});
            page++;
            until = Date.now() + 25000;
            continue;
          }
        } else {
          const [frame] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readPage, args: [url, target, clickedAt, mode] });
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
    if (current && !current.active && (!current.url || current.url === url) &&
        (!current.pendingUrl || current.pendingUrl === url)) await chrome.tabs.remove(tab.id);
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

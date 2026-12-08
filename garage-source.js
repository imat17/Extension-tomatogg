// Executed in the temporary Tomato.gg tab. Each call reads one rendered career page.
export function readGaragePage(url, mode, wantedPage) {
  if (location.href !== url) return null;
  const table = [...document.querySelectorAll("table")].find(node =>
    [...node.querySelectorAll("th")].some(th => th.textContent.trim() === "DPG"));
  if (!table) return null;
  const columns = Array.from(table.tHead.rows[0].cells, cell => cell.textContent.trim());
  if (!columns.includes(mode)) {
    document.querySelector('button[value="' + mode.toLowerCase() + '"]')?.click();
    return null;
  }
  const pager = table.parentElement.querySelector('[class*="PaginationContainer"]');
  const pages = pager?.textContent.match(/Page\s+(\d+)\s+of\s+(\d+)/i);
  if (pager && !pages) return null;
  const current = pages ? Number(pages[1]) : 1;
  if (current !== wantedPage) return null;
  const tanks = [];
  for (const row of table.tBodies[0].rows) {
    const cell = key => row.cells[columns.indexOf(key)];
    const image = cell("Name")?.querySelector("img");
    if (!image) continue;
    const value = key => cell(key)?.innerText.trim() || "—";
    const badge = key => {
      const icon = cell(key)?.querySelector("img");
      return icon && icon.src.startsWith("https://tomato.gg/") ? { src: icon.src, alt: icon.alt.trim() } : null;
    };
    tanks.push({
      name: value("Name"), tier: value("Tier"), type: cell("Type")?.querySelector("img")?.alt,
      image: image.src.replace(/^http:/, "https:").replace("/vehicle/contour/", "/vehicle/"),
      battles: value("Battles"), wins: value("WR"), damage: value("DPG"), rating: value(mode),
      color: getComputedStyle(cell(mode)).backgroundColor, mastery: badge("Mast."), moe: badge("MOE")
    });
  }
  const more = pages && current < Number(pages[2]);
  if (more) {
    const next = pager.querySelectorAll("button")[2];
    if (!next || next.disabled) throw new Error("Page suivante du garage indisponible.");
    next.click();
  }
  return { tanks, more: Boolean(more) };
}

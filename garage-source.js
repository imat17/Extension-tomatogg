// Executed in the temporary Tomato.gg tab. Each call reads one rendered career page.
export function readGaragePage(url, mode, wantedPage) {
  if (location.href !== url) return null;
  const table = document.querySelector('table:has(th[data-col="dpg"]):has(th[data-col="name"])');
  if (!table) return null;
  const rating = mode.toLowerCase();
  const columns = Array.from(table.tHead.rows[0].cells, cell => cell.dataset.col);
  if (!columns.includes(rating)) {
    document.querySelector('button[value="' + rating + '"]')?.click();
    return null;
  }
  const pager = table.nextElementSibling;
  const pages = pager?.querySelector('[data-slot="badge"]')?.textContent.match(/(\d+)\D+(\d+)/);
  if (pager && !pages) return null;
  const buttons = pager?.querySelectorAll('button[data-slot="icon-button"]');
  const current = pages ? Number(pages[1]) : 1;
  if (current !== wantedPage) {
    if (wantedPage === 1) buttons?.[0]?.click();
    return { page: current };
  }
  const tanks = [];
  for (const row of table.tBodies[0].rows) {
    const cell = key => row.cells[columns.indexOf(key)];
    const image = cell("name")?.querySelector("img");
    if (!image) continue;
    const value = key => cell(key)?.innerText.trim() || "—";
    const badge = key => {
      const icon = cell(key)?.querySelector("img");
      return icon && icon.src.startsWith("https://tomato.gg/") ? { src: icon.src, alt: icon.alt.trim() } : null;
    };
    tanks.push({
      name: image.alt, tier: cell("tier")?.textContent.trim(), type: cell("class")?.querySelector("img")?.alt,
      image: image.src.replace(/^http:/, "https:").replace("/vehicle/contour/", "/vehicle/"),
      battles: value("battles"), wins: value("winrate"), damage: value("dpg"), rating: value(rating),
      color: getComputedStyle(cell(rating)).backgroundColor, mastery: badge("mastery"), moe: badge("moe")
    });
  }
  const more = pages && current < Number(pages[2]);
  if (more) {
    const next = buttons?.[2];
    if (!next || next.disabled) throw new Error("Page suivante du garage indisponible.");
    next.click();
  }
  return { page: current, tanks, more: Boolean(more) };
}

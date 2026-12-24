const htmlStart = /^(?:<!doctype\s+html\b|<[a-z][\w-]*(?:[\s/>]))/i;

function isHtml(text) {
  return htmlStart.test(text.replace(/^(?:<!--[\s\S]*?-->\s*)+/, ""));
}

function cleanTitle(title) {
  return title.trim().replace(/\s+/g, " ").slice(0, 60);
}

export function readGame(text) {
  let html = text.trim();
  if (!isHtml(html)) {
    const fence = /(?:^|\n)[ \t]*```(?:html|htm)?[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```[ \t]*(?=\r?\n|$)/i;
    html = html.match(fence)?.[1].trim() ?? "";
  }
  if (!isHtml(html)) return null;

  const title = html.match(/<title\b[^>]*>([^<]*)<\/title\s*>/i)?.[1] ?? "";
  return { title: cleanTitle(title) || "Moje nová hra", html };
}

export function packGame({ title, html }) {
  return JSON.stringify({ version: 1, title, html });
}

export function unpackGame(text) {
  try {
    const file = JSON.parse(text);
    if (file?.version !== 1 || typeof file.html !== "string" || typeof file.title !== "string") {
      return null;
    }
    const html = file.html.trim();
    const title = cleanTitle(file.title);
    return isHtml(html) && title ? { title, html } : null;
  } catch {
    return null;
  }
}

export function nextGameTitle(title, existingTitles) {
  const taken = new Set(existingTitles);
  let name = title;
  for (let version = 2; taken.has(name); version += 1) {
    const suffix = ` (${version})`;
    name = title.slice(0, 60 - suffix.length).trimEnd() + suffix;
  }
  return name;
}

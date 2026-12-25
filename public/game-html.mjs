const whitespace = /^[\t\n\f\r ]*$/;
const structuralNames = new Set("html head body meta base link title script style main section article aside nav header footer div p h1 h2 h3 h4 h5 h6 ul ol li dl dt dd form fieldset blockquote figure figcaption pre hr table thead tbody tfoot tr td th".split(" "));
const documentNames = new Set(["html", "head", "body"]);
const nonrenderedNames = new Set(["script", "style"]);
const voidNames = new Set("area base br col embed hr img input link meta param source track wbr".split(" "));
const rawNames = new Set("script style title textarea xmp iframe noembed noframes noscript plaintext".split(" "));
const protectedNames = new Set(["pre", "listing", "svg", "math", "template"]);

function normalizeTag(tag, prefix, closing) {
  const end = tag.length - 1;
  let offset = prefix.length;
  let result = prefix;
  const attribute = /([^\t\n\f\r "'<>/=]+)(?:[\t\n\f\r ]*=[\t\n\f\r ]*("[^"]*"|'[^']*'|[^\t\n\f\r "'<>=]+))?/y;

  while (offset < end) {
    const start = offset;
    while (/[\t\n\f\r ]/.test(tag[offset])) offset++;
    if (offset === end) break;
    if (!closing && offset === end - 1 && tag[offset] === "/") return result + " />";
    if (closing || offset === start) return tag;
    attribute.lastIndex = offset;
    const match = attribute.exec(tag);
    if (!match) return tag;
    result += " " + match[1];
    if (match[2] !== undefined) result += "=" + match[2];
    offset = attribute.lastIndex;
  }

  return result + ">";
}

function rawEnd(html, start, name) {
  const close = new RegExp("</" + name + "[\\t\\n\\f\\r ]*>", "gi");
  close.lastIndex = start;
  return name !== "plaintext" && close.test(html) ? close.lastIndex : html.length;
}

function protectedEnd(html, tags, name) {
  if (rawNames.has(name)) return rawEnd(html, tags.lastIndex, name);

  let depth = 1;
  for (let match; (match = tags.exec(html));) {
    const [tag, prefix, slash, rawName] = match;
    const child = rawName?.toLowerCase();
    if (!slash && rawNames.has(child)) tags.lastIndex = rawEnd(html, tags.lastIndex, child);
    if (child !== name) continue;
    if (slash) {
      if (--depth === 0) return tags.lastIndex;
    } else if (!((name === "svg" || name === "math") && normalizeTag(tag, prefix, false).endsWith(" />"))) {
      depth++;
    }
  }
  return html.length;
}

function* markup(html) {
  const tags = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<!doctype(?=[\t\n\f\r >])(?:[^<>"']|"[^"]*"|'[^']*')*>|(<(\/?)([a-z][\w:-]*))(?=[\t\n\f\r />])(?:[^<>"']|"[^"]*"|'[^']*')*>/gi;
  for (let match; (match = tags.exec(html));) {
    const [tag, prefix, slash, rawName] = match;
    const name = rawName?.toLowerCase();
    const closing = Boolean(slash);
    let source = tag;
    let key = prefix ? normalizeTag(tag, prefix, closing) : tag.replace(/^<!doctype[\t\n\f\r ]+html[\t\n\f\r ]*>$/i, "<!doctype html>");
    const doctype = /^<!doctype/i.test(tag);
    let opens = Boolean(name && !closing && !voidNames.has(name));
    if ((name === "svg" || name === "math") && key.endsWith(" />")) opens = false;

    if (opens && (rawNames.has(name) || protectedNames.has(name))) {
      const start = tags.lastIndex;
      const end = protectedEnd(html, tags, name);
      const raw = html.slice(start, end);
      source += raw;
      key += raw;
      tags.lastIndex = end;
      opens = false;
    }

    yield { position: match.index, source, key, name, doctype, closing, opens };
  }
}

function indentationGap(previous, next, gap) {
  if (!previous || !whitespace.test(gap)) return null;
  if (previous.doctype) return next.name ? "edge" : null;
  if (!previous.name || !next.name) return null;
  if (!previous.closing && next.closing && previous.name === next.name) return null;
  if (documentNames.has(previous.name) || documentNames.has(next.name)) return "edge";
  if (!structuralNames.has(previous.name) || !structuralNames.has(next.name)) return null;
  if (previous.opens || next.closing || nonrenderedNames.has(previous.name) || nonrenderedNames.has(next.name)) return "edge";
  // CSS can lay out ordinary sibling elements inline, where the presence of a gap matters.
  return /[\r\n]/.test(gap) ? "newline" : null;
}

export function formatGameHtml(html) {
  let indent = 0;
  let end = 0;
  let result = "";
  let previous;
  for (const token of markup(html)) {
    if (token.closing) indent = Math.max(0, indent - 1);
    const gap = html.slice(end, token.position);
    result += indentationGap(previous, token, gap) ? "\n" + "  ".repeat(indent) : gap;
    result += token.source;
    if (token.opens) indent++;
    end = token.position + token.source.length;
    previous = token;
  }
  return result + html.slice(end);
}

function comparisonKey(html) {
  let end = 0;
  let key = "";
  let previous;
  for (const token of markup(html)) {
    const gap = html.slice(end, token.position);
    const indentation = indentationGap(previous, token, gap);
    if (!indentation) key += gap;
    else if (indentation === "newline") key += "\n";
    key += token.key;
    end = token.position + token.source.length;
    previous = token;
  }
  return (key + html.slice(end)).trim().replace(/\r\n?/g, "\n");
}

export function findSavedGame(games, html) {
  const exact = games.find((game) => game.html === html);
  if (exact) return exact;

  const key = comparisonKey(html);
  let match;
  for (const game of games) {
    if (comparisonKey(game.html) !== key) continue;
    if (match && match.html !== game.html) return undefined;
    match ??= game;
  }
  return match;
}

import assert from "node:assert/strict";
import test from "node:test";
import * as gameHtml from "../public/game-html.mjs";

const source = '<!doctype html><html><head><title>Skok</title></head><body><main><p id="one" class="two words">A game</p><script>window.note = "a b";</script><pre>  keep   these\n</pre></main></body></html>';
const game = { title: "Můj skok", html: source };

test("reopens the saved game when formatting whitespace changes", () => {
  const formatted = source.replaceAll("><", ">\r\n  <").replace('<p id="one" class="two words">', '<p  id = "one"\r\n class = "two words" >');
  assert.equal(gameHtml.findSavedGame([game], formatted), game);
});

test("does not mistake changed literal content or inline gaps for formatting", () => {
  for (const [before, after] of [
    ["A game", "Agame"],
    ['"a b"', '"ab"'],
    ['"two words"', '"twowords"'],
    ["  keep   these", "keep these"],
  ]) {
    assert.equal(gameHtml.findSavedGame([game], source.replace(before, after)), undefined);
  }
  const inline = { title: "Slova", html: "<p><span>one</span> <span>two</span></p>" };
  assert.equal(gameHtml.findSavedGame([inline], inline.html.replace("</span> <", "</span><")), undefined);
  const withComment = { ...inline, html: "<p><span>one</span><!--note--><span>two</span></p>" };
  assert.equal(gameHtml.formatGameHtml(withComment.html), withComment.html);
  assert.equal(gameHtml.findSavedGame([withComment], withComment.html.replace("--><span>", "--> <span>")), undefined);
});

test("prefers an exact paste and avoids choosing between ambiguous formatting matches", () => {
  const older = { ...game, html: source.replace("<main>", "\n<main>") };
  assert.equal(gameHtml.findSavedGame([game, older], older.html), older);
  assert.equal(gameHtml.findSavedGame([game, older], source.replace("<main>", "\n  <main>")), undefined);
});

test("formats the structure without changing game strings, text or preformatted content", () => {
  const pretty = gameHtml.formatGameHtml(source);
  assert.match(pretty, /<body>\n    <main>\n      <p /);
  assert.ok(pretty.includes('<script>window.note = "a b";</script>'));
  assert.ok(pretty.includes("<pre>  keep   these\n</pre>"));
  assert.equal(gameHtml.formatGameHtml(pretty), pretty);
  assert.equal(gameHtml.findSavedGame([game], pretty), game);
  const inline = "<p><span>one</span> <span>two</span></p>";
  assert.equal(gameHtml.formatGameHtml(inline), inline);
});

test("keeps nested templates, SVG and preformatted sections intact", () => {
  const sections = [
    '<template><template><div>one</div></template><div>two</div></template>',
    '<svg><svg /><text> x </text><svg><text> y </text></svg><text> z </text></svg>',
    '<pre><b data-code="</pre>">one</b>   <b>two</b></pre>',
  ];
  const input = '<!doctype html><main>' + sections.join("") + "</main>";
  for (const section of sections) assert.ok(gameHtml.formatGameHtml(input).includes(section));
});

test("keeps significant gaps between siblings that CSS can make inline", () => {
  const html = '<style>.cell{display:inline-block;width:50%}</style><main><div class=cell>A</div><div class=cell>B</div></main>';
  const gap = '</div><div class=cell>';
  const spaced = html.replace(gap, '</div> <div class=cell>');
  const lined = html.replace(gap, '</div>\n   <div class=cell>');
  assert.ok(gameHtml.formatGameHtml(html).includes(gap));
  assert.ok(gameHtml.formatGameHtml(spaced).includes('</div> <div class=cell>'));
  assert.equal(gameHtml.findSavedGame([{ html }], lined), undefined);
  assert.equal(gameHtml.findSavedGame([{ html: spaced }], lined), undefined);
  const saved = { html: lined };
  assert.equal(gameHtml.findSavedGame([saved], lined.replace('\n   ', '\n ')), saved);
});

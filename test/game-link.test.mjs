import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { makeGameLink, readGameLink } from "../public/game-link.mjs";

const base = "https://example.test/game-pocket/";
const game = { title: "Létající liška 🦊", html: "<title>Let</title><p>Pojď si hrát!</p>" };

test("a link opened on another browser restores the game and its name", async () => {
  const link = await makeGameLink(game, base);
  assert.equal(new URL(link).pathname, "/game-pocket/");
  assert.deepEqual(await readGameLink(link), game);
});

test("rejects links with an invalid package or unsupported version", async () => {
  assert.equal(await readGameLink(base + "#hra=v1.AB"), null);
  assert.equal(await readGameLink(base + "#hra=v9.AB"), null);
});

test("round-trips long URLs for games within the decoded size limit", async () => {
  const largeGame = { ...game, html: game.html + "<!--" + randomBytes(150000).toString("base64") + "-->" };
  const link = await makeGameLink(largeGame, base);
  assert.ok(link?.length > 150000);
  assert.deepEqual(await readGameLink(link), largeGame);
});

test("rejects links that expand past the size limit", async () => {
  const bigGame = { title: "Big", html: "<p>" + "x".repeat(256 * 1024) + "</p>" };
  assert.equal(await makeGameLink(bigGame, base), null);
  const zipped = new Blob([JSON.stringify({ version: 1, ...bigGame })]).stream().pipeThrough(new CompressionStream("gzip"));
  const payload = Buffer.from(await new Response(zipped).arrayBuffer()).toString("base64url");
  assert.deepEqual(await readGameLink(base + "#hra=v1." + payload), null);
});

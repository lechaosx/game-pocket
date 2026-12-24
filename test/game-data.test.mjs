import assert from "node:assert/strict";
import test from "node:test";
import { nextGameTitle, packGame, readGame, unpackGame } from "../public/game-data.mjs";

const html = '<!doctype html><title>Moon Jump</title><button onclick="this.textContent=\'Go!\'">Jump</button>';

test("imports a game copied with a Markdown fence and surrounding chat text", () => {
  const pasted = "Here is your game!\n\n```html\n" + html + "\n```\n\nHave fun!";
  assert.deepEqual(readGame(pasted), { title: "Moon Jump", html });
});

test("uses a friendly default for an untitled game", () => {
  assert.equal(readGame("<canvas></canvas>").title, "Moje nová hra");
});

test("rejects plain text and invalid link payloads", () => {
  assert.equal(readGame("What game shall we make?"), null);
  assert.equal(unpackGame('{"version":1,"title":"Moon Jump","html":"hello"}'), null);
  assert.equal(unpackGame('{"version":2,"title":"Moon Jump","html":"<canvas></canvas>"}'), null);
});

test("sharing preserves the game and the name given to it on the shelf", () => {
  const game = { title: "My Moon Jump 🌙", html };
  assert.deepEqual(unpackGame(packGame(game)), game);
});

test("keeps duplicate game versions distinguishable", () => {
  assert.equal(nextGameTitle("Kočičí skok", []), "Kočičí skok");
  assert.equal(nextGameTitle("Kočičí skok", ["Kočičí skok"]), "Kočičí skok (2)");
  assert.equal(nextGameTitle("Kočičí skok", ["Kočičí skok", "Kočičí skok (2)"]), "Kočičí skok (3)");
  const longTitle = "x".repeat(60);
  assert.equal(nextGameTitle(longTitle, [longTitle]), "x".repeat(56) + " (2)");
});

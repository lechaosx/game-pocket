import { readGame } from "./game-data.mjs";
import { makeGameLink, readGameLink } from "./game-link.mjs";
import { insertGame, listGames, removeGame, saveGame } from "./storage.mjs";

const byId = (id) => document.getElementById(id);
const gameList = byId("game-list");
const pasteDialog = byId("paste-dialog");
const options = byId("game-options");
const deleteDialog = byId("delete-dialog");
const sharedDialog = byId("shared-game");
const player = byId("player");
const screen = byId("game-screen");
const toast = byId("toast");

let games = [];
let selectedGame;
let sharedGame;
let sharedLinkRequest = 0;
let playingGame;
let shareLink;
let deletedGame;
let toastTimeout;
const symbols = ["✦", "✿", "♥", "☾"];

function announce(text) {
  clearTimeout(toastTimeout);
  toast.textContent = text;
  toastTimeout = setTimeout(() => { toast.textContent = ""; }, 6500);
}

function showGames() {
  gameList.querySelectorAll(".saved-game").forEach((tile) => tile.remove());
  for (const game of games) {
    const tile = byId("game-tile").content.firstElementChild.cloneNode(true);
    tile.classList.add("saved-game");
    tile.dataset.color = game.color;
    tile.querySelector(".tile-star").textContent = symbols[game.color];
    tile.querySelector(".card-title").textContent = game.title;
    tile.querySelector(".game-card").addEventListener("click", () => play(game));

    const more = tile.querySelector(".more-button");
    more.setAttribute("aria-label", `Možnosti hry ${game.title}`);
    more.addEventListener("click", () => openOptions(game));
    gameList.insertBefore(tile, byId("add-tile"));
  }
}

async function addToShelf(draft) {
  const game = {
    ...draft,
    id: crypto.randomUUID(),
    created: Date.now(),
    color: games.length % symbols.length,
  };
  games = (await insertGame(game)).sort((first, second) => second.created - first.created);
  showGames();
  return game;
}

function loadPlayer() {
  const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'";
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts");
  frame.referrerPolicy = "no-referrer";
  frame.title = playingGame.title;
  // The policy has to be parsed before any game elements can load resources.
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer">` +
    playingGame.html.replace(/^<!doctype\s+html\s*>/i, "");
  screen.replaceChildren(frame);
}

function play(game, unsaved = false) {
  playingGame = game;
  byId("playing-title").textContent = game.title;
  byId("player-notice").textContent = unsaved ? "Hra ještě není uložená." : "";
  byId("save-game").hidden = !unsaved;
  player.showModal();
  loadPlayer();
}

function previewGame(game, invalidMessage) {
  if (!game) {
    if (pasteDialog.open) byId("paste-notice").textContent = invalidMessage;
    else announce(invalidMessage);
    return;
  }
  if (pasteDialog.open) pasteDialog.close();
  play(game, true);
}

const pasteError = "Tady žádná hra není. Zkopíruj ji z WhatsAppu a zkus to znovu.";

async function pasteGame() {
  let text;
  try {
    text = await navigator.clipboard?.readText();
  } catch {
    // When clipboard access is declined, a native paste still works.
  }
  if (player.open || sharedDialog.open) return;
  if (typeof text === "string") {
    previewGame(readGame(text), pasteError);
  } else {
    byId("paste-notice").textContent = "";
    pasteDialog.showModal();
  }
}

async function openOptions(game) {
  selectedGame = game;
  shareLink = null;
  byId("options-title").textContent = game.title;
  byId("game-name").value = game.title;
  const notice = byId("options-notice");
  notice.textContent = "";
  byId("manual-link").hidden = true;
  const copy = byId("copy-link");
  copy.disabled = true;
  options.showModal();

  let link;
  let unavailable = "Tahle hra je na odkaz moc velká.";
  try {
    link = await makeGameLink(game, location.href);
  } catch {
    unavailable = "V tomhle prohlížeči odkaz na hru nejde vytvořit.";
  }
  if (selectedGame !== game || !options.open) return;
  shareLink = link;
  copy.disabled = !link;
  if (!link) notice.textContent = unavailable;
}

async function askAboutSharedGame() {
  if (!location.hash.startsWith("#hra=")) return;
  const link = location.href;
  const request = ++sharedLinkRequest;
  history.replaceState(null, "", location.pathname + location.search);
  if (sharedDialog.open) sharedDialog.close();
  sharedGame = null;

  const game = await readGameLink(link);
  if (request !== sharedLinkRequest || location.hash.startsWith("#hra=")) return;
  if (!game) {
    announce("Tenhle odkaz na hru se nepodařilo otevřít.");
    return;
  }
  sharedGame = game;
  byId("shared-title").textContent = game.title;
  byId("shared-notice").textContent = "";
  sharedDialog.showModal();
}

byId("paste-game").addEventListener("click", pasteGame);
byId("add-game").addEventListener("click", pasteGame);
document.addEventListener("paste", (event) => {
  if (!pasteDialog.open && document.querySelector("dialog[open]")) return;
  event.preventDefault();
  previewGame(readGame(event.clipboardData?.getData("text/plain") ?? ""), pasteError);
});
byId("paste-target").addEventListener("beforeinput", (event) => event.preventDefault());

byId("rename-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = byId("game-name").value.trim();
  if (!title) {
    byId("options-notice").textContent = "Napiš jméno hry.";
    byId("game-name").focus();
    return;
  }
  const renamed = { ...selectedGame, title };
  try {
    await saveGame(renamed);
    games = games.map((game) => game.id === renamed.id ? renamed : game);
    options.close();
    showGames();
    announce("Jméno hry je uložené.");
  } catch {
    byId("options-notice").textContent = "Jméno se nepodařilo uložit. Zkus to znovu.";
  }
});

byId("copy-link").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(shareLink);
    byId("options-notice").textContent = "Odkaz je zkopírovaný. Teď ho můžeš někomu poslat.";
  } catch {
    byId("options-notice").textContent = "Zkopíruj si odkaz z políčka a pošli ho dál.";
    byId("manual-link").hidden = false;
    const field = byId("link-text");
    field.value = shareLink;
    field.focus();
    field.select();
  }
});

byId("copy-source").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(selectedGame.html);
    byId("options-notice").textContent = "Kód je zkopírovaný. Můžeš ho vložit do Meta AI.";
  } catch {
    byId("options-notice").textContent = "Kód se nepodařilo zkopírovat. Zkus to znovu.";
  }
});

byId("ask-delete").addEventListener("click", () => {
  options.close();
  byId("delete-message").textContent = `Chceš smazat hru „${selectedGame.title}“?`;
  byId("delete-notice").textContent = "";
  deleteDialog.showModal();
});
byId("delete-game").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  const game = selectedGame;
  button.disabled = true;
  try {
    await removeGame(game.id);
    deletedGame = game;
    games = games.filter((savedGame) => savedGame.id !== game.id);
    deleteDialog.close();
    showGames();
    byId("undo-banner").hidden = false;
    byId("undo-message").textContent = `Hra „${game.title}“ je smazaná.`;
    byId("undo-delete").focus();
  } catch {
    byId("delete-notice").textContent = "Hru se nepodařilo smazat. Zkus to znovu.";
  } finally {
    button.disabled = false;
  }
});

byId("undo-delete").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  const game = deletedGame;
  button.disabled = true;
  try {
    await saveGame(game);
    games = [...games, game].sort((first, second) => second.created - first.created);
    showGames();
    if (deletedGame === game) {
      deletedGame = null;
      byId("undo-banner").hidden = true;
      byId("paste-game").focus();
    }
    announce("Hra je zpátky mezi tvými hrami.");
  } catch {
    byId("undo-message").textContent = "Hru se nepodařilo vrátit. Zkus to znovu.";
  } finally {
    button.disabled = false;
  }
});

byId("play-shared").addEventListener("click", () => {
  sharedDialog.close();
  play(sharedGame, true);
});
byId("save-shared").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  const game = sharedGame;
  button.disabled = true;
  try {
    await addToShelf(game);
    if (sharedGame === game) sharedDialog.close();
    announce("Hra je mezi tvými hrami.");
  } catch {
    if (sharedGame === game) {
      byId("shared-notice").textContent = "Hru se sem nepodařilo přidat. Pořád si ji můžeš zahrát.";
    }
  } finally {
    button.disabled = false;
  }
});

byId("save-game").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  const game = playingGame;
  button.disabled = true;
  try {
    const saved = await addToShelf(game);
    if (playingGame === game && player.open) {
      playingGame = saved;
      byId("playing-title").textContent = saved.title;
      button.hidden = true;
      byId("restart-game").focus();
      byId("player-notice").textContent = "Hra je mezi tvými hrami.";
    }
  } catch {
    if (playingGame === game && player.open) {
      byId("player-notice").textContent = "Hru se nepodařilo uložit. Zkus to znovu.";
    }
  } finally {
    button.disabled = false;
  }
});

byId("restart-game").addEventListener("click", loadPlayer);
player.addEventListener("close", () => {
  if (!player.open) screen.replaceChildren();
});

byId("play-demo").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const response = await fetch("./star-pop.html");
    if (!response.ok) throw new Error("Hvězdolov se nepodařilo načíst");
    const html = await response.text();
    if (!player.open && !sharedDialog.open) play({ title: "Hvězdolov", html });
  } catch {
    announce("Hvězdolov teď nejde otevřít. Zkus to znovu.");
  } finally {
    button.disabled = false;
  }
});

window.addEventListener("hashchange", askAboutSharedGame);
askAboutSharedGame();

try {
  games = (await listGames()).sort((first, second) => second.created - first.created);
  showGames();
} catch {
  announce("Tady se hry ukládat nedají. Pořád si je můžeš zahrát.");
}

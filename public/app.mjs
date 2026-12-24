import { readGame } from "./game-data.mjs";
import { makeGameLink, readGameLink } from "./game-link.mjs";
import { insertGame, listGames, removeGame, saveGame } from "./storage.mjs";

const byId = (id) => document.getElementById(id);
const gameList = byId("game-list");
const pasteFallback = byId("paste-fallback");
const options = byId("game-options");
const deleteDialog = byId("delete-dialog");
const sharedDialog = byId("shared-game");
const player = byId("player");
const library = byId("library");
const siteHeader = byId("site-header");
const screen = byId("game-screen");
const fullscreenButton = byId("fullscreen-game");
const nameGameButton = byId("name-game");
const saveGameForm = byId("save-game-form");
const toast = byId("toast");

let games = [];
let selectedGame;
let sharedGame;
let sharedLinkRequest = 0;
let clipboardRequest = 0;
let playingGame;
let shelfFocus;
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
    gameList.append(tile);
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
  clipboardRequest++;
  if (player.hidden) shelfFocus = document.activeElement;
  playingGame = game;
  byId("playing-title").textContent = game.title;
  byId("player-notice").textContent = "";
  nameGameButton.hidden = !unsaved;
  saveGameForm.hidden = true;
  saveGameForm.reset();
  byId("paste-notice").textContent = "";
  pasteFallback.hidden = true;
  library.hidden = true;
  siteHeader.hidden = true;
  player.hidden = false;
  loadPlayer();
  byId("back-to-shelf").focus();
}

const pasteError = "Tady žádná hra není. Zkopíruj celou hru a zkus to znovu.";

function previewGame(game) {
  if (!game) {
    byId("paste-notice").textContent = pasteError;
    return;
  }
  play(game, true);
}

async function pasteGame() {
  const request = ++clipboardRequest;
  let text;
  try {
    const permission = await navigator.permissions?.query({ name: "clipboard-read" });
    // Reading without a grant can open a browser-level Paste prompt.
    if (request === clipboardRequest && permission?.state === "granted" && !document.querySelector("dialog[open]")) {
      text = await navigator.clipboard?.readText();
    }
  } catch {
    // Browsers without clipboard-read permission support can still deliver a native paste event.
  }
  if (request !== clipboardRequest || !player.hidden || document.querySelector("dialog[open]")) return;
  if (typeof text === "string") {
    previewGame(readGame(text));
  } else {
    byId("paste-notice").textContent = "";
    pasteFallback.hidden = false;
    byId("paste-target").focus();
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
  sharedDialog.showModal();
}

byId("paste-game").addEventListener("click", pasteGame);
document.addEventListener("paste", (event) => {
  if (!player.hidden || document.querySelector("dialog[open]")) return;
  event.preventDefault();
  previewGame(readGame(event.clipboardData?.getData("text/plain") ?? ""));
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
    byId("options-notice").textContent = "Kód je zkopírovaný.";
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

nameGameButton.addEventListener("click", () => {
  nameGameButton.hidden = true;
  saveGameForm.hidden = false;
  byId("new-game-name").focus();
});
byId("cancel-save").addEventListener("click", () => {
  saveGameForm.hidden = true;
  saveGameForm.reset();
  byId("player-notice").textContent = "";
  nameGameButton.hidden = false;
  nameGameButton.focus();
});

saveGameForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const field = byId("new-game-name");
  const title = field.value.trim().replace(/\s+/g, " ");
  if (!title) {
    byId("player-notice").textContent = "Napiš jméno hry.";
    field.focus();
    return;
  }
  const submitButton = byId("save-game");
  const cancelButton = byId("cancel-save");
  const game = playingGame;
  submitButton.disabled = true;
  cancelButton.disabled = true;
  try {
    const saved = await addToShelf({ ...game, title });
    if (playingGame === game && !player.hidden) {
      playingGame = saved;
      byId("playing-title").textContent = saved.title;
      screen.firstElementChild.title = saved.title;
      saveGameForm.hidden = true;
      byId("restart-game").focus();
      byId("player-notice").textContent = "Hra je mezi tvými hrami.";
    }
  } catch {
    if (playingGame === game && !player.hidden) {
      byId("player-notice").textContent = "Hru se nepodařilo uložit. Zkus to znovu.";
    }
  } finally {
    submitButton.disabled = false;
    cancelButton.disabled = false;
  }
});

function updateFullscreenButton() {
  const fullscreen = document.fullscreenElement === player;
  const expanded = player.classList.contains("expanded");
  const label = fullscreen ? "Ukončit celou obrazovku" : expanded ? "Zmenšit hru" : "Celá obrazovka";
  fullscreenButton.textContent = fullscreen || expanded ? "↙" : "⛶";
  fullscreenButton.setAttribute("aria-label", label);
  fullscreenButton.title = label;
}

document.addEventListener("fullscreenchange", updateFullscreenButton);
fullscreenButton.addEventListener("click", async () => {
  if (document.fullscreenElement === player) {
    await document.exitFullscreen();
    return;
  }
  if (player.classList.contains("expanded")) {
    player.classList.remove("expanded");
    updateFullscreenButton();
    return;
  }
  if (document.fullscreenEnabled && player.requestFullscreen) {
    try {
      await player.requestFullscreen();
      if (player.hidden && document.fullscreenElement === player) await document.exitFullscreen();
      return;
    } catch {
      // Some mobile browsers allow only media elements to enter fullscreen.
    }
  }
  if (!player.hidden) {
    player.classList.add("expanded");
    updateFullscreenButton();
  }
});

byId("restart-game").addEventListener("click", loadPlayer);
byId("back-to-shelf").addEventListener("click", () => {
  if (document.fullscreenElement === player) document.exitFullscreen();
  player.classList.remove("expanded");
  updateFullscreenButton();
  player.hidden = true;
  playingGame = null;
  screen.replaceChildren();
  library.hidden = false;
  siteHeader.hidden = false;
  if (library.contains(shelfFocus) && !pasteFallback.contains(shelfFocus)) shelfFocus.focus();
  else byId("paste-game").focus();
});

byId("play-demo").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const response = await fetch("./star-pop.html");
    if (!response.ok) throw new Error("Hvězdolov se nepodařilo načíst");
    const html = await response.text();
    if (player.hidden && !sharedDialog.open) play({ title: "Hvězdolov", html });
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

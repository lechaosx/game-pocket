import { readGame } from "./game-data.mjs";
import { makeGameLink, readGameLink } from "./game-link.mjs";
import { insertGame, listGames, removeGame, renameGame, saveGame, seedGame } from "./storage.mjs?v=2";

const byId = (id) => document.getElementById(id);
const gameList = byId("game-list");
const pasteFallback = byId("paste-fallback");
const sharedDialog = byId("shared-game");
const player = byId("player");
const library = byId("library");
const siteHeader = byId("site-header");
const screen = byId("game-screen");
const fullscreenButton = byId("fullscreen-game");
const nameGameButton = byId("name-game");
const saveGameForm = byId("save-game-form");
const gameNameInput = byId("new-game-name");
const undoDeleteButton = byId("undo-delete");
const toast = byId("toast");
const defaultGameId = "default-star-pop";
const openDraftKey = "kapsa-her-open-draft";

let games = [];
let sharedGame;
let sharedLinkRequest = 0;
let clipboardRequest = 0;
let playingGame;
let shelfFocus;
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
  frame.title = playingGame.title || "Hra";
  // The policy has to be parsed before any game elements can load resources.
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer">` +
    playingGame.html.replace(/^<!doctype\s+html\s*>/i, "");
  screen.replaceChildren(frame);
}

function showGameName() {
  const title = playingGame.title;
  const builtIn = playingGame.id === defaultGameId;
  const builtInTitle = byId("built-in-game-title");
  builtInTitle.hidden = !builtIn;
  builtInTitle.textContent = builtIn ? title : "";
  nameGameButton.hidden = builtIn;
  byId("game-title-label").textContent = title || "Pojmenuj hru";
  nameGameButton.setAttribute("aria-label", playingGame.id ? `Přejmenovat hru ${title}` : "Pojmenuj hru");
  nameGameButton.classList.toggle("unnamed", !title);
  byId("playing-title").hidden = false;
  saveGameForm.hidden = true;
}

async function updatePlayerAddress(game, reportSizeLimit = true) {
  const page = new URL(location.href);
  const view = history.state?.gamePocket;
  page.hash = "";
  rememberDraft(game.id ? null : game);
  history.replaceState({ ...history.state, openGameId: game.id ?? null, shareHash: "" }, "", page);
  if (!game.id) return;

  let link;
  try {
    link = await makeGameLink(game, page);
  } catch {
    return;
  }
  if (playingGame !== game || location.href !== page.href || history.state?.gamePocket !== view) return;
  if (link) history.replaceState({ ...history.state, shareHash: new URL(link).hash }, "", link);
  else if (reportSizeLimit) announce("Tahle hra je na odkaz moc velká.");
}

function rememberDraft(game) {
  try {
    sessionStorage.removeItem(openDraftKey);
    if (game) sessionStorage.setItem(openDraftKey, JSON.stringify(game));
  } catch {
    // A draft larger than the tab's storage quota can still play until the page reloads.
  }
}

function gameToReload(state) {
  if (state.openGameId) return games.find(({ id }) => id === state.openGameId);
  try {
    return JSON.parse(sessionStorage.getItem(openDraftKey));
  } catch {
    return null;
  }
}

function play(game, expanded = false) {
  saveGameName();
  clipboardRequest++;
  if (player.hidden) shelfFocus = document.activeElement;
  const view = expanded ? "fullscreen" : "player";
  if (history.state?.gamePocket !== view) {
    if (history.state?.gamePocket) history.replaceState({ gamePocket: view }, "");
    else history.pushState({ gamePocket: view }, "");
  }
  player.classList.toggle("expanded", expanded);
  playingGame = game;
  showGameName();
  pasteFallback.hidden = true;
  library.hidden = true;
  siteHeader.hidden = true;
  player.hidden = false;
  loadPlayer();
  updatePlayerAddress(game);
  (expanded ? screen : byId("back-to-shelf")).focus();
}

const pasteError = "Tady žádná hra není. Zkopíruj celou hru a zkus to znovu.";

function previewGame(game) {
  if (!game) {
    announce(pasteError);
    return;
  }
  play({ html: game.html });
}

async function pasteGame() {
  const request = ++clipboardRequest;
  let text;
  try {
    text = await navigator.clipboard?.readText();
  } catch {
    // A native paste gesture still works when the browser refuses the read.
  }
  if (request !== clipboardRequest || !player.hidden || document.querySelector("dialog[open]")) return;
  if (typeof text === "string") {
    previewGame(readGame(text));
  } else {
    pasteFallback.hidden = false;
    byId("paste-target").focus();
  }
}

async function askAboutSharedGame() {
  if (!location.hash.startsWith("#hra=")) return;
  if (!player.hidden && history.state?.shareHash === location.hash) return;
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

byId("copy-source").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(playingGame.html);
    announce("Kód je zkopírovaný.");
  } catch {
    announce("Kód se nepodařilo zkopírovat. Zkus to znovu.");
  }
});

undoDeleteButton.addEventListener("click", async () => {
  const game = deletedGame;
  undoDeleteButton.disabled = true;
  try {
    await saveGame(game);
    games = [...games, game].sort((first, second) => second.created - first.created);
    showGames();
    if (deletedGame === game) {
      deletedGame = null;
      undoDeleteButton.hidden = true;
      byId("paste-game").focus();
    }
    announce("Hra je zpátky mezi tvými hrami.");
  } catch {
    announce("Hru se nepodařilo vrátit. Zkus to znovu.");
  } finally {
    undoDeleteButton.disabled = false;
  }
});

byId("play-shared").addEventListener("click", () => {
  sharedDialog.close();
  play(sharedGame);
});

nameGameButton.addEventListener("click", () => {
  if (playingGame.id === defaultGameId) return;
  byId("playing-title").hidden = true;
  gameNameInput.value = playingGame.title || "";
  saveGameForm.hidden = false;
  gameNameInput.focus();
  gameNameInput.select();
});
gameNameInput.addEventListener("blur", saveGameName);
saveGameForm.addEventListener("submit", (event) => {
  event.preventDefault();
  saveGameName();
});
player.addEventListener("click", (event) => {
  if (event.target !== gameNameInput) saveGameName();
}, {capture: true});

async function removeFromShelf(game) {
  await removeGame(game.id);
  deletedGame = game;
  games = games.filter((saved) => saved.id !== game.id);
  showGames();
  undoDeleteButton.hidden = false;
  return { html: game.html };
}

async function saveGameName() {
  if (saveGameForm.hidden) return;
  const game = playingGame;
  const title = gameNameInput.value.trim().replace(/\s+/g, " ");
  showGameName();
  if (game.id === defaultGameId || title === (game.title ?? "") || (!title && !game.id)) return;

  nameGameButton.disabled = true;
  try {
    let saved;
    if (!title) {
      saved = await removeFromShelf(game);
      announce(`Hra „${game.title}“ je smazaná.`);
    } else if (game.id) {
      saved = await renameGame(game.id, title);
      if (!saved) throw new Error("Hra už není uložená.");
      games = games.map((item) => item.id === saved.id ? saved : item);
      showGames();
      announce("Jméno je uložené.");
    } else {
      saved = await addToShelf({ ...game, title });
      announce("Hra je mezi tvými hrami.");
    }

    if (playingGame === game) {
      playingGame = saved;
      screen.firstElementChild.title = saved.title || "Hra";
      showGameName();
      updatePlayerAddress(saved);
    }
  } catch {
    announce(title ? "Jméno se nepodařilo uložit. Zkus to znovu." : "Hru se nepodařilo smazat. Zkus to znovu.");
  } finally {
    nameGameButton.disabled = false;
  }
}

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && !player.hidden) fullscreenButton.focus();
});
fullscreenButton.addEventListener("click", async () => {
  const frame = screen.firstElementChild;
  if (document.fullscreenEnabled && screen.requestFullscreen) {
    try {
      await screen.requestFullscreen();
      if (screen.firstElementChild !== frame && document.fullscreenElement === screen) await document.exitFullscreen();
      return;
    } catch {
      // Some mobile browsers expose fullscreen but reject non-media elements.
    }
  }
  if (screen.firstElementChild === frame && history.state?.gamePocket === "player") {
    history.pushState({ ...history.state, gamePocket: "fullscreen" }, "");
    player.classList.add("expanded");
    screen.focus({ preventScroll: true });
  }
});

byId("back-to-shelf").addEventListener("click", () => {
  const canGoBack = history.state?.gamePocket === "player";
  showShelf();
  // Unmount the game before traversing history so its level navigation can't intercept Back.
  if (canGoBack) history.back();
});

function showShelf() {
  saveGameName();
  rememberDraft(null);
  if (document.fullscreenElement === screen) document.exitFullscreen();
  player.classList.remove("expanded");
  player.hidden = true;
  playingGame = null;
  screen.replaceChildren();
  library.hidden = false;
  siteHeader.hidden = false;
  if (library.contains(shelfFocus) && !pasteFallback.contains(shelfFocus)) shelfFocus.focus();
  else byId("paste-game").focus();
}

window.addEventListener("popstate", () => {
  if (player.hidden) return;
  const view = history.state?.gamePocket;
  if (!view) {
    showShelf();
    return;
  }
  const wasExpanded = player.classList.contains("expanded");
  player.classList.toggle("expanded", view === "fullscreen");
  if (wasExpanded && view === "player") {
    fullscreenButton.focus();
    updatePlayerAddress(playingGame, false);
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && history.state?.gamePocket === "fullscreen") history.back();
});

window.addEventListener("hashchange", askAboutSharedGame);
const reloadState = performance.getEntriesByType("navigation")[0]?.type === "reload" && history.state?.gamePocket
  ? history.state
  : null;
if (!reloadState) askAboutSharedGame();

try {
  games = await listGames();
} catch {
  announce("Tady se hry ukládat nedají. Pořád si je můžeš zahrát.");
}
if (!games.some(({ id }) => id === defaultGameId)) {
  try {
    const response = await fetch("./star-pop.html");
    if (!response.ok) throw new Error("Hvězdolov se nepodařilo načíst.");
    const game = { id: defaultGameId, title: "Hvězdolov", html: await response.text(), created: 0, color: 0 };
    try {
      games = await seedGame(game);
    } catch {
      games.push(game);
    }
  } catch {
    announce("Hvězdolov se nepodařilo načíst.");
  }
}
games.sort((first, second) => second.created - first.created);
showGames();

if (reloadState) {
  const game = gameToReload(reloadState);
  if (game) play(game, reloadState.gamePocket === "fullscreen");
  else askAboutSharedGame();
}

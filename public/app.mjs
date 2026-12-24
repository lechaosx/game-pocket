import { readGame } from "./game-data.mjs";
import { makeGameLink, readGameLink } from "./game-link.mjs";
import { insertGame, listGames, removeGame, renameGame, saveGame, seedGame } from "./storage.mjs?v=2";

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
const gameNameInput = byId("new-game-name");
const playerNotice = byId("player-notice");
const toast = byId("toast");
const defaultGameId = "default-star-pop";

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
  frame.title = playingGame.title || "Hra";
  // The policy has to be parsed before any game elements can load resources.
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer">` +
    playingGame.html.replace(/^<!doctype\s+html\s*>/i, "");
  screen.replaceChildren(frame);
}

function showGameName() {
  const title = playingGame.title;
  byId("game-title-label").textContent = title || "Pojmenuj hru";
  nameGameButton.setAttribute("aria-label", playingGame.id ? `Přejmenovat hru ${title}` : "Pojmenuj hru");
  nameGameButton.classList.toggle("unnamed", !title);
  byId("playing-title").hidden = false;
  saveGameForm.hidden = true;
  gameNameInput.removeAttribute("aria-invalid");
}

async function updatePlayerAddress(game) {
  const page = new URL(location.href);
  page.hash = "";
  history.replaceState({ ...history.state, shareHash: "" }, "", page);
  if (!game.id) return;

  let link;
  try {
    link = await makeGameLink(game, page);
  } catch {
    return;
  }
  if (link && playingGame === game && location.href === page.href && history.state?.gamePocket === "player") {
    history.replaceState({ ...history.state, shareHash: new URL(link).hash }, "", link);
  }
}

function play(game) {
  clipboardRequest++;
  if (player.hidden) shelfFocus = document.activeElement;
  if (history.state?.gamePocket !== "player") {
    if (history.state?.gamePocket) history.replaceState({ gamePocket: "player" }, "");
    else history.pushState({ gamePocket: "player" }, "");
  }
  player.classList.remove("expanded");
  playingGame = game;
  playerNotice.textContent = "";
  showGameName();
  byId("paste-notice").textContent = "";
  pasteFallback.hidden = true;
  library.hidden = true;
  siteHeader.hidden = true;
  player.hidden = false;
  loadPlayer();
  updatePlayerAddress(game);
  byId("back-to-shelf").focus();
}

const pasteError = "Tady žádná hra není. Zkopíruj celou hru a zkus to znovu.";

function previewGame(game) {
  if (!game) {
    byId("paste-notice").textContent = pasteError;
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
    byId("paste-notice").textContent = "";
    pasteFallback.hidden = false;
    byId("paste-target").focus();
  }
}

async function openOptions(game) {
  selectedGame = game;
  shareLink = null;
  byId("options-title").textContent = game.title;
  byId("ask-delete").disabled = game.id === defaultGameId;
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
  if (selectedGame.id === defaultGameId) return;
  options.close();
  byId("delete-message").textContent = `Chceš smazat hru „${selectedGame.title}“?`;
  byId("delete-notice").textContent = "";
  deleteDialog.showModal();
});
byId("delete-game").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  const game = selectedGame;
  if (game.id === defaultGameId) return;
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
  play(sharedGame);
});

nameGameButton.addEventListener("click", () => {
  byId("playing-title").hidden = true;
  playerNotice.textContent = "";
  gameNameInput.value = playingGame.title || "";
  saveGameForm.hidden = false;
  gameNameInput.focus();
  gameNameInput.select();
});
byId("cancel-save").addEventListener("click", () => {
  playerNotice.textContent = "";
  showGameName();
  nameGameButton.focus();
});

saveGameForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = byId("save-game");
  if (submitButton.disabled) return;

  const title = gameNameInput.value.trim().replace(/\s+/g, " ");
  if (!title) {
    playerNotice.textContent = "Napiš jméno hry.";
    gameNameInput.setAttribute("aria-invalid", "true");
    gameNameInput.focus();
    return;
  }
  const cancelButton = byId("cancel-save");
  const game = playingGame;
  gameNameInput.readOnly = true;
  submitButton.disabled = true;
  cancelButton.disabled = true;
  try {
    const saved = game.id ? await renameGame(game.id, title) : await addToShelf({ ...game, title });
    if (!saved) throw new Error("Hra už není uložená.");
    if (game.id) {
      games = games.map((item) => item.id === saved.id ? saved : item);
      showGames();
    }
    if (playingGame === game && !player.hidden) {
      playingGame = saved;
      screen.firstElementChild.title = saved.title;
      showGameName();
      updatePlayerAddress(saved);
      nameGameButton.focus();
      playerNotice.textContent = game.id ? "Jméno je uložené." : "Hra je mezi tvými hrami.";
    }
  } catch {
    if (playingGame === game && !player.hidden) {
      playerNotice.textContent = game.id ? "Jméno se nepodařilo uložit. Zkus to znovu." : "Hru se nepodařilo uložit. Zkus to znovu.";
    }
  } finally {
    gameNameInput.readOnly = false;
    submitButton.disabled = false;
    cancelButton.disabled = false;
  }
});

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && !player.hidden) fullscreenButton.focus();
});
fullscreenButton.addEventListener("click", async () => {
  const game = playingGame;
  if (document.fullscreenEnabled && screen.requestFullscreen) {
    try {
      await screen.requestFullscreen();
      if (playingGame !== game && document.fullscreenElement === screen) await document.exitFullscreen();
      return;
    } catch {
      // Some mobile browsers expose fullscreen but reject non-media elements.
    }
  }
  if (playingGame === game && history.state?.gamePocket === "player") {
    history.pushState({ ...history.state, gamePocket: "fullscreen" }, "");
    player.classList.add("expanded");
    screen.focus({ preventScroll: true });
  }
});

byId("restart-game").addEventListener("click", loadPlayer);
byId("back-to-shelf").addEventListener("click", () => {
  const canGoBack = history.state?.gamePocket === "player";
  showShelf();
  // Unmount the game before traversing history so its level navigation can't intercept Back.
  if (canGoBack) history.back();
});

function showShelf() {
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
    if (!location.hash && playingGame.id) updatePlayerAddress(playingGame);
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && history.state?.gamePocket === "fullscreen") history.back();
});

window.addEventListener("hashchange", askAboutSharedGame);
askAboutSharedGame();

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

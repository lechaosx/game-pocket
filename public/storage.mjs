import { nextGameTitle } from "./game-data.mjs";

const database = new Promise((resolve, reject) => {
  const request = indexedDB.open("kapsa-her", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("games", { keyPath: "id" });
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

async function useGames(mode, operation) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("games", mode);
    const request = operation(transaction.objectStore("games"));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

export const listGames = () => useGames("readonly", (games) => games.getAll());
export const saveGame = (game) => useGames("readwrite", (games) => games.put(game));
export const removeGame = (id) => useGames("readwrite", (games) => games.delete(id));

export function seedGame(game) {
  return useGames("readwrite", (games) => {
    const current = games.getAll();
    current.onsuccess = () => {
      if (current.result.some(({ id }) => id === game.id)) return;
      games.add(game);
      current.result.push(game);
    };
    return current;
  });
}

export function renameGame(id, title) {
  return useGames("readwrite", (games) => {
    const current = games.get(id);
    current.onsuccess = () => {
      if (!current.result) return;
      current.result.title = title;
      games.put(current.result);
    };
    return current;
  });
}

export function insertGame(game) {
  return useGames("readwrite", (games) => {
    const current = games.getAll();
    current.onsuccess = () => {
      game.title = nextGameTitle(game.title, current.result.map((saved) => saved.title));
      games.add(game);
      current.result.unshift(game);
    };
    return current;
  });
}

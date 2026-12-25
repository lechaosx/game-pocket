# Kapsa her

[Open Kapsa her](https://lechaosx.github.io/game-pocket/)

A Czech-language playground for standalone HTML games. Open a game from the clipboard, play it right away, and give it a name if you want to keep it.

## Play and keep a game

1. Copy the complete HTML game, with or without Markdown code fences.
2. Paste into **Sem vlož `<html>`** on the shelf to start playing. If the HTML matches a saved game, the app opens that game with its saved name.
3. Tap **Pojmenuj hru** in the player, enter a name, and tap outside the field to keep the game under **Tvoje hry**. Tap a saved game's title to rename it the same way.

Tap any game in **Tvoje hry** to play. Use the browser's Back button to return to the shelf. Refresh the browser to restart the open game. **Celá obrazovka** shows only the game. Use the browser or device's fullscreen exit control, or use Back if the player is using its in-page fallback.

Clear one of your saved game names and tap outside the field to remove the game from the shelf. **Vrátit smazání** on the shelf restores the most recently removed game. The built-in game has a fixed title.

Share a game by tapping `<html>` in the player and sending the copied HTML. The recipient can paste it into **Sem vlož `<html>`** on their shelf. The app indents the HTML structure when saving and copying games, so the source is ready to read and edit.

The shelf lives in IndexedDB for this site and browser profile. Clearing the site's data clears the shelf. Games run in sandboxed frames with inline scripts, styles, and embedded assets. Host everything a game needs inside its HTML file, since the player blocks external subresources.

## Develop

Enter the pinned Nix shell with `nix develop`, or use `direnv allow` with direnv installed.

```sh
python3 -m http.server 8000 --directory public
```

Open [localhost:8000](http://localhost:8000) to try the app. The local server gives the browser a secure context for the Clipboard API.

Run the game data tests with `node --test test/*.test.mjs`.

## Deploy

GitHub Actions publishes `public/` to GitHub Pages on pushes to `main` or `master`. Set **Settings → Pages → Source** to **GitHub Actions**. If the `github-pages` environment restricts deployment branches, allow both branches.

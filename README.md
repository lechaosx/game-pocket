# Kapsa her

[Open Kapsa her](https://lechaosx.github.io/game-pocket/)

A Czech-language playground for standalone HTML games. Open a game from the clipboard, play it right away, and give it a name if you want to keep it.

## Play and keep a game

1. Copy the complete HTML game, with or without Markdown code fences.
2. Tap **Spustit hru**. If the browser asks for clipboard access, allow it. You can also use the paste field if the app can't read the clipboard.
3. Tap **Pojmenuj hru** in the player, enter a name, and tap outside the field to keep the game under **Tvoje hry**. Tap a saved game's title to rename it the same way.

Tap any game in **Tvoje hry** to play. Refresh the browser to restart the open game. **Celá obrazovka** shows only the game. Use the browser or device's fullscreen exit control, or use Back if the player is using its in-page fallback.

Clear one of your saved game names and tap outside the field to remove the game from the shelf. **Vrátit smazání** on the shelf restores the most recently removed game. The built-in game has a fixed title.

Copy the address while playing a small saved game to share it. The limit is 4,000 characters for the complete URL and 256 KiB for the unpacked game data. Larger games still play locally. **Kopírovat zdrojový kód** in the player copies the HTML without displaying it.

The shelf lives in IndexedDB for this site and browser profile. Clearing the site's data clears the shelf. Games run in sandboxed frames with inline scripts, styles, and embedded assets. Host everything a game needs inside its HTML file, since the player blocks external subresources.

## Develop

Enter the pinned Nix shell with `nix develop`, or use `direnv allow` with direnv installed.

```sh
python3 -m http.server 8000 --directory public
```

Open [localhost:8000](http://localhost:8000) to try the app. The local server gives the browser a secure context for the Clipboard API.

Run the data and link tests with `node --test test/*.test.mjs`.

## Deploy

GitHub Actions publishes `public/` to GitHub Pages on pushes to `main` or `master`. Set **Settings → Pages → Source** to **GitHub Actions**. If the `github-pages` environment restricts deployment branches, allow both branches.

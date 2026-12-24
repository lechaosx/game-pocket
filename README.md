# Kapsa her

[Open Kapsa her](https://lechaosx.github.io/game-pocket/)

A Czech-language playground for standalone HTML games. Open a game from the clipboard, play it right away, and give it a name if you want to keep it.

## Play and keep a game

1. Copy the complete HTML game, with or without Markdown code fences.
2. Tap **Spustit hru**. If the browser asks for clipboard access, allow it. You can also use the paste field if the app can't read the clipboard.
3. Tap **Pojmenuj hru** in the player and save a name to keep the game under **Tvoje hry**. Tap the title of a saved game to rename it.

Tap any game in **Tvoje hry** to play. **Celá obrazovka** shows only the game. Use the browser or device's fullscreen exit control, or use Back if the player is using its in-page fallback.

Copy the address while playing a small saved game, or choose **Kopírovat odkaz** from its **⋮** menu. The whole game travels in the link, up to 4,000 characters for the complete URL. **Kopírovat zdrojový kód** copies the HTML without displaying it. The built-in game can be shared and renamed, and stays on the shelf.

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

# Kapsa her

[Open Kapsa her](https://lechaosx.github.io/game-pocket/)

A Czech-language playground for standalone HTML games. Open a game from the clipboard, play it right away, and give it a name if you want to keep it.

## Play and keep a game

1. Copy the complete HTML game, with or without Markdown code fences.
2. Tap **Spustit hru**. If the browser needs you to paste, use the field on the page. The game starts as soon as you paste.
3. Use the **Celá obrazovka** control to expand the player. Choose **Pojmenovat a uložit** to name the game and add it to **Tvoje hry**.

From a saved game's options, **Kopírovat odkaz** creates a shareable link. Small games travel in the link itself, up to 4,000 characters for the complete URL. **Kopírovat zdrojový kód** copies the HTML without displaying it, ready to paste into the tool of your choice.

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

# Kapsa her

A small Czech-language shelf for standalone HTML games copied from chat. Choose **Spustit hru** to open a playable preview from copied HTML, including Markdown code fences. Choose **Uložit hru** to keep a copy on the shelf.

From a saved game's options, choose **Kopírovat odkaz** to share a small game in a compressed URL fragment. Opening the link asks whether to play or save the game. Links are capped at 4,000 characters for messaging apps. **Kopírovat zdrojový kód** returns the game's HTML to the clipboard so it can be pasted back into Meta AI for changes.

## Run locally

Use `nix develop` or `direnv allow` for Node.js and Python. Serve the site over localhost to enable the Clipboard API.

```sh
python3 -m http.server 8000 --directory public
```

Open [the local site](http://localhost:8000). Run the data and link tests with `node --test test/*.test.mjs`.

## Deploy

Choose **GitHub Actions** as the source in **Settings → Pages**. On pushes to `main` or `master`, the workflow publishes `public/` to GitHub Pages. If the repository restricts which branches can deploy to the `github-pages` environment, allow both branches there.

Games live in IndexedDB for the site, in the current browser profile. Clearing site data removes the shelf.

Each game runs in an opaque-origin, script-enabled iframe. The player supports inline scripts and styles and embedded media. External scripts and other external subresources are blocked by the player policy, so ask the game creator for a self-contained HTML file. Game scripts cannot access the shelf or use browser storage from inside the sandbox.

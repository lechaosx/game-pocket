import { packGame, unpackGame } from "./game-data.mjs";

export const linkMarker = "#hra=v1.";
const maxLinkLength = 4000;
const maxGameBytes = 256 * 1024;

export async function makeGameLink(game, page) {
  const packed = new Blob([packGame(game)]);
  if (packed.size > maxGameBytes) return null;

  const url = new URL(page);
  url.hash = "";
  const compressed = packed.stream().pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(compressed).arrayBuffer());
  if (bytes.length > maxLinkLength) return null;
  const payload = btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

  const link = url.href + linkMarker + payload;
  return link.length <= maxLinkLength ? link : null;
}

export async function readGameLink(link) {
  if (link.length > maxLinkLength) return null;

  const hash = new URL(link).hash;
  if (!hash.startsWith(linkMarker)) return null;
  const payload = hash.slice(linkMarker.length);
  if (!/^[\w-]+$/.test(payload)) return null;

  try {
    const bytes = Uint8Array.from(atob(payload.replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const reader = stream.getReader();
    const parts = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxGameBytes) {
        await reader.cancel();
        return null;
      }
      parts.push(value);
    }
    return unpackGame(await new Blob(parts).text());
  } catch {
    return null;
  }
}

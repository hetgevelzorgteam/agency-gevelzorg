// Prepares owner photos for a brand: auto-rotate, max 1400 px, WebP, all metadata (GPS, device) stripped.
// Photos with recognisable workers are not used (owner instruction 28 Nov 2026: anonymise or remove).
// Usage: node template/photos.mjs <brand-id> <source-dir> <file1> <file2> ...
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire("C:/Users/delil/Documents/ChatGPT/GevelZorg - nieuw ontwerp/package.json");
const sharp = require("sharp");
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const [brand, src, ...files] = process.argv.slice(2);
const out = path.join(root, "assets", brand);
await mkdir(out, { recursive: true });
let n = 0;
for (const f of files) {
  n++;
  const target = path.join(out, `foto-${String(n).padStart(2, "0")}.webp`);
  const info = await sharp(path.join(src, f)).rotate().resize(1400, 1400, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toFile(target);
  console.log(path.basename(target), info.width + "x" + info.height, Math.round(info.size / 1024) + " KB");
}

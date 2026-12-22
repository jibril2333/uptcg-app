// Regenerates the small covers used by grids and the home collage.
// Run after adding a file to public/assets/series.
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const source = fileURLToPath(new URL("../public/assets/series/", import.meta.url));
const target = path.join(source, "small");

await mkdir(target, { recursive: true });
const covers = (await readdir(source)).filter((name) => /\.(jpg|png)$/.test(name));
await Promise.all(covers.map((name) => sharp(path.join(source, name))
  .resize({ width: 720 })
  .webp({ quality: 78 })
  .toFile(path.join(target, `${path.parse(name).name}.webp`))));
console.log(`${covers.length} covers`);

import sharp from "sharp";
import fs from "node:fs/promises";
import path from "node:path";

const SRC = "Bomber_jacket_exploded_view_anim_0e8dcc80_1080p1-ezgif-split";
const TOTAL = 235;
const STEP = 2; // keep every 2nd frame -> 118 frames
const sets = [
  { dir: "public/frames-d", width: 1280, quality: 68 }, // desktop
  { dir: "public/frames-m", width: 1000, quality: 62 }  // mobile
];

for (const s of sets) await fs.mkdir(s.dir, { recursive: true });

let out = 0;
for (let src = 1; src <= TOTAL; src += STEP) {
  out++;
  const input = path.join(SRC, `ezgif-frame-${String(src).padStart(3, "0")}.jpg`);
  for (const s of sets) {
    await sharp(input)
      .resize({ width: s.width })
      .webp({ quality: s.quality, effort: 5 })
      .toFile(path.join(s.dir, `frame-${String(out).padStart(3, "0")}.webp`));
  }
}
console.log(`Done: ${out} frames per set`);
// Turns the original files in ../website into web-ready media in public/.
// Run `npm run media` after adding an entry to src/data/work.json. Needs ffmpeg.
// Files that already exist are skipped; delete one from public/ to rebuild it.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import sharp from 'sharp';

const run = promisify(execFile);
const SRC = '../website';
const work = JSON.parse(await readFile('src/data/work.json', 'utf8'));
const meta = {};

async function image({ slug, source }) {
  const input = `${SRC}/images/${source}`;
  const { width, height } = await sharp(input).metadata();
  for (const [suffix, w] of [['-s', 560], ['', width]]) {
    const out = `public/img/${slug}${suffix}.webp`;
    if (!existsSync(out)) await sharp(input).resize({ width: Math.min(w, width) }).webp({ quality: 82 }).toFile(out);
  }
  meta[slug] = { w: width, h: height, sw: Math.min(560, width) };
}

async function video({ slug, source, crop, start }) {
  const input = `${SRC}/videos/${source}`;
  const { stdout } = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', input]);
  const info = JSON.parse(stdout);
  const duration = Number(info.format.duration);
  const { width, height } = info.streams[0];
  const from = start ?? (duration < 8 ? 0 : duration * 0.35);
  const vf = [crop && `crop=${crop}`, 'scale=400:-2'].filter(Boolean).join(',');
  const full = `public/video/${slug}.mp4`;
  const clip = `public/video/${slug}-preview.mp4`;
  const poster = `public/img/${slug}.webp`;
  // Full film: untouched quality, only reordered so it starts before it has fully downloaded.
  if (!existsSync(full)) await run('ffmpeg', ['-v', 'error', '-i', input, '-c', 'copy', '-movflags', '+faststart', full]);
  // Silent few-second loop used on the page.
  if (!existsSync(clip)) await run('ffmpeg', ['-v', 'error', '-ss', `${from}`, '-t', '4', '-i', input, '-an', '-vf', `${vf},fps=24`, '-c:v', 'libx264', '-threads', '4', '-crf', '30', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', clip]);
  if (!existsSync(poster)) {
    const { stdout: png } = await run('ffmpeg', ['-v', 'error', '-ss', `${from}`, '-i', input, '-frames:v', '1', '-vf', vf.replace('400', '480'), '-f', 'image2pipe', '-c:v', 'png', '-'], { encoding: 'buffer', maxBuffer: 1e8 });
    await sharp(png).webp({ quality: 74 }).toFile(poster);
  }
  const [cw, ch] = crop ? crop.split(':').map(Number) : [width, height];
  meta[slug] = { w: cw, h: ch, seconds: Math.round(duration) };
}

const jobs = [
  ...[...work.posters, ...work.illustrations].map((x) => () => image(x)),
  ...[...work.edits, ...work.footage].map((x) => () => video(x)),
];
const worker = async () => { while (jobs.length) await jobs.shift()(); };
await Promise.all(Array.from({ length: 4 }, worker));

const sorted = Object.fromEntries(Object.entries(meta).sort(([a], [b]) => a.localeCompare(b)));
await writeFile('src/data/media.json', JSON.stringify(sorted, null, 2) + '\n');
console.log(`${Object.keys(meta).length} items ready`);

# Sail Dhadve portfolio

Built with [Astro](https://astro.build) (plain HTML output) and [Motion](https://motion.dev) (animation).

- **See it:** open `dist/index.html`, or run `npm run dev` and visit http://localhost:4321
- **Publish it:** run `npm run build`, then upload the contents of `dist/` to any static host
- **Change words:** `src/pages/index.astro`
- **Change titles or order of work:** `src/data/work.json`
- **Add work:** put the file in `../website/images` or `../website/videos`, add an entry to
  `src/data/work.json`, run `npm run media` (needs ffmpeg), then `npm run build`

Posters are laid out in rows of four. The video carousels are designed for nine clips each and the
illustration carousel for six; each illustration has a `ground` colour used behind it.

The opening showreel is the `reel` list in `src/pages/index.astro`. Film clips in it use
3-second silent cuts named `public/video/<slug>-reel.mp4` with a still in `public/img/<slug>-reel.webp`.

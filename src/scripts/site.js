import { inView } from 'motion';
import { animate } from 'motion/mini';
import Lenis from 'lenis';

const $ = (q, root = document) => root.querySelector(q);
const $$ = (q, root = document) => [...root.querySelectorAll(q)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const saveData = navigator.connection?.saveData;
const out = [0.2, 0.8, 0.2, 1];

/* Smooth wheel scrolling with a mouse or trackpad. Touch keeps the phone's own scrolling. */
let glide = null;
if (!calm && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.documentElement.style.scrollBehavior = 'auto';
  glide = new Lenis({
    autoRaf: true,
    anchors: true,
    lerp: 0.12,
    // Sideways gestures belong to the carousels.
    virtualScroll: ({ deltaX, deltaY }) => Math.abs(deltaY) >= Math.abs(deltaX),
  });
}
const lock = (on) => {
  document.body.style.overflow = on ? 'hidden' : '';
  on ? glide?.stop() : glide?.start();
};

/* Header */
const bar = $('.bar'), menu = $('#menu'), nav = $('#nav');
const solid = () => bar.classList.toggle('solid', scrollY > innerHeight * 0.6);
addEventListener('scroll', solid, { passive: true });
solid();
function toggle(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.textContent = open ? 'Close' : 'Menu';
  lock(open);
}
menu.onclick = () => toggle(!nav.classList.contains('open'));
nav.addEventListener('click', (e) => e.target.closest('a') && toggle(false));
matchMedia('(min-width: 761px)').addEventListener('change', () => toggle(false));
for (const link of $$('a', nav)) {
  inView(link.hash, () => {
    $$('a', nav).forEach((a) => a.removeAttribute('aria-current'));
    link.setAttribute('aria-current', 'true');
    return () => link.removeAttribute('aria-current');
  }, { margin: '-45% 0px -45% 0px' });
}

/* Layered carousels. One piece stands in front, the rest recede behind it. Cards only ever
   move with transforms, and only the front video of the carousel on screen plays. */
const sum = (list, n, k) => list.slice(0, n).reduce((a, b) => a + b, 0) * k;
const forms = {
  // Front card in the centre, the others stepping back to both sides.
  layers(rel, n, room) {
    const side = rel > n / 2 ? rel - n : rel, d = Math.abs(side);
    const s = [1, 0.82, 0.68, 0.56, 0.46][d];
    const k = Math.max(0.9, Math.min(1.45, (room - 1) / 2.52));
    const x = d ? 0.5 + sum([0.42, 0.34, 0.28, 0.22], d, k) - s / 2 : 0;
    return { x: Math.sign(side) * x, y: 0, s, dim: d * 0.17, z: 20 - d };
  },
  // The inside of a curved wall: the front card is furthest away, the sides come towards you.
  wall(rel, n) {
    const side = rel > n / 2 ? rel - n : rel, step = 15;
    const radius = (50 * 1.035) / Math.tan((step / 2) * (Math.PI / 180));
    return { side, wall: `translate(-50%, -50%) translateZ(calc(var(--w) * ${(radius / 100).toFixed(3)})) rotateY(${-side * step}deg) translateZ(calc(var(--w) * ${(-radius / 100).toFixed(3)}))`, dim: Math.min(0.5, Math.abs(side) * 0.16), z: 1 };
  },
  // Six artworks at different sizes and heights around the front one.
  gallery(rel, n, room, upright) {
    const spot = [[0, 0, 1], [0.43, -0.08, 0.74], [0.74, 0.17, 0.52], [0.95, -0.17, 0.37], [-0.74, -0.15, 0.52], [-0.43, 0.09, 0.74]][rel];
    const [a, b, s] = spot;
    const z = [20, 18, 16, 14, 15, 17][rel];
    // Upright screens turn the arrangement on its side, so it reads top to bottom.
    return upright ? { x: b * 0.9, y: a - 0.09, s, dim: 0, z } : { x: a - 0.09, y: b, s, dim: 0, z };
  },
};
for (const section of $$('.show')) {
  const deck = $('.deck', section), cards = $$('.card', deck), buttons = $$('.controls button', section);
  const n = cards.length, form = forms[deck.dataset.form];
  let active = -1, seen = false, timer;

  const preview = () => {
    clearTimeout(timer);
    cards.forEach((c, i) => { if (i !== active || !seen) $('video', c)?.pause(); });
    if (calm || saveData || !seen) return;
    // Wait until the movement has settled before starting a video.
    timer = setTimeout(() => {
      const v = $('video', cards[active]);
      if (!v) return;
      if (!v.src) { v.src = v.dataset.src; v.onplaying = () => v.classList.add('on'); }
      v.play().catch(() => {});
    }, 500);
  };
  const arrange = () => {
    const pad = parseFloat(getComputedStyle(deck).paddingLeft);
    const room = (deck.clientWidth - 2 * pad) / cards[0].offsetWidth;
    const upright = innerHeight >= innerWidth;
    cards.forEach((c, i) => {
      const { x, y, s, dim, z, wall, side } = form((i - active + n) % n, n, room, upright);
      if (wall) {
        // A card that wraps from one end to the other does so out of sight, without flying across.
        c.classList.toggle('jump', Math.abs(side - (c.side ?? side)) > 1 && Math.abs(side) > 2);
        c.side = side;
      }
      c.style.transform = wall ?? `translate(${(x * 100 - 50).toFixed(2)}%, ${(y * 100 - 50).toFixed(2)}%) scale(${s.toFixed(3)})`;
      c.style.zIndex = z;
      c.style.setProperty('--dim', dim);
    });
  };
  const go = (i) => {
    i = (i + n) % n;
    if (i === active) return;
    active = i;
    cards.forEach((c, k) => c.classList.toggle('open', k === i));
    $('.cap b', section).textContent = cards[i].title;
    $('.cap span', section).textContent = cards[i].dataset.time;
    if (cards[i].dataset.ground) section.style.backgroundColor = cards[i].dataset.ground;
    arrange();
    preview();
  };
  go(deck.dataset.form === 'layers' ? 4 : 0);
  buttons.forEach((b) => (b.onclick = () => go(active + Number(b.dataset.dir))));

  let x0 = null, moved = false, rest = 0;
  deck.addEventListener('pointerdown', (e) => { x0 = e.clientX; moved = false; });
  addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const d = e.clientX - x0;
    x0 = null;
    if (Math.abs(d) > 40) { moved = true; go(active + (d < 0 ? 1 : -1)); }
  });
  addEventListener('pointercancel', () => { x0 = null; });
  deck.addEventListener('dragstart', (e) => e.preventDefault());
  deck.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (e.timeStamp < rest || Math.abs(e.deltaX) < 12) return;
    rest = e.timeStamp + 500;
    go(active + Math.sign(e.deltaX));
  }, { passive: false });
  cards.forEach((c, i) => {
    c.addEventListener('focus', () => c.matches(':focus-visible') && go(i));
    // A piece at the back comes forward first; the front one opens full screen.
    c.addEventListener('click', (e) => {
      if (moved || i !== active) { e.preventDefault(); e.stopPropagation(); if (!moved) go(i); }
      moved = false;
    });
  });
  new ResizeObserver(arrange).observe(deck);
  inView(deck, () => { seen = true; preview(); return () => { seen = false; preview(); }; }, { amount: 0.4 });
}

/* Showreel: a small working edit. The playhead tracks real clip time and can be dragged. */
{
  const shots = $$('.shot'), clips = $$('.clip'), track = $('.track'), head = $('.head-line');
  const play = $('#play'), clock = $('#time'), title = $('.now-title'), kind = $('.now-kind');
  const secs = shots.map((s) => +s.dataset.secs);
  const total = secs.reduce((a, b) => a + b, 0);
  const starts = secs.map((_, i) => secs.slice(0, i).reduce((a, b) => a + b, 0));
  let now = 0, t = 0, run = null, wanted = !calm && !saveData, visible = true, dragging = false, turn = 0;

  const two = (n) => String(n).padStart(2, '0');
  const put = (at) => {
    t = at;
    // Hours, minutes, seconds, frames at 24 frames a second.
    clock.textContent = `00:00:${two(Math.floor(at))}:${two(Math.floor((at % 1) * 24))}`;
  };
  const place = (at) => `translateX(${(at / total) * 100}%)`;
  const load = (i) => {
    const v = $('video', shots[i % shots.length]);
    if (v && !v.src) {
      v.src = v.dataset.reel;
      v.preload = 'auto';
      v.addEventListener('playing', () => v.classList.add('on'));
      v.addEventListener('seeked', () => v.classList.add('on'));
    }
    return v;
  };
  const face = (i, wipe) => {
    const last = now;
    now = i;
    shots.forEach((s, n) => {
      s.classList.toggle('on', n === now);
      s.classList.toggle('was', wipe && n === last && last !== now);
      if (n !== now) $('video', s)?.pause();
    });
    clips.forEach((c, n) => (n === now ? c.setAttribute('aria-current', 'true') : c.removeAttribute('aria-current')));
    title.textContent = shots[now].dataset.title;
    kind.textContent = shots[now].dataset.kind;
    if (wipe && !calm && last !== now) shots[now].animate({ clipPath: ['inset(100% 0 0 0)', 'inset(0)'] }, { duration: 550, easing: 'cubic-bezier(.7,0,.2,1)' });
  };
  const count = () => {
    if (run?.playState !== 'running') return;
    put(Math.min(starts[now] + secs[now], run.from + run.currentTime / 1000));
    requestAnimationFrame(count);
  };
  // Show clip i from a point inside it, and carry on playing if the reel is running.
  async function cut(i, offset = 0, wipe = true) {
    const mine = ++turn;
    i = (i + shots.length) % shots.length;
    run?.cancel();
    face(i, wipe);
    const from = starts[i] + offset;
    head.style.transform = place(from);
    put(from);
    const video = wanted || offset ? load(i) : null;
    if (video) video.currentTime = offset;
    if (!wanted || !visible || dragging) return;
    if (video) {
      // Hold on the still until the clip can play, but never stall the reel.
      await Promise.race([video.play().catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
      if (mine !== turn) return;
    }
    load(i + 1);
    run = head.animate({ transform: [place(from), place(starts[i] + secs[i])] }, { duration: (secs[i] - offset) * 1000, fill: 'forwards' });
    run.from = from;
    run.onfinish = () => mine === turn && cut(i + 1);
    requestAnimationFrame(count);
  }
  const seek = (at, wipe = false) => {
    at = Math.max(0, Math.min(total - 0.05, at));
    let i = starts.length - 1;
    while (starts[i] > at) i--;
    cut(i, at - starts[i], wipe);
  };
  const hold = () => {
    turn++;
    run?.cancel();
    head.style.transform = place(t);
    $('video', shots[now])?.pause();
  };
  const label = () => {
    play.classList.toggle('playing', wanted);
    play.setAttribute('aria-label', wanted ? 'Pause showreel' : 'Play showreel');
  };
  play.onclick = () => { wanted = !wanted; label(); wanted ? seek(t) : hold(); };
  $('#back').onclick = () => cut(now - 1);
  $('#fwd').onclick = () => cut(now + 1);

  // Click or drag anywhere on the timeline to scrub.
  const timeAt = (e) => { const r = track.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * total; };
  track.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    dragging = true;
    track.setPointerCapture(e.pointerId);
    track.classList.add('drag');
    seek(timeAt(e));
  });
  let next = null;
  track.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    if (next === null) requestAnimationFrame(() => { if (dragging) seek(next); next = null; });
    next = timeAt(e);
  });
  const drop = () => {
    if (!dragging) return;
    dragging = false;
    track.classList.remove('drag');
    seek(t);
  };
  track.addEventListener('pointerup', drop);
  track.addEventListener('pointercancel', drop);
  // Keyboard users step through the clips themselves.
  clips.forEach((c, i) => c.addEventListener('click', (e) => e.detail === 0 && cut(i)));

  $('.monitor').onclick = () => {
    const item = $(`[data-group][href="${shots[now].dataset.open}"]`);
    if (item) openViewer(item, $('.monitor'));
  };
  if (!calm) {
    const ease = [0.7, 0, 0.2, 1];
    $$('h1 i').forEach((el, i) => animate(el, { transform: ['translateY(105%)', 'none'] }, { duration: 1, delay: 0.1 + i * 0.1, ease }));
    animate($('.sail img'), { transform: ['translateY(100%)', 'none'] }, { duration: 1.2, delay: 0.25, ease });
    animate($('.monitor'), { clipPath: ['inset(100% 0 0 0)', 'inset(0% 0 0 0)'] }, { duration: 1.1, ease });
    $$('.clip, .sound').forEach((c, i) => animate(c, { clipPath: ['inset(0 100% 0 0)', 'inset(0 0% 0 0)'] }, { duration: 0.6, delay: 0.4 + i * 0.05, ease }));
  }
  label();
  inView($('.hero'), () => {
    visible = true;
    seek(t);
    return () => { visible = false; hold(); };
  }, { amount: 0.2 });
}

/* Media wipes open like an edit transition; text simply fades. Once each. */
if (!calm) {
  const reveal = (els, frames, step, duration) => {
    const count = new Map();
    els.forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      const row = el.closest('.row') ?? el.parentElement;
      const i = count.get(row) ?? 0;
      count.set(row, i + 1);
      for (const k in frames) el.style[k] = frames[k][0];
      inView(el.parentElement, () => { animate(el, frames, { duration, delay: i * step, ease: [0.7, 0, 0.2, 1] }); }, { amount: 0.1 });
    });
  };
  reveal($$('.pair .tile'), { clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0% 0)'] }, 0.06, 0.9);
  reveal($$('.closing img'), { transform: ['translateY(60%)', 'none'] }, 0, 1.1);
  reveal($$('.lead, .copy p, .school li, .mail, .tel, figcaption'), { opacity: [0, 1] }, 0.08, 0.7);
}

/* Viewer: every piece is sized from the live screen height (dvh) */
const box = $('#box'), view = $('.view', box);
let set = [], at = 0, opener;
// Full height when there is room beside the piece for its caption; otherwise leave a bar for it.
const fit = () => set[at] && box.classList.toggle('tight', (innerWidth - innerHeight * set[at].dataset.ar) / 2 < 240);
addEventListener('resize', fit);
function show(i, dir = 0, from) {
  at = (i + set.length) % set.length;
  const item = set[at], isVideo = 'video' in item.dataset;
  const el = document.createElement(isVideo ? 'video' : 'img');
  if (isVideo) Object.assign(el, { controls: true, autoplay: true, playsInline: true, loop: true, poster: $('img', item).currentSrc });
  else el.alt = item.title;
  el.src = item.href;
  el.style.setProperty('--ar', item.dataset.ar);
  fit();
  $('video', view)?.pause();
  view.replaceChildren(el);
  $('.note b', box).textContent = item.title;
  $('.note span', box).textContent = `${item.dataset.kind}, ${at + 1} of ${set.length}`;
  if (calm) return;
  let start = `translateX(${dir * 60}px)`;
  if (from) {
    // Grow out of the piece that was clicked.
    const a = from.getBoundingClientRect(), b = el.getBoundingClientRect();
    start = `translate(${a.x + a.width / 2 - b.x - b.width / 2}px, ${a.y + a.height / 2 - b.y - b.height / 2}px) scale(${a.height / b.height})`;
  }
  animate(el, { opacity: [0, 1], transform: [start, 'none'] }, { duration: from ? 0.5 : 0.35, ease: out });
}
function openViewer(item, from = item) {
  opener = from;
  set = $$(`[data-group="${item.dataset.group}"]`);
  box.showModal();
  lock(true);
  history.pushState({ box: true }, '');
  show(set.indexOf(item), 0, from);
}
document.addEventListener('click', (e) => {
  const item = e.target.closest('[data-group]');
  if (!item || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  openViewer(item);
});
// The phone's back button closes the viewer instead of leaving the site.
addEventListener('popstate', () => box.open && box.close());
box.addEventListener('close', () => {
  $('video', view)?.pause();
  view.replaceChildren();
  lock(false);
  if (history.state?.box) history.back();
  opener?.focus({ preventScroll: true });
});
$('.x', box).onclick = () => box.close();
$('.prev', box).onclick = () => show(at - 1, -1);
$('.next', box).onclick = () => show(at + 1, 1);
view.addEventListener('click', (e) => e.target === view && box.close());
box.addEventListener('keydown', (e) => {
  if (e.target.tagName === "VIDEO") return;
  if (e.key === 'ArrowLeft') show(at - 1, -1);
  if (e.key === 'ArrowRight') show(at + 1, 1);
});
let x0 = null;
view.addEventListener('touchstart', (e) => (x0 = e.touches.length === 1 ? e.touches[0].clientX : null), { passive: true });
view.addEventListener('touchend', (e) => {
  if (x0 === null) return;
  const d = e.changedTouches[0].clientX - x0;
  if (Math.abs(d) > 60) show(at + (d < 0 ? 1 : -1), d < 0 ? 1 : -1);
});

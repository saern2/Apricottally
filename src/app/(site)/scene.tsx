"use client";

import { useEffect, useRef, useState } from "react";

/** Made by docs/design/render/pack.py. Points are pixels in the full picture. */
type Point = [number, number];
type Thing = { grow: 0 | 1; at: Point; size: Point; from: Point; base: Point[]; wins: Point[][] };
type Scene = { w: number; h: number; far: [Point, Point]; things: Thing[] };

const alt = "Apartment buildings and houses with lit windows standing on the pages of an open trust account ledger at dusk";
const phone = "(max-width:820px)", calm = "(prefers-reduced-motion:reduce)";
const LENGTH = 4.2; // seconds; under 5, so no pause button is needed
const between = (n: number) => Math.min(1, Math.max(0, n));
const slow = (n: number) => 1 - (1 - n) ** 3;
const spring = (n: number) => 1 + 2.4 * (n - 1) ** 3 + 1.4 * (n - 1) ** 2;
/** The same "random" order on every visit. */
const shuffle = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5; return x - Math.floor(x); };

/** Unpacked away from the page's main work, so scrolling and tapping stay quick. */
async function picture(src: string) {
  const r = await fetch(src);
  if (!r.ok) throw new Error(String(r.status));
  return createImageBitmap(await r.blob());
}
async function load(view: string) {
  const [scene, ledger, parts] = await Promise.all([
    fetch(`/img/scene/${view}.json`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Scene>; }),
    picture(`/img/scene/${view}-ledger.webp`), picture(`/img/scene/${view}-parts.webp`),
  ]);
  return { scene, ledger, parts };
}

/** Draws one moment. `t` is seconds into the opening; `lean` (-1 to 1) moves the viewpoint sideways. */
function draw(c: CanvasRenderingContext2D, { scene, ledger, parts }: Awaited<ReturnType<typeof load>>, empty: HTMLImageElement, t: number, lean: number) {
  const { w, h, far: [a, b], things } = scene, scale = c.canvas.width / w;
  const tilt = (b[1] - a[1]) / (b[0] - a[0]), edge = (x: number) => a[1] + (x - a[0]) * tilt;
  // Moving sideways slides each point on the table by its distance below the far edge. Near things move most.
  const pull = lean * 0.05, rest = pull * h * 0.3;
  const slide = (x: number, y: number) => pull * (y - edge(x)) - rest;
  const layer = (img: CanvasImageSource, alpha: number) => {
    c.globalAlpha = alpha;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.drawImage(img, 0, 0, w, h);
    if (!pull) return;
    for (const table of [false, true]) {
      c.save();
      c.beginPath();
      const y = table ? h : 0;
      c.moveTo(0, edge(0)); c.lineTo(w, edge(w)); c.lineTo(w, y); c.lineTo(0, y); c.clip();
      if (table) c.transform(1 - pull * tilt, 0, pull, 1, -rest - pull * edge(0), 0);
      else c.translate(-rest, 0);
      c.drawImage(img, 0, 0, w, h);
      c.restore();
    }
  };
  const shade = between((t - 0.85) / 1.5) ** 1.5; // shadows follow the buildings, never lead them
  if (shade < 1) layer(empty, 1);
  if (shade > 0) layer(ledger, shade);
  c.globalAlpha = 1;
  let tall = 0, small = 0, pane = 0;
  for (const { grow, at, size, from, base, wins } of things) {
    const start = grow ? 1.15 + small++ * 0.045 : 0.1 + tall++ * 0.13;
    const n = between((t - start) / (grow ? 0.55 : 1.25));
    pane += wins.length;
    if (!n) continue;
    const foot: Point = [base.reduce((s, p) => s + p[0], 0) / base.length, base.reduce((s, p) => s + p[1], 0) / base.length];
    c.save();
    c.setTransform(scale, 0, 0, scale, scale * slide(...foot), 0);
    if (grow) {
      const s = spring(n);
      c.translate(foot[0], foot[1]); c.scale(s, s); c.translate(-foot[0], -foot[1]);
    } else if (n < 1) {
      // Hide whatever is still "inside" the page: only the area above the footprint shows.
      const order = [...base].sort((p, q) => p[0] - q[0]), [left, right] = [order[0], order[3]];
      const front = order.slice(1, 3).filter((p) => p[1] > left[1] + ((right[1] - left[1]) * (p[0] - left[0])) / (right[0] - left[0]));
      c.beginPath();
      c.moveTo(at[0], 0); c.lineTo(at[0], left[1] + 4);
      for (const p of [left, ...front, right]) c.lineTo(p[0], p[1] + 4);
      c.lineTo(at[0] + size[0], right[1] + 4); c.lineTo(at[0] + size[0], 0);
      c.clip();
      c.translate(0, (1 - slow(n)) * (size[1] + 8));
    }
    c.drawImage(parts, from[0], from[1], size[0], size[1], at[0], at[1], size[0], size[1]);
    wins.forEach((q, i) => {
      const on = between((t - 1.7 - shuffle(pane + i * 3) * 2.2) / 0.28);
      if (on === 1) return;
      c.globalAlpha = 0.96 * (1 - on);
      c.fillStyle = "#0a1a35";
      c.beginPath();
      // A little larger than the glass, so no glow shows around the edge.
      const mx = (q[0][0] + q[2][0]) / 2, my = (q[0][1] + q[2][1]) / 2;
      q.forEach((p) => c.lineTo(mx + (p[0] - mx) * 1.12 + Math.sign(p[0] - mx) * 0.8, my + (p[1] - my) * 1.05));
      c.fill();
    });
    c.restore();
  }
}

/** The 3D scene. Buildings rise from the ledger, windows light up, then the view follows the mouse and the scroll. */
export function HeroScene() {
  const canvas = useRef<HTMLCanvasElement>(null), empty = useRef<HTMLImageElement>(null);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const small = matchMedia(phone), quiet = matchMedia(calm), mouse = matchMedia("(hover:hover) and (pointer:fine)");
    const el = canvas.current!, c = el.getContext("2d");
    const thrifty = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    let art: Awaited<ReturnType<typeof load>> | null = null, frame = 0, before = 0, t = 0, lean = 0, side = 0, seen = false, turn = 0;

    const goal = () => (small.matches || !mouse.matches ? 0 : Math.max(-1, Math.min(1, side - (scrollY / innerHeight) * 0.8)));
    const step = (now: number) => {
      frame = 0;
      if (!art || !c || !seen || quiet.matches) return;
      const gap = before ? Math.min(0.05, (now - before) / 1000) : 0;
      before = now;
      t = Math.min(LENGTH, t + gap);
      const to = t < LENGTH ? 0 : goal();
      lean += (to - lean) * (1 - Math.exp(-gap * 4));
      if (Math.abs(to - lean) < 0.002) lean = to;
      draw(c, art, empty.current!, t, lean);
      el.style.opacity = "1";
      if (t < LENGTH || lean !== to) frame = requestAnimationFrame(step); else before = 0;
    };
    const wake = () => { if (!frame && art) frame = requestAnimationFrame(step); };
    const fit = () => {
      if (!art) return;
      const box = el.getBoundingClientRect(), { w, h } = art.scene;
      const width = Math.round(w * Math.min(1, Math.max(box.width / w, box.height / h) * Math.min(2, devicePixelRatio)));
      if (width && el.width !== width) { el.width = width; el.height = Math.round((width * h) / w); }
      wake();
    };
    const begin = async () => {
      const mine = ++turn;
      art = null;
      el.style.opacity = "0";
      if (quiet.matches) return;
      if (!c || thrifty) return setStill(true);
      try {
        const [next] = await Promise.all([load(small.matches ? "tall" : "wide"), empty.current!.decode().catch(() => {})]);
        if (mine !== turn) return;
        art = next;
        fit();
      } catch {
        if (mine === turn) setStill(true);
      }
    };
    const point = (e: PointerEvent) => { side = (e.clientX / innerWidth) * 2 - 1; if (t >= LENGTH) wake(); };
    const scroll = () => { if (t >= LENGTH && !small.matches) wake(); };
    // On a phone the scene starts below the headline, so the opening waits until the buildings are on screen.
    const watch = new IntersectionObserver((list) => { const x = list[list.length - 1]; seen = x.isIntersecting && (t > 0 || x.intersectionRatio >= 0.65 || x.intersectionRect.height > innerHeight * 0.65); if (seen) wake(); }, { threshold: [0, 0.2, 0.35, 0.5, 0.65] });
    watch.observe(el);
    begin();
    small.addEventListener("change", begin);
    quiet.addEventListener("change", begin);
    addEventListener("resize", fit);
    addEventListener("pointermove", point, { passive: true });
    addEventListener("scroll", scroll, { passive: true });
    return () => {
      turn++;
      cancelAnimationFrame(frame);
      watch.disconnect();
      small.removeEventListener("change", begin);
      quiet.removeEventListener("change", begin);
      removeEventListener("resize", fit);
      removeEventListener("pointermove", point);
      removeEventListener("scroll", scroll);
    };
  }, []);

  const tall = "/img/hero-tall-s.webp 780w, /img/hero-tall.webp 1080w";
  return (
    <div className="scene">
      <picture>
        <source media={still ? phone : `${phone} and ${calm}`} srcSet={tall} sizes="100vw" width={1080} height={1440} />
        <source media={still ? "all" : calm} srcSet="/img/hero-wide.webp" width={2560} height={1440} />
        <source media={phone} srcSet="/img/scene/tall-empty.webp" width={1080} height={1440} />
        <img ref={empty} src="/img/scene/wide-empty.webp" width={2560} height={1440} fetchPriority="high" alt={alt} />
      </picture>
      <canvas ref={canvas} aria-hidden="true" width={2} height={1} />
      <noscript><picture><source media={phone} srcSet={tall} sizes="100vw" width={1080} height={1440} /><img src="/img/hero-wide.webp" width={2560} height={1440} alt="" /></picture></noscript>
    </div>
  );
}

// Picks which encode of a project's demo video to stream, and keeps a
// running estimate of the visitor's bandwidth to pick it with.
//
// Every project ships a small "ladder" of encodes (see mediaManifest.ts):
// one per aspect ratio (16:9 for desktop windows, 9:16 for phones, plus
// whatever else that project was rendered at) × up to three resolutions
// (1080p / 720p / 540p). Choosing one is three questions, in order:
//
//   1. Shape — the aspect closest to the stage's own box, so object-fit:
//      cover crops as little of the frame as possible (compared in log
//      space, so 16:9-vs-4:3 and 9:16-vs-3:4 are judged symmetrically).
//   2. Sharpness — the smallest rung that still covers the stage's
//      *physical* pixels (CSS size × devicePixelRatio) without visible
//      upscaling. A 760px window on a 1× screen is fully served by 540p;
//      the same window on a Retina screen, or the window in fill-screen
//      mode, earns 1080p.
//   3. Bandwidth — step back down while the rung's bitrate (with headroom)
//      exceeds what the connection has shown it can sustain, so playback
//      doesn't stall. saveData always takes the smallest rung.
//
// No HLS/DASH: for four ~1-minute promos, progressive MP4s (all encoded
// faststart, 2s keyframes so a mid-play quality swap can resume at the
// same timestamp) plus this picker are far simpler to host and just as
// effective.
import { MEDIA_MANIFEST, type AspectKey, type MediaVariant, type ProjectMedia } from './mediaManifest';

export type { AspectKey, MediaVariant, ProjectMedia };
export { MEDIA_MANIFEST };

export interface Box {
  w: number;
  h: number;
}

export const ASPECT_RATIOS: Record<AspectKey, number> = {
  '16x9': 16 / 9,
  '4x3': 4 / 3,
  '9x16': 9 / 16,
};

// A rung counts as sharp when each of its pixels covers at most this many
// physical screen pixels (per axis) once object-fit: cover'd into the box.
const SHARP_ENOUGH = 1.2;
// A rung is only picked when the estimate exceeds its average bitrate by
// this factor — CRF encodes spike above their average on busy scenes.
export const BANDWIDTH_HEADROOM = 1.4;

const logDistance = (a: number, b: number) => Math.abs(Math.log(a / b));
const pixels = (v: MediaVariant) => v.width * v.height;

export interface PickContext {
  box: Box;
  dpr: number;
  /** Sustained-throughput estimate in kbit/s, or null when unknown (no cap). */
  kbps: number | null;
  saveData: boolean;
  /** srcs that already failed to load for this project. */
  exclude?: ReadonlySet<string>;
}

export function pickVariant(media: ProjectMedia, ctx: PickContext): MediaVariant | null {
  const pool = media.variants.filter((v) => !ctx.exclude?.has(v.src));
  if (pool.length === 0) return null;

  const boxAspect = ctx.box.w / Math.max(1, ctx.box.h);
  let aspect = pool[0].aspect;
  let best = Infinity;
  for (const v of pool) {
    const d = logDistance(ASPECT_RATIOS[v.aspect], boxAspect);
    if (d < best - 1e-6) {
      best = d;
      aspect = v.aspect;
    }
  }

  const rungs = pool.filter((v) => v.aspect === aspect).sort((a, b) => pixels(a) - pixels(b));
  if (ctx.saveData) return rungs[0];

  const magnification = (v: MediaVariant) => Math.max(ctx.box.w / v.width, ctx.box.h / v.height) * ctx.dpr;
  let i = rungs.findIndex((v) => magnification(v) <= SHARP_ENOUGH);
  if (i === -1) i = rungs.length - 1;
  if (ctx.kbps != null) {
    while (i > 0 && rungs[i].kbps * BANDWIDTH_HEADROOM > ctx.kbps) i--;
  }
  return rungs[i];
}

/** Largest rung of the aspect that best fits the box — what the bandwidth probe samples. */
export function largestForBox(media: ProjectMedia, box: Box): MediaVariant | null {
  const fit = pickVariant(media, { box, dpr: 1, kbps: null, saveData: false });
  if (!fit) return null;
  return media.variants.filter((v) => v.aspect === fit.aspect).sort((a, b) => pixels(b) - pixels(a))[0] ?? fit;
}

export function posterFor(media: ProjectMedia, aspect: AspectKey | undefined): string | undefined {
  if (aspect && media.posters[aspect]) return media.posters[aspect];
  return media.posters['16x9'] ?? Object.values(media.posters)[0];
}

/** "1080p", "720p"… — the short edge, which is what people mean for portrait video too. */
export function variantLabel(v: MediaVariant): string {
  return `${Math.min(v.width, v.height)}p`;
}

export function formatKbps(kbps: number): string {
  return kbps >= 1000 ? `${(kbps / 1000).toFixed(kbps >= 10000 ? 0 : 1)} Mbps` : `${Math.round(kbps)} kbps`;
}

// ---------------------------------------------------------------------------
// Bandwidth estimate — module-level (shared by every mount, so reopening the
// window doesn't re-probe) and mirrored to sessionStorage (so a reload
// within the visit doesn't either). Subscribable, so the stage re-picks
// encodes when a stall forces the estimate down mid-session.
// ---------------------------------------------------------------------------

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
}

export function connectionHints(): { saveData: boolean; slow: boolean; downlinkKbps: number | null } {
  const c = (typeof navigator !== 'undefined' ? (navigator as Navigator & { connection?: NetworkInformationLike }).connection : undefined) ?? {};
  const slow = c.effectiveType === 'slow-2g' || c.effectiveType === '2g';
  return {
    saveData: Boolean(c.saveData),
    slow,
    downlinkKbps: typeof c.downlink === 'number' && c.downlink > 0 ? c.downlink * 1000 : null,
  };
}

const BW_STORAGE_KEY = 'portfolio:projectsBandwidth';
// How long a measurement stays trusted before the next open re-probes —
// long enough to skip the probe on quick reopens, short enough that moving
// from café Wi-Fi to home fibre gets noticed.
const BW_FRESH_MS = 10 * 60 * 1000;

interface BandwidthSample {
  kbps: number;
  at: number;
}

function readStored(): BandwidthSample | null {
  try {
    const raw = sessionStorage.getItem(BW_STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as BandwidthSample;
    return typeof s?.kbps === 'number' && typeof s?.at === 'number' && s.kbps > 0 ? s : null;
  } catch {
    return null;
  }
}

let sample: BandwidthSample | null = typeof window === 'undefined' ? null : readStored();
const listeners = new Set<() => void>();

function commit(next: BandwidthSample) {
  sample = next;
  try {
    sessionStorage.setItem(BW_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // storage disabled — module state still covers this visit
  }
  listeners.forEach((l) => l());
}

export function subscribeBandwidth(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Current estimate in kbit/s; falls back to the browser's own downlink hint. */
export function getBandwidthKbps(): number | null {
  if (sample) return sample.kbps;
  return connectionHints().downlinkKbps;
}

export function isBandwidthFresh(): boolean {
  return sample !== null && Date.now() - sample.at < BW_FRESH_MS;
}

export function recordBandwidth(kbps: number) {
  if (!Number.isFinite(kbps) || kbps <= 0) return;
  commit({ kbps, at: Date.now() });
}

/** Lowers the estimate (never raises it) — called when playback actually stalls. */
export function capBandwidth(kbps: number) {
  const current = getBandwidthKbps();
  if (current !== null && current <= kbps) return;
  commit({ kbps, at: Date.now() });
}

const sleep = (ms: number) => new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), ms));

/**
 * Measures real throughput to the video host by streaming the first part of
 * an actual demo file (a Range request, bypassing the HTTP cache) for at
 * most `maxMs` after the response starts, then cancelling. Time-boxed
 * rather than size-boxed so a slow connection costs the same ~1.5s as a
 * fast one instead of hanging the loader. Latency before the first byte is
 * excluded, so a far-away CDN edge isn't mistaken for a thin pipe.
 *
 * Resolves kbit/s, or null if the probe itself couldn't run (offline,
 * blocked, aborted by the caller).
 */
export async function probeBandwidth(url: string, signal?: AbortSignal, maxBytes = 1024 * 1024, maxMs = 1500): Promise<number | null> {
  const ctrl = new AbortController();
  const forward = () => ctrl.abort();
  signal?.addEventListener('abort', forward);
  let headersTimedOut = false;
  const headerTimer = setTimeout(() => {
    headersTimedOut = true;
    ctrl.abort();
  }, 4000);
  try {
    const res = await fetch(url, { headers: { Range: `bytes=0-${maxBytes - 1}` }, cache: 'no-store', signal: ctrl.signal });
    clearTimeout(headerTimer);
    if (!res.ok || !res.body) return null;
    const reader = res.body.getReader();
    const t0 = performance.now();
    let bytes = 0;
    for (;;) {
      const remaining = maxMs - (performance.now() - t0);
      if (bytes >= maxBytes || remaining <= 0) break;
      const r = await Promise.race([reader.read(), sleep(remaining)]);
      if (r === 'timeout' || r.done) break;
      bytes += r.value.byteLength;
    }
    const elapsed = Math.max(1, performance.now() - t0);
    reader.cancel().catch(() => {});
    ctrl.abort();
    // bits per millisecond == kbit/s. Floor at 64 so "nothing arrived in
    // 1.5s" still reads as a (very) slow link rather than zero.
    return Math.max(64, (bytes * 8) / elapsed);
  } catch {
    // A response that never even started within 4s is itself the answer.
    return headersTimedOut && !signal?.aborted ? 64 : null;
  } finally {
    clearTimeout(headerTimer);
    signal?.removeEventListener('abort', forward);
  }
}

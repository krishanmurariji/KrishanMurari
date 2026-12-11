// The Projects window's showcase: every project is a full-bleed card — its
// demo video filling the whole window, with the project's name on top, its
// languages as a column of badges down the right edge, and Fork/Live pills
// bottom-left. Cards sit side by side on a horizontal track: swipe/drag (or
// trackpad-swipe, arrow keys, the ‹ › buttons) to move between them, tap to
// pause/play, and when a video ends the next card slides in — looping
// forever.
//
// Loading strategy (see media.ts for how an encode is chosen):
//   • Only three cards are ever mounted: previous, current, next — keyed by
//     project, so when the track advances, the card that was "next" (whose
//     <video> has already been buffering) *becomes* current without
//     remounting, and plays instantly.
//   • The current video always preloads; the next one starts preloading
//     only once the current one is healthy (browser reports it can play
//     through, or 12s+ is buffered ahead), so the two never fight over a
//     thin connection. The previous one keeps whatever it already had.
//   • A real stall (not the initial load) twice in 30s, or one lasting
//     2.5s, lowers the bandwidth estimate; the picker then steps the
//     current video down a rung and resumes it at the same timestamp, and
//     every later card starts on the lower rung too.
//   • A failed encode falls back to the next-best one, resuming at the same
//     timestamp; a project with no playable encode shows its poster and
//     moves on after a few seconds. No failure is final: most are the
//     network, so failed cards are retried when the connection returns.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react';
import { flushSync } from 'react-dom';
import { ArrowUpRight, ChevronLeft, ChevronRight, GitFork, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { Project, ProjectLanguage } from '../../../lib/github-projects';
import { loadNumber } from '../../../lib/storage';
import {
  BANDWIDTH_HEADROOM,
  capBandwidth,
  connectionHints,
  getBandwidthKbps,
  pickVariant,
  posterFor,
  subscribeBandwidth,
  type Box,
  type MediaVariant,
  type ProjectMedia,
} from './media';
import { LANGUAGE_ICON_PATHS } from './languageIcons';

export interface ShowcaseProject extends Project {
  media: ProjectMedia;
}

export interface StageLoadState {
  /** 0–1: how much of the loader's buffer target the first video has. */
  progress: number;
  variant: MediaVariant | null;
  ready: boolean;
}

const SLIDE_MS = 420;
const SLIDE_EASE = 'cubic-bezier(0.22, 0.8, 0.24, 1)';
// Buffered-ahead seconds the loader waits for before revealing the stage
// (or the browser's own "can play through" verdict, whichever comes first).
const LOADER_BUFFER_TARGET_S = 6;
// Buffered-ahead seconds after which the current video is considered safe
// enough to let the next one start preloading alongside it.
const HEALTHY_AHEAD_S = 12;
const DEEP_CUSHION_S = 30;
// Bandwidth must exceed the current stream's bitrate by this much before
// the next video is allowed to share the connection early.
const ROOMY_FACTOR = 2.5;
const STALL_LONG_MS = 2500;
const STALL_REPEAT_WINDOW_MS = 30000;
const FAILED_ADVANCE_MS = 4000;
// An outage longer than the browser's own retries (~30s in Chrome) fails
// every encode of every card it touches. A failed card is retried when it
// comes round again this long after failing, and as soon as the browser
// reports it is back online.
const RETRY_AFTER_MS = 10000;
// When every card has failed, advancing is pointless: stay put and retry
// the one on screen at this interval instead.
const RETRY_STUCK_MS = 6000;

// Session-scoped preferences — survive closing/reopening the window (which
// unmounts this component) but not a reload.
let soundOnThisSession = false;
let swipeHintShown = false;

function bufferedAhead(el: HTMLVideoElement): number {
  const t = el.currentTime;
  const ranges = el.buffered;
  for (let i = 0; i < ranges.length; i++) {
    if (ranges.start(i) <= t + 0.25 && ranges.end(i) >= t) return ranges.end(i) - t;
  }
  return 0;
}

/**
 * Whether the current video is safe enough that the next one may start
 * preloading alongside it. On a connection with plenty of room for both
 * streams, "can play through" (or 12s buffered) is enough. On a thin one,
 * the current video keeps the whole pipe until it's fully buffered (or has
 * a deep 30s cushion) — splitting 1.5 Mbps between two streams would make
 * the one being watched stall.
 */
function isHealthy(el: HTMLVideoElement | undefined, variant: MediaVariant | null | undefined, kbps: number | null): boolean {
  if (!el) return false;
  const ahead = bufferedAhead(el);
  const d = el.duration;
  if ((Number.isFinite(d) && d > 0 && el.currentTime + ahead >= d - 0.5) || ahead >= DEEP_CUSHION_S) return true;
  const roomy = kbps === null || !variant || kbps >= variant.kbps * ROOMY_FACTOR;
  return roomy && (el.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA || ahead >= HEALTHY_AHEAD_S);
}

const mod = (i: number, n: number) => ((i % n) + n) % n;

export default function ProjectStage({
  projects,
  box,
  active,
  initialIndex,
  reducedMotion,
  onIndexChange,
  onLoadState,
}: {
  projects: ShowcaseProject[];
  box: Box;
  /** False while the loader still covers the stage — buffer, but don't show/advance. */
  active: boolean;
  initialIndex: number;
  reducedMotion: boolean;
  onIndexChange?: (index: number) => void;
  onLoadState?: (state: StageLoadState) => void;
}) {
  const n = projects.length;
  const [index, setIndex] = useState(() => mod(initialIndex, Math.max(n, 1)));
  const current = projects[mod(index, n)];
  const currentKeyRef = useRef(current.key);
  currentKeyRef.current = current.key;
  const indexRef = useRef(index);
  indexRef.current = index;

  // Reduced motion: never start a video on its own — wait for a tap.
  const [userStarted, setUserStarted] = useState(!reducedMotion);
  const [userPaused, setUserPaused] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [soundOn, setSoundOn] = useState(soundOnThisSession);
  const [docHidden, setDocHidden] = useState(() => typeof document !== 'undefined' && document.visibilityState === 'hidden');
  const [nextAllowed, setNextAllowed] = useState(false);
  // key → when it failed (performance.now()).
  const [failed, setFailed] = useState<Record<string, number>>({});
  const failedRef = useRef(failed);
  failedRef.current = failed;
  // n === 2 only: which side the one other card peeks in from.
  const [peekSide, setPeekSide] = useState<1 | -1>(1);
  const peekSideRef = useRef(peekSide);
  peekSideRef.current = peekSide;
  const [showSwipeHint, setShowSwipeHint] = useState(false);

  const kbps = useSyncExternalStore(subscribeBandwidth, getBandwidthKbps, () => null);
  const kbpsRef = useRef(kbps);
  kbpsRef.current = kbps;
  const saveData = useMemo(() => connectionHints().saveData, []);
  const dpr = typeof window === 'undefined' ? 1 : Math.min(window.devicePixelRatio || 1, 3);

  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const videoEls = useRef(new Map<string, HTMLVideoElement>());
  const refCallbacks = useRef(new Map<string, (el: HTMLVideoElement | null) => void>());
  const excluded = useRef(new Map<string, Set<string>>());
  const pendingSeek = useRef(new Map<string, number>());
  const animatingRef = useRef(false);

  const videoRef = useCallback((key: string) => {
    let cb = refCallbacks.current.get(key);
    if (!cb) {
      cb = (el) => {
        if (el) videoEls.current.set(key, el);
        else videoEls.current.delete(key);
      };
      refCallbacks.current.set(key, cb);
    }
    return cb;
  }, []);

  // ---- encode choice per project ------------------------------------------
  const pickFor = useCallback(
    (p: ShowcaseProject) => pickVariant(p.media, { box, dpr, kbps, saveData, exclude: excluded.current.get(p.key) }),
    [box, dpr, kbps, saveData],
  );
  const [chosen, setChosen] = useState<Record<string, MediaVariant | null>>(() =>
    Object.fromEntries(projects.map((p) => [p.key, pickFor(p)])),
  );
  const chosenRef = useRef(chosen);
  chosenRef.current = chosen;
  const [repickToken, setRepickToken] = useState(0);
  const firstPick = useRef(true);

  useEffect(() => {
    if (firstPick.current) {
      firstPick.current = false;
      return;
    }
    // Debounced: the window's own fill-screen toggle animates its size over
    // ~300ms, and there's no point re-deciding on every intermediate frame.
    const t = window.setTimeout(() => {
      const prev = chosenRef.current;
      const next: Record<string, MediaVariant | null> = {};
      let changed = false;
      for (const p of projects) {
        const best = pickFor(p);
        const old = prev[p.key] ?? null;
        let pick = best;
        const oldStillValid = old && !excluded.current.get(p.key)?.has(old.src);
        if (best && old && oldStillValid && p.key === currentKeyRef.current) {
          // The card on screen only swaps encodes for a real reason: the
          // box changed shape (rotation), it now needs more pixels
          // (fill-screen), or the connection can't sustain it any more.
          // Shrinking the window never throws away what's already loaded.
          const reshaped = best.aspect !== old.aspect;
          const upgrade = best.width * best.height > old.width * old.height;
          const unsustainable = kbps !== null && old.kbps * BANDWIDTH_HEADROOM > kbps && best.width * best.height < old.width * old.height;
          if (!reshaped && !upgrade && !unsustainable) pick = old;
        }
        if ((pick?.src ?? null) !== (old?.src ?? null)) {
          changed = true;
          const el = videoEls.current.get(p.key);
          if (el && p.key === currentKeyRef.current && el.currentTime > 0.2) pendingSeek.current.set(p.key, el.currentTime);
        }
        next[p.key] = pick;
      }
      if (changed) setChosen(next);
    }, 250);
    return () => window.clearTimeout(t);
  }, [pickFor, projects, repickToken]);

  // ---- which cards are mounted, and where -----------------------------------
  const slides = useMemo(() => {
    if (n === 1) return [{ project: current, slot: 0, i: mod(index, n) }];
    const list = [{ project: current, slot: 0, i: mod(index, n) }];
    if (n === 2) {
      const i = mod(index + 1, n);
      list.push({ project: projects[i], slot: peekSide, i });
    } else {
      list.push({ project: projects[mod(index + 1, n)], slot: 1, i: mod(index + 1, n) });
      list.push({ project: projects[mod(index - 1, n)], slot: -1, i: mod(index - 1, n) });
    }
    // Stable DOM order (by list position, not by slot): React then never
    // has to *move* a surviving card's node when the track advances —
    // moving a <video> in the DOM pauses it and can drop its frame.
    return list.sort((a, b) => a.i - b.i);
  }, [current, index, n, peekSide, projects]);

  // ---- playback control -----------------------------------------------------
  const shouldPlay = active && userStarted && !userPaused && !docHidden && failed[current.key] === undefined;
  const currentSrc = chosen[current.key]?.src;

  useEffect(() => {
    videoEls.current.forEach((el, key) => {
      if (key !== current.key && !el.paused) el.pause();
    });
    const el = videoEls.current.get(current.key);
    if (!el) return;
    // While the loader is still up, play muted and invisibly anyway: mobile
    // browsers (iOS Safari, Android on cellular) ignore preload="auto" until
    // a video is actually playing, so this is what makes the loader's
    // buffering real there. The stage rewinds to 0 the moment it's revealed.
    const warming = !active && failed[current.key] === undefined;
    const audible = active && soundOn;
    el.muted = !audible;
    if (audible) el.volume = Math.min(1, Math.max(0, loadNumber('volume', 70) / 100));
    if (shouldPlay || warming) {
      el.play()?.catch((err: unknown) => {
        // Unmuted playback refused (no user activation yet) — fall back to
        // muted rather than sitting on a frozen frame. AbortError (a src
        // swap or pause interrupted it) needs nothing: the next run of this
        // effect takes over.
        if (err instanceof DOMException && err.name === 'NotAllowedError' && !el.muted) {
          soundOnThisSession = false;
          setSoundOn(false);
          el.muted = true;
          el.play()?.catch(() => {});
        }
      });
    } else {
      el.pause();
    }
  }, [active, current.key, currentSrc, failed, shouldPlay, soundOn]);

  // A card always starts from the top when it becomes the current one —
  // whether it slid in as "next" (already at 0) or came back as "previous".
  useLayoutEffect(() => {
    // A resume point only matters to the card on screen; one left behind by
    // a card the loop moved past would otherwise skip its next start.
    for (const k of [...pendingSeek.current.keys()]) if (k !== current.key) pendingSeek.current.delete(k);
    const el = videoEls.current.get(current.key);
    if (el && el.currentTime > 0.05 && !pendingSeek.current.has(current.key)) el.currentTime = 0;
    setBuffering(false);
    setNextAllowed(isHealthy(el, chosenRef.current[current.key], kbpsRef.current));
    if (refocusStage.current) {
      refocusStage.current = false;
      rootRef.current?.focus({ preventScroll: true });
    }
    onIndexChange?.(mod(index, n));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.key]);

  // Revealed: rewind the warm-up playback and take keyboard focus.
  useLayoutEffect(() => {
    if (!active) return;
    const el = videoEls.current.get(currentKeyRef.current);
    if (el && el.currentTime > 0.05) el.currentTime = 0;
    rootRef.current?.focus({ preventScroll: true });
    if (!swipeHintShown && n > 1 && window.matchMedia?.('(pointer: coarse)')?.matches) {
      swipeHintShown = true;
      setShowSwipeHint(true);
      const t = window.setTimeout(() => setShowSwipeHint(false), 2600);
      return () => window.clearTimeout(t);
    }
  }, [active, n]);

  useEffect(() => {
    const onVis = () => setDocHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // ---- loader reporting (only while the loader is up) ----------------------
  const lastReport = useRef('');
  useEffect(() => {
    if (active || !onLoadState) return;
    const report = () => {
      const key = currentKeyRef.current;
      const el = videoEls.current.get(key);
      const variant = chosenRef.current[key] ?? null;
      let state: StageLoadState;
      if (failed[key] !== undefined || !variant) {
        state = { progress: 1, variant, ready: true };
      } else if (!el) {
        state = { progress: 0, variant, ready: false };
      } else {
        const d = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : null;
        const target = d ? Math.min(LOADER_BUFFER_TARGET_S, d) : LOADER_BUFFER_TARGET_S;
        const ahead = bufferedAhead(el);
        const ready = el.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA || (el.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA && ahead >= target - 0.05);
        state = { progress: ready ? 1 : Math.min(0.97, ahead / target), variant, ready };
      }
      const sig = `${state.progress.toFixed(2)}|${state.variant?.src}|${state.ready}`;
      if (sig !== lastReport.current) {
        lastReport.current = sig;
        onLoadState(state);
      }
    };
    report();
    const id = window.setInterval(report, 150);
    return () => window.clearInterval(id);
  }, [active, failed, onLoadState]);

  // ---- per-video events ------------------------------------------------------
  const stall = useRef<{ timer: number | undefined; times: number[] }>({ timer: undefined, times: [] });
  const stepDown = useCallback(() => {
    const v = chosenRef.current[currentKeyRef.current];
    if (v) capBandwidth(v.kbps * 0.9);
  }, []);

  const goRef = useRef<(dir: 1 | -1) => void>(() => {});

  const handlers = useCallback(
    (key: string) => ({
      onPlay: () => key === currentKeyRef.current && setPlaying(true),
      onPause: () => key === currentKeyRef.current && setPlaying(false),
      onEnded: () => {
        if (key !== currentKeyRef.current || !active) return;
        goRef.current(1);
      },
      onWaiting: () => {
        if (key !== currentKeyRef.current) return;
        setBuffering(true);
        const el = videoEls.current.get(key);
        // The first fill isn't a stall — only running dry mid-playback is.
        if (!active || !el || el.currentTime < 0.3) return;
        const now = performance.now();
        const s = stall.current;
        s.times = [...s.times.filter((t) => now - t < STALL_REPEAT_WINDOW_MS), now];
        window.clearTimeout(s.timer);
        if (s.times.length >= 2) {
          s.times = [];
          stepDown();
        } else {
          s.timer = window.setTimeout(stepDown, STALL_LONG_MS);
        }
      },
      onPlaying: () => {
        if (key !== currentKeyRef.current) return;
        setBuffering(false);
        window.clearTimeout(stall.current.timer);
      },
      onProgress: () => {
        if (key === currentKeyRef.current && isHealthy(videoEls.current.get(key), chosenRef.current[key], kbpsRef.current)) setNextAllowed(true);
      },
      onCanPlayThrough: () => {
        if (key === currentKeyRef.current && isHealthy(videoEls.current.get(key), chosenRef.current[key], kbpsRef.current)) setNextAllowed(true);
      },
      // Playback position moves the "fully buffered" goalpost too.
      onTimeUpdate: () => {
        if (key === currentKeyRef.current && isHealthy(videoEls.current.get(key), chosenRef.current[key], kbpsRef.current)) setNextAllowed(true);
      },
      onLoadedMetadata: () => {
        const t = pendingSeek.current.get(key);
        const el = videoEls.current.get(key);
        if (t !== undefined && el) {
          pendingSeek.current.delete(key);
          if (Number.isFinite(el.duration) && t < el.duration - 0.5) el.currentTime = t;
        }
      },
      onError: () => {
        const p = projects.find((x) => x.key === key);
        const v = chosenRef.current[key];
        if (!p || !v) return;
        const set = excluded.current.get(key) ?? new Set<string>();
        set.add(v.src);
        excluded.current.set(key, set);
        // Mid-playback (usually the network): whatever plays next for this
        // card picks up where this one stopped.
        const el = videoEls.current.get(key);
        if (el && key === currentKeyRef.current && el.currentTime > 0.2) pendingSeek.current.set(key, el.currentTime);
        const alt = pickVariant(p.media, { box, dpr, kbps, saveData, exclude: set });
        if (alt) {
          setChosen((prev) => ({ ...prev, [key]: alt }));
        } else {
          setFailed((prev) => ({ ...prev, [key]: performance.now() }));
        }
      },
    }),
    [active, box, dpr, kbps, projects, saveData, stepDown],
  );

  // Clear failures and pick afresh: a retried card mounts a new <video>.
  const retry = useCallback(
    (keys: string[]) => {
      const due = keys.filter((k) => failedRef.current[k] !== undefined);
      if (due.length === 0) return;
      for (const k of due) excluded.current.delete(k);
      setFailed((prev) => {
        const next = { ...prev };
        for (const k of due) delete next[k];
        return next;
      });
      setChosen((prev) => {
        const next = { ...prev };
        for (const k of due) {
          const p = projects.find((x) => x.key === k);
          if (p) next[k] = pickFor(p);
        }
        return next;
      });
    },
    [pickFor, projects],
  );

  useEffect(() => {
    const onOnline = () => retry(Object.keys(failedRef.current));
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [retry]);

  // The loop came back round to a card (or the card after it) that failed a
  // while ago: try it again rather than skipping it for the whole visit.
  useEffect(() => {
    if (n < 2) return;
    const now = performance.now();
    const stale = (k: string) => failedRef.current[k] !== undefined && now - failedRef.current[k] > RETRY_AFTER_MS;
    retry([current.key, projects[mod(index + 1, n)].key].filter(stale));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.key]);

  // An unplayable card doesn't trap the loop — unless every card is
  // unplayable (offline), when it stays and keeps retrying instead.
  const allFailed = projects.every((p) => failed[p.key] !== undefined);
  useEffect(() => {
    if (!active || failed[current.key] === undefined) return;
    if (allFailed || n < 2) {
      const t = window.setTimeout(() => retry([current.key]), RETRY_STUCK_MS);
      return () => window.clearTimeout(t);
    }
    if (userPaused) return;
    const t = window.setTimeout(() => goRef.current(1), FAILED_ADVANCE_MS);
    return () => window.clearTimeout(t);
  }, [active, allFailed, current.key, failed, n, retry, userPaused]);

  // ---- segment progress (DOM-driven, no re-render per frame) ---------------
  useEffect(() => {
    let raf = 0;
    const paint = () => {
      const el = videoEls.current.get(currentKeyRef.current);
      const fill = fillRef.current;
      if (el && fill && Number.isFinite(el.duration) && el.duration > 0) {
        fill.style.transform = `scaleX(${Math.min(1, el.currentTime / el.duration)})`;
      }
    };
    const loop = () => {
      paint();
      raf = requestAnimationFrame(loop);
    };
    if (active && playing) raf = requestAnimationFrame(loop);
    else paint();
    return () => cancelAnimationFrame(raf);
  }, [active, playing, current.key]);

  // ---- navigation ---------------------------------------------------------------
  // The outgoing slide turns inert, which drops focus held inside it (a
  // pill, a language badge) to <body>, where the arrow keys no longer reach
  // the stage. Note that here, while it is still accurate; the layout
  // effect on current.key hands focus back to the stage root.
  const refocusStage = useRef(false);
  const commitIndex = useCallback(
    (i: number) => {
      const root = rootRef.current;
      const focused = document.activeElement;
      refocusStage.current =
        root !== null && focused instanceof Element && focused !== root && root.contains(focused) && focused.closest('[aria-roledescription="slide"]') !== null;
      setIndex(mod(i, n));
      setUserPaused(false);
      stall.current.times = [];
    },
    [n],
  );

  const settleTrack = useCallback((toX: number, done: () => void) => {
    const track = trackRef.current;
    if (!track) {
      done();
      return;
    }
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      track.removeEventListener('transitionend', onEnd);
      window.clearTimeout(timer);
      done();
    };
    const onEnd = (e: TransitionEvent) => {
      if (e.target === track && e.propertyName === 'transform') finish();
    };
    track.addEventListener('transitionend', onEnd);
    const timer = window.setTimeout(finish, SLIDE_MS + 120);
    track.style.transition = `transform ${SLIDE_MS}ms ${SLIDE_EASE}`;
    track.style.transform = `translate3d(${toX}px, 0, 0)`;
  }, []);

  const resetTrack = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    track.style.transition = 'none';
    track.style.transform = 'translate3d(0, 0, 0)';
  }, []);

  const go = useCallback(
    (dir: 1 | -1) => {
      if (n < 2) {
        const el = videoEls.current.get(currentKeyRef.current);
        if (el) el.currentTime = 0;
        return;
      }
      if (animatingRef.current) return;
      if (reducedMotion || !active || !trackRef.current) {
        commitIndex(indexRef.current + dir);
        return;
      }
      if (n === 2 && peekSideRef.current !== dir) flushSync(() => setPeekSide(dir));
      animatingRef.current = true;
      settleTrack(-dir * box.w, () => {
        // Commit and snap the track back in the same frame: the card that
        // was at +1 lands on slot 0 exactly where the track had carried it.
        flushSync(() => commitIndex(indexRef.current + dir));
        resetTrack();
        animatingRef.current = false;
      });
    },
    [active, box.w, commitIndex, n, reducedMotion, resetTrack, settleTrack],
  );
  goRef.current = go;

  const jumpTo = useCallback(
    (i: number) => {
      if (animatingRef.current || mod(i, n) === mod(indexRef.current, n)) return;
      const forward = mod(i - indexRef.current, n);
      if (forward === 1) go(1);
      else if (forward === n - 1) go(-1);
      else commitIndex(i);
    },
    [commitIndex, go, n],
  );

  const togglePlay = useCallback(() => {
    if (!userStarted) {
      setUserStarted(true);
      setUserPaused(false);
      return;
    }
    setUserPaused((p) => !p);
  }, [userStarted]);

  const toggleSound = useCallback(() => {
    const next = !soundOn;
    soundOnThisSession = next;
    setSoundOn(next);
    // Set synchronously inside the click, while the user activation is
    // fresh — some browsers refuse an unmute that arrives a tick later.
    const el = videoEls.current.get(currentKeyRef.current);
    if (el) {
      el.muted = !next;
      if (next) el.volume = Math.min(1, Math.max(0, loadNumber('volume', 70) / 100));
    }
  }, [soundOn]);

  // ---- gestures -------------------------------------------------------------------
  const drag = useRef<{
    id: number;
    x0: number;
    y0: number;
    t0: number;
    dx: number;
    mode: 'pending' | 'drag' | 'none';
    lastX: number;
    lastT: number;
    vx: number;
  } | null>(null);

  const isControl = (target: EventTarget | null) => target instanceof Element && target.closest('[data-stage-control]') !== null;

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!active || (e.pointerType === 'mouse' && e.button !== 0) || isControl(e.target) || animatingRef.current) return;
    const now = performance.now();
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: now, dx: 0, mode: 'pending', lastX: e.clientX, lastT: now, vx: 0 };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const track = trackRef.current;
    if (!d || d.id !== e.pointerId || !track) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (d.mode === 'pending') {
      if (n > 1 && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        d.mode = 'drag';
        e.currentTarget.setPointerCapture(e.pointerId);
        track.style.transition = 'none';
      } else if (Math.abs(dy) > 12 || Math.abs(dx) > 8) {
        d.mode = 'none';
        return;
      } else {
        return;
      }
    }
    if (d.mode !== 'drag') return;
    const now = performance.now();
    d.vx = (e.clientX - d.lastX) / Math.max(1, now - d.lastT);
    d.lastX = e.clientX;
    d.lastT = now;
    d.dx = dx;
    if (n === 2) {
      const side: 1 | -1 = dx < 0 ? 1 : -1;
      if (side !== peekSideRef.current) flushSync(() => setPeekSide(side));
    }
    track.style.transform = `translate3d(${dx}px, 0, 0)`;
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.mode === 'drag') {
      const dir: 1 | -1 = d.dx < 0 ? 1 : -1;
      const flick = Math.abs(d.vx) > 0.45 && Math.abs(d.dx) > 24 && Math.sign(d.vx) === Math.sign(d.dx);
      const commit = !cancelled && (Math.abs(d.dx) > box.w * 0.2 || flick);
      animatingRef.current = true;
      if (commit) {
        settleTrack(-dir * box.w, () => {
          flushSync(() => commitIndex(indexRef.current + dir));
          resetTrack();
          animatingRef.current = false;
        });
      } else {
        settleTrack(0, () => {
          animatingRef.current = false;
        });
      }
      return;
    }
    if (!cancelled && d.mode === 'pending' && performance.now() - d.t0 < 500) togglePlay();
  };

  // Two-finger horizontal swipe on a trackpad (or shift+wheel).
  const wheel = useRef({ acc: 0, lockUntil: 0, idle: 0 as number | undefined });
  const onWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (!active || n < 2 || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const w = wheel.current;
    const now = performance.now();
    window.clearTimeout(w.idle);
    w.idle = window.setTimeout(() => (w.acc = 0), 180);
    if (now < w.lockUntil) return;
    w.acc += e.deltaX;
    if (Math.abs(w.acc) > 60) {
      go(w.acc > 0 ? 1 : -1);
      w.acc = 0;
      w.lockUntil = now + 650;
    }
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!active) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(-1);
    } else if ((e.key === ' ' || e.key === 'k') && e.target === e.currentTarget) {
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'm') {
      toggleSound();
    }
  };

  // ---- render -------------------------------------------------------------------------
  const compact = box.w < 520;
  const currentFailed = failed[current.key] !== undefined;
  const showPausedBadge = active && !currentFailed && (!userStarted || userPaused);
  const showSpinner = active && shouldPlay && buffering;

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label="Project demos"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => endDrag(e, false)}
      onPointerCancel={(e) => endDrag(e, true)}
      onWheel={onWheel}
      onKeyDown={onKeyDown}
      className="ps-root absolute inset-0 select-none overflow-hidden bg-black outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/50"
      style={{ touchAction: 'pan-y' }}
    >
      <style>{STAGE_CSS}</style>

      <div ref={trackRef} className="absolute inset-0" style={{ willChange: 'transform' }}>
        {slides.map(({ project, slot, i }) => {
          const isCurrent = slot === 0;
          const variant = chosen[project.key] ?? null;
          // A current card that can't play has nothing to protect: the next
          // one buffers during its "unavailable" pause instead of after it.
          const nextMayLoad = nextAllowed || failed[current.key] !== undefined;
          const preload = isCurrent ? 'auto' : slot === 1 || n === 2 ? (nextMayLoad ? 'auto' : 'none') : 'metadata';
          return (
            <Slide
              key={project.key}
              project={project}
              position={i}
              total={n}
              slot={slot}
              variant={variant}
              preload={preload}
              failed={failed[project.key] !== undefined}
              failedLabel={allFailed ? 'Connection lost · retrying' : 'Demo unavailable right now'}
              compact={compact}
              boxHeight={box.h}
              paused={isCurrent && active && (userPaused || !userStarted)}
              videoRef={videoRef(project.key)}
              handlers={handlers(project.key)}
            />
          );
        })}
      </div>

      {/* Story-style segments: one per project, the current one filling with
          its video's progress. Tap one to jump straight to it. */}
      {n > 1 && (
        <div className="absolute inset-x-3 top-2 z-20 flex gap-1.5" data-stage-control>
          {projects.map((p, i) => (
            <button
              key={p.key}
              type="button"
              aria-label={`Show ${p.name}`}
              aria-current={i === mod(index, n) ? 'true' : undefined}
              onClick={() => jumpTo(i)}
              className="relative h-4 flex-1 cursor-pointer"
            >
              <span className="ps-seg absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden rounded-full">
                <span
                  ref={i === mod(index, n) ? fillRef : undefined}
                  className="block h-full w-full origin-left rounded-full bg-white"
                  style={{ transform: `scaleX(${i < mod(index, n) ? 1 : 0})` }}
                />
              </span>
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        data-stage-control
        onClick={toggleSound}
        aria-label={soundOn ? 'Mute demo' : 'Unmute demo'}
        aria-pressed={soundOn}
        className="ps-glass absolute right-3 top-8 z-20 flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:bg-white/25"
      >
        {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
      </button>

      {n > 1 && (
        <div className="ps-hover-only absolute bottom-4 right-3 z-20 gap-2" data-stage-control>
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous project"
            className="ps-glass flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:bg-white/25"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next project"
            className="ps-glass flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:bg-white/25"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Centre: the play/pause toggle — shown as a badge while paused, and
          while playing only when reached with the keyboard, so screen
          readers and keyboard users always have a way to pause. */}
      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
        <button
          type="button"
          data-stage-control
          onClick={togglePlay}
          aria-label={showPausedBadge ? 'Play demo' : 'Pause demo'}
          aria-hidden={currentFailed || undefined}
          tabIndex={currentFailed ? -1 : 0}
          className={`ps-glass flex h-16 w-16 items-center justify-center rounded-full text-white transition duration-200 ${
            showPausedBadge
              ? 'pointer-events-auto scale-100 opacity-100'
              : 'scale-90 opacity-0 focus-visible:pointer-events-auto focus-visible:scale-100 focus-visible:opacity-100'
          }`}
        >
          {showPausedBadge ? <Play className="ml-1 h-7 w-7" fill="currentColor" /> : <Pause className="h-7 w-7" fill="currentColor" />}
        </button>
        {showSpinner && !showPausedBadge && <span className="ps-spinner absolute h-11 w-11 rounded-full" aria-label="Buffering" />}
        {showSwipeHint && (
          <span className="ps-glass ps-hint absolute flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-white">
            <ChevronLeft className="h-3.5 w-3.5" /> Swipe for more <ChevronRight className="h-3.5 w-3.5" />
          </span>
        )}
      </div>

      <span className="sr-only" aria-live="polite">
        {active ? `${current.name}, project ${mod(index, n) + 1} of ${n}${userPaused ? ', paused' : ''}` : ''}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------

type VideoHandlers = Pick<
  React.VideoHTMLAttributes<HTMLVideoElement>,
  'onPlay' | 'onPause' | 'onEnded' | 'onWaiting' | 'onPlaying' | 'onProgress' | 'onCanPlayThrough' | 'onTimeUpdate' | 'onLoadedMetadata' | 'onError'
>;

function Slide({
  project,
  position,
  total,
  slot,
  variant,
  preload,
  failed,
  failedLabel,
  compact,
  boxHeight,
  paused,
  videoRef,
  handlers,
}: {
  project: ShowcaseProject;
  position: number;
  total: number;
  slot: number;
  variant: MediaVariant | null;
  preload: 'auto' | 'metadata' | 'none';
  failed: boolean;
  failedLabel: string;
  compact: boolean;
  boxHeight: number;
  paused: boolean;
  videoRef: (el: HTMLVideoElement | null) => void;
  handlers: VideoHandlers;
}) {
  const isCurrent = slot === 0;
  const localRef = useRef<HTMLVideoElement | null>(null);
  const setRef = useCallback(
    (el: HTMLVideoElement | null) => {
      localRef.current = el;
      videoRef(el);
    },
    [videoRef],
  );

  // preload none → auto on an element that has loaded nothing yet: some
  // browsers only re-read the attribute on the next load(), so kick it.
  useEffect(() => {
    const el = localRef.current;
    if (el && preload === 'auto' && el.readyState === HTMLMediaElement.HAVE_NOTHING && el.networkState !== HTMLMediaElement.NETWORK_LOADING) {
      el.load();
    }
  }, [preload, variant?.src]);

  const poster = posterFor(project.media, variant?.aspect);
  const meta = [
    project.releaseTag,
    project.commits ? `${project.commits.toLocaleString()} commits` : null,
    project.stars ? `★ ${project.stars.toLocaleString()}` : null,
    project.forkOf ? `fork of ${project.forkOf}` : null,
  ].filter(Boolean) as string[];

  return (
    <div
      role="group"
      aria-roledescription="slide"
      aria-label={`${position + 1} of ${total}: ${project.name}`}
      aria-hidden={!isCurrent}
      inert={!isCurrent}
      className="absolute inset-0 overflow-hidden bg-black"
      style={{ transform: `translate3d(${slot * 100}%, 0, 0)` }}
    >
      {variant && !failed ? (
        <video
          ref={setRef}
          src={variant.src}
          poster={poster}
          preload={preload}
          muted
          playsInline
          disablePictureInPicture
          draggable={false}
          // Firefox makes a clicked <video> the focused element; letting
          // taps fall through keeps focus (and the arrow keys) on the stage.
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          {...handlers}
        />
      ) : (
        <>
          {poster && (
            <img
              src={poster}
              alt=""
              draggable={false}
              // Offline, the poster fails too: hide it rather than show the
              // browser's broken-image glyph.
              onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
              className="absolute inset-0 h-full w-full object-cover opacity-60"
            />
          )}
          {failed && (
            <span className="ps-glass absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full px-4 py-2 text-xs font-medium text-white">
              {failedLabel}
            </span>
          )}
        </>
      )}

      {/* Scrims: just enough contrast for the white segments up top and the
          pills below over the light, beige-toned demos (Noor, SmallMart,
          HRMS) — the text itself sits on glass, so these stay subtle. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/45 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/50 to-transparent" />

      {/* Name — top-left glass card; pausing unfolds the description. */}
      <div className={`absolute left-3 z-10 ${compact ? 'top-8 max-w-[calc(100%-4.5rem)]' : 'top-8 max-w-[min(440px,calc(100%-6rem))]'}`}>
        <div className="ps-glass rounded-2xl px-3.5 py-2.5 text-white">
          <h3 className={`font-semibold leading-tight tracking-tight ${compact ? 'text-[17px]' : 'text-xl'}`}>{project.name}</h3>
          {meta.length > 0 && <p className="mt-0.5 truncate text-[11px] font-medium text-white/70">{meta.join(' · ')}</p>}
          {/* Collapsed, the description takes no part in the card's
              shrink-to-fit width (w-0 + min-w-full: fill whatever the name
              gives it, add nothing) — otherwise a long description would
              stretch the card wide around a short name. Paused, it's let
              in, so the card widens to read comfortably. */}
          <div className={`ps-reveal ${paused ? 'ps-reveal-open' : 'w-0 min-w-full'}`}>
            <div className="overflow-hidden">
              <p className={`pt-2 leading-relaxed text-white/85 ${compact ? 'text-xs' : 'text-[13px]'}`}>{project.description}</p>
            </div>
          </div>
        </div>
      </div>

      {project.languages.length > 0 && <LanguageColumn languages={project.languages} boxHeight={boxHeight} compact={compact} />}

      <ActionPills project={project} compact={compact} />
    </div>
  );
}

function LanguageColumn({ languages, boxHeight, compact }: { languages: ProjectLanguage[]; boxHeight: number; compact: boolean }) {
  // Fit the whole column between the sound button and the bottom pills:
  // badges shrink (down to 28px) rather than overflow on a short window.
  const gap = 8;
  const available = Math.max(0, boxHeight - 96 - 76);
  const size = Math.round(Math.max(28, Math.min(compact ? 38 : 42, (available - gap * (languages.length - 1)) / languages.length)));
  return (
    <ul
      className="absolute right-3 top-1/2 z-10 flex -translate-y-1/2 flex-col items-end"
      style={{ gap }}
      aria-label="Languages"
      data-stage-control
    >
      {languages.map((lang) => (
        <LanguageBadge key={lang.name} lang={lang} size={size} />
      ))}
    </ul>
  );
}

function LanguageBadge({ lang, size }: { lang: ProjectLanguage; size: number }) {
  const path = LANGUAGE_ICON_PATHS[lang.name];
  const share = lang.share !== null ? ` · ${Math.max(1, Math.round(lang.share * 100))}%` : '';
  const style: CSSProperties = {
    width: size,
    height: size,
    background: `color-mix(in srgb, ${lang.color} 30%, rgba(14, 14, 18, 0.5))`,
    boxShadow: `inset 0 0 0 1.5px ${lang.color}, 0 6px 16px -6px rgba(0, 0, 0, 0.5)`,
  };
  return (
    // tabIndex -1: tapping a badge focuses it (showing its label via
    // :focus-within on touch screens) without adding a Tab stop per badge.
    <li tabIndex={-1} className="group relative flex items-center outline-none" aria-label={`${lang.name}${share}`}>
      <span className="ps-tip pointer-events-none absolute right-full mr-2 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium text-white">
        {lang.name}
        <span className="text-white/60">{share}</span>
      </span>
      <span className="ps-glass flex items-center justify-center rounded-full text-white" style={style}>
        {path ? (
          <svg viewBox="0 0 24 24" width={Math.round(size * 0.48)} height={Math.round(size * 0.48)} fill="currentColor" aria-hidden>
            <path d={path} />
          </svg>
        ) : (
          <span className="font-semibold" style={{ fontSize: Math.round(size * 0.3) }}>
            {lang.name.replace(/[^A-Za-z#+]/g, '').slice(0, 3)}
          </span>
        )}
      </span>
    </li>
  );
}

function GitHubMark(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

function ActionPills({ project, compact }: { project: ShowcaseProject; compact: boolean }) {
  const pill = `flex items-center gap-1.5 rounded-full font-semibold transition ${compact ? 'h-8 px-3 text-xs' : 'h-9 px-3.5 text-[13px]'}`;
  return (
    <div className="absolute bottom-4 left-3 z-10 flex items-center gap-2" data-stage-control>
      <a
        href={`${project.repoUrl}/fork`}
        target="_blank"
        rel="noopener noreferrer"
        className={`ps-glass ${pill} text-white hover:bg-white/25`}
      >
        <GitFork className="h-3.5 w-3.5" />
        Fork
        {project.forks ? <span className="text-white/60">{project.forks}</span> : null}
      </a>
      {project.homepage && (
        <a
          href={project.homepage}
          target="_blank"
          rel="noopener noreferrer"
          className={`${pill} bg-white text-[#111] shadow-[0_8px_24px_-8px_rgba(0,0,0,0.5)] hover:bg-white/90`}
        >
          <span className="ps-live-dot h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
          Live
          <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      )}
      <a
        href={project.repoUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${project.name} source on GitHub`}
        className={`ps-glass flex items-center justify-center rounded-full text-white transition hover:bg-white/25 ${compact ? 'h-8 w-8' : 'h-9 w-9'}`}
      >
        <GitHubMark className="h-4 w-4" />
      </a>
    </div>
  );
}

const STAGE_CSS = `
.ps-glass {
  background-color: rgba(14, 14, 18, 0.42);
  -webkit-backdrop-filter: blur(14px) saturate(160%);
  backdrop-filter: blur(14px) saturate(160%);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.14);
}
.ps-seg {
  background: rgba(255, 255, 255, 0.32);
  box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.12);
}
.ps-reveal {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition: grid-template-rows 0.3s ease, opacity 0.25s ease;
}
.ps-reveal-open { grid-template-rows: 1fr; opacity: 1; }
.ps-tip {
  background: rgba(14, 14, 18, 0.72);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  opacity: 0;
  transform: translateX(4px);
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.group:hover > .ps-tip,
.group:focus-within > .ps-tip,
.group:focus > .ps-tip { opacity: 1; transform: none; }
.ps-hover-only { display: none; }
@media (hover: hover) and (pointer: fine) {
  .ps-hover-only { display: flex; opacity: 0; transition: opacity 0.2s ease; }
  .ps-root:hover .ps-hover-only,
  .ps-root:focus-within .ps-hover-only { opacity: 1; }
}
.ps-spinner {
  border: 3px solid rgba(255, 255, 255, 0.25);
  border-top-color: #fff;
  animation: psSpin 0.8s linear infinite;
}
.ps-live-dot { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.6); animation: psPulse 1.8s ease-out infinite; }
.ps-hint { animation: psHint 2.6s ease both; }
@keyframes psSpin { to { transform: rotate(360deg); } }
@keyframes psPulse {
  0% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.6); }
  70%, 100% { box-shadow: 0 0 0 6px rgba(34, 197, 94, 0); }
}
@keyframes psHint {
  0% { opacity: 0; transform: translateY(6px); }
  12%, 80% { opacity: 1; transform: none; }
  100% { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .ps-live-dot, .ps-hint { animation: none; }
}
`;

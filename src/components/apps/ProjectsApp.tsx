// Content for the dock's "Projects" window (see APP_BODIES in
// AppWindow.tsx). Opening it runs in two beats:
//
//   1. Loader (projects/ProjectsLoader.tsx). Behind it, in order: measure
//      the window, measure the connection (a ~1.5s streamed probe — skipped
//      when this visit already has a fresh estimate), pick the right encode
//      of the first project's demo for that size and speed, and buffer it.
//      The loader's bar is that buffer's real progress; it lifts once the
//      video can play through (or after MAX_LOADER_MS regardless — a slow
//      start is better than a loader that never ends).
//   2. Stage (projects/ProjectStage.tsx): full-bleed video cards, swipe /
//      tap / loop, preloading the next card while the current one plays.
//
// Project details come from static seeds immediately and are refreshed
// from the GitHub API in the background (see src/lib/github-projects.ts),
// so neither beat ever waits on GitHub. Nothing here touches the network
// unless the window is the real, interactive one — AppWindow's
// useSharedSnapshots also mounts every app body off-screen at page load
// just to rasterize a genie-animation snapshot, and that copy must not
// start pulling video for a window nobody has opened yet.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { fetchLiveProjects, mergeProjects, peekLiveProjects, type Project } from '../../lib/github-projects';
import { usePrefersReducedMotion } from '../../lib/useReducedMotion';
import ProjectsLoader, { type LoaderCard } from './projects/ProjectsLoader';
import ProjectStage, { type ShowcaseProject, type StageLoadState } from './projects/ProjectStage';
import {
  MEDIA_MANIFEST,
  connectionHints,
  formatKbps,
  getBandwidthKbps,
  isBandwidthFresh,
  largestForBox,
  probeBandwidth,
  recordBandwidth,
  variantLabel,
  type Box,
} from './projects/media';

// Long enough for the deck to visibly shuffle at least once (so the
// loader reads as intentional rather than a flash), short enough that a
// warm reopen feels instant.
const MIN_LOADER_MS = 1300;
const MIN_LOADER_REOPEN_MS = 700;
const MAX_LOADER_MS = 12000;

// Which card was showing when the window last closed — reopening resumes
// the loop there instead of always restarting from the first project.
let lastIndex = 0;
let openedBefore = false;

export default function ProjectsApp({ interactive, isLight = true }: { interactive?: boolean; isLight?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [box, setBox] = useState<Box | null>(null);
  const [live, setLive] = useState<Project[] | null>(() => peekLiveProjects());

  const projects: ShowcaseProject[] = useMemo(
    () => mergeProjects(live).flatMap((p) => (MEDIA_MANIFEST[p.key] ? [{ ...p, media: MEDIA_MANIFEST[p.key] }] : [])),
    [live],
  );
  const startIndex = useRef(projects.length ? lastIndex % projects.length : 0).current;

  const [bandwidthReady, setBandwidthReady] = useState(() => isBandwidthFresh() || connectionHints().saveData);
  const [load, setLoad] = useState<StageLoadState>({ progress: 0, variant: null, ready: false });
  const [minElapsed, setMinElapsed] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const shownProgress = useRef(0);

  // The stage's real box — the window body under the title bar, which
  // changes with fill-screen mode and device rotation.
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      setBox((prev) => {
        const w = Math.round(r.width);
        const h = Math.round(r.height);
        return prev && prev.w === w && prev.h === h ? prev : { w, h };
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!interactive) return;
    let cancelled = false;
    fetchLiveProjects()
      .then((p) => {
        if (!cancelled && p.length > 0) setLive(p);
      })
      .catch(() => {
        // seeds keep showing — nothing to surface to the visitor
      });
    return () => {
      cancelled = true;
    };
  }, [interactive]);

  // Measure the connection against the very file the first card would
  // stream at full quality, once per visit-ish (see isBandwidthFresh).
  const hasBox = box !== null;
  useEffect(() => {
    if (!interactive || bandwidthReady || !hasBox || projects.length === 0) return;
    const first = projects[startIndex % projects.length];
    const target = box ? largestForBox(first.media, box) : null;
    if (!target) {
      setBandwidthReady(true);
      return;
    }
    const ctrl = new AbortController();
    probeBandwidth(target.src, ctrl.signal).then((kbps) => {
      if (ctrl.signal.aborted) return;
      if (kbps !== null) recordBandwidth(kbps);
      setBandwidthReady(true);
    });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive, bandwidthReady, hasBox]);

  useEffect(() => {
    if (!interactive) return;
    const min = window.setTimeout(() => setMinElapsed(true), openedBefore ? MIN_LOADER_REOPEN_MS : MIN_LOADER_MS);
    const max = window.setTimeout(() => setTimedOut(true), MAX_LOADER_MS);
    openedBefore = true;
    return () => {
      window.clearTimeout(min);
      window.clearTimeout(max);
    };
  }, [interactive]);

  const stageMounted = Boolean(interactive && bandwidthReady && box && projects.length > 0);
  const ready = stageMounted && minElapsed && (load.ready || timedOut);
  useEffect(() => {
    // Latched: once revealed, a later resize/re-pick never brings the loader back.
    if (ready) setRevealed(true);
  }, [ready]);

  const onIndexChange = useCallback((i: number) => {
    lastIndex = i;
  }, []);

  // ---- loader copy ------------------------------------------------------------
  const firstProject = projects[startIndex % Math.max(projects.length, 1)];
  const kbps = getBandwidthKbps();
  let progress: number;
  let status: string;
  if (!interactive) {
    progress = 0;
    status = 'Opening projects';
  } else if (!bandwidthReady) {
    progress = 0.08;
    status = 'Checking connection';
  } else if (!load.variant) {
    progress = 0.12;
    status = 'Preparing demo';
  } else {
    progress = 0.12 + 0.88 * load.progress;
    status = `${firstProject?.name ?? 'Demo'} · ${variantLabel(load.variant)}`;
  }
  // Never let the bar run backwards (e.g. an encode swap restarting the buffer count).
  shownProgress.current = Math.max(shownProgress.current, ready ? 1 : progress);
  const detail = interactive && bandwidthReady && kbps ? `${formatKbps(kbps)} link` : null;

  const cards: LoaderCard[] = useMemo(() => {
    // Rotate so the deck's front card is the project about to play.
    const ordered = [...projects.slice(startIndex), ...projects.slice(0, startIndex)];
    return ordered.map((p) => ({ key: p.key, src: p.media.thumb, accent: p.media.accent }));
  }, [projects, startIndex]);

  return (
    <div ref={rootRef} data-lenis-prevent className="relative h-full w-full overflow-hidden bg-black">
      {stageMounted && box && (
        <motion.div
          className="absolute inset-0"
          // Invisible behind the loader: keep Tab and screen readers out of it.
          inert={!revealed}
          initial={false}
          animate={revealed ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.985 }}
          transition={{ duration: reducedMotion ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <ProjectStage
            projects={projects}
            box={box}
            active={revealed}
            initialIndex={startIndex}
            reducedMotion={reducedMotion}
            onIndexChange={onIndexChange}
            onLoadState={revealed ? undefined : setLoad}
          />
        </motion.div>
      )}

      <AnimatePresence>
        {!revealed && (
          <motion.div
            key="loader"
            className="absolute inset-0 z-30"
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.45, ease: 'easeOut' }}
          >
            <ProjectsLoader isLight={isLight} progress={shownProgress.current} status={status} detail={detail} cards={cards} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

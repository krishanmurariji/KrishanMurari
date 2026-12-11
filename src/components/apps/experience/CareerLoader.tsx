// The Experience window's opening loader, the same "intro plays, then
// content fades in" role as the Projects window's ProjectsLoader and the
// Email window's EnvelopeLoader. Nothing here actually needs to download,
// so unlike ProjectsLoader its progress is a fixed sweep over INTRO_MS
// (see ExperienceTimeline.tsx) rather than a real buffer.
//
// The motif is the career itself: a playhead runs along a rail scaled to
// the real dates in ./data.ts, each company's stretch fills in its own
// brand accent as the head passes, and that company's card rises above the
// rail the moment the head reaches its start date. The gap between jobs is
// drawn dashed and never filled, so the rail doesn't imply experience that
// wasn't there. Below it, the same monospace status/detail lines as
// ProjectsLoader: the current company and time there so far on the left,
// the head's month on the right. Scoped `<style>` with `cl-` prefixes, like the other loaders.
import { useEffect, useMemo, useState } from 'react';
import { EXPERIENCE, formatDuration, totalExperienceLabel } from './data';

// The sweep finishes a little before the parent swaps to the content, so
// "Present" and the total get a beat on screen before the fade.
const SWEEP_MS = 3100;

const MONTH = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export default function CareerLoader() {
  const [p, setP] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setP(1);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const x = Math.min(1, (now - t0) / SWEEP_MS);
      setP(easeInOut(x));
      if (x < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Oldest first, laid out on one span from the first start date to today.
  const { jobs, span0, span } = useMemo(() => {
    const sorted = [...EXPERIENCE].sort((a, b) => a.start.getTime() - b.start.getTime());
    const now = Date.now();
    const s0 = sorted[0].start.getTime();
    const total = Math.max(1, now - s0);
    return {
      span0: s0,
      span: total,
      jobs: sorted.map((e) => {
        const a = (e.start.getTime() - s0) / total;
        const b = ((e.end?.getTime() ?? now) - s0) / total;
        return { e, a, b, short: e.company.split(' ')[0] };
      }),
    };
  }, []);

  const headDate = new Date(span0 + p * span);
  const current = [...jobs].reverse().find((j) => p >= j.a);
  const inJob = current && p <= current.b + 1e-6;
  const done = p >= 1;
  const accent = inJob ? current.e.accent : '#8691b3';
  const projectCount = EXPERIENCE.reduce((n, e) => n + e.projects.length, 0);

  return (
    <div
      className="cl-root"
      style={{ ['--cl-head' as string]: accent }}
      role="status"
      aria-live="polite"
      aria-label="Loading experience"
    >
      <style>{CSS}</style>

      <div className="cl-stage" aria-hidden>
        <div className="cl-cards">
          {jobs.map(({ e, a, short }, i) => {
            const shown = p >= a;
            const last = i === jobs.length - 1;
            return (
              <div
                key={e.company}
                className={`cl-card ${shown ? 'cl-in' : ''}`}
                style={{
                  ['--cl-acc' as string]: e.accent,
                  // Anchored at the job's start, but kept inside the rail;
                  // the newest card hugs the right end where "Present" is.
                  left: last ? undefined : `min(${a * 100}%, calc(100% - var(--cl-card-w)))`,
                  right: last ? 0 : undefined,
                }}
              >
                <span className={`cl-logo ${e.logo.on === 'dark' ? 'cl-logo-dark' : ''}`}>
                  <img src={e.logo.src} alt="" draggable={false} decoding="async" />
                </span>
                <span className="cl-meta">
                  <span className="cl-co">{short}</span>
                  <span className="cl-role">{e.role}</span>
                </span>
              </div>
            );
          })}
        </div>

        <div className="cl-rail">
          {/* Gaps between jobs: dashed, never filled. */}
          {jobs.slice(1).map((j, i) => {
            const prev = jobs[i];
            return prev.b < j.a ? (
              <div key={`gap-${j.e.company}`} className="cl-gap" style={{ left: `${prev.b * 100}%`, width: `${(j.a - prev.b) * 100}%` }} />
            ) : null;
          })}
          {jobs.map(({ e, a, b }) => {
            const fill = Math.min(1, Math.max(0, (p - a) / Math.max(1e-6, b - a)));
            return (
              <div key={e.company} className="cl-seg" style={{ left: `${a * 100}%`, width: `${(b - a) * 100}%` }}>
                <div className="cl-seg-fill" style={{ transform: `scaleX(${fill})`, background: e.accent }} />
              </div>
            );
          })}
          {jobs.map(({ e, a }) => (
            <div
              key={`node-${e.company}`}
              className={`cl-node ${p >= a ? 'cl-node-on' : ''}`}
              style={{ left: `${a * 100}%`, ['--cl-acc' as string]: e.accent }}
            />
          ))}
          <div className={`cl-head ${done ? 'cl-head-done' : ''}`} style={{ left: `${p * 100}%` }} />
        </div>

        <div className="cl-ends">
          <span>{MONTH(jobs[0].e.start)}</span>
          <span>Present</span>
        </div>
      </div>

      <div className="cl-status-wrap">
        <div className="cl-status">
          <span className="cl-label">{inJob ? `${current.short} · ${formatDuration(current.e.start, headDate)}` : 'Between roles'}</span>
          <span className="cl-date">{done ? 'Present' : MONTH(headDate)}</span>
        </div>
        <div className="cl-detail">
          {done ? `${totalExperienceLabel()} total experience` : `${jobs.length} companies · ${projectCount} projects`}
        </div>
      </div>
    </div>
  );
}

const CSS = `
.cl-root {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  container-type: inline-size;
  color: #1c1c1e;
  font-family: var(--font-sans);
  user-select: none;
  /* Transparent on purpose: the window's own gradient shows through, so
     the cut to the content underneath doesn't jump. */
}

.cl-stage {
  --cl-card-w: 204px;
  position: relative;
  width: min(520px, 100% - 64px);
}

/* Company cards: rise in when the head reaches the start date. */
.cl-cards { position: relative; height: 58px; margin-bottom: 22px; }
.cl-card {
  position: absolute;
  bottom: 0;
  width: var(--cl-card-w);
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 10px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.72);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.8) inset, 0 6px 20px -8px rgba(56, 64, 106, 0.45);
  border-top: 2px solid var(--cl-acc);
  opacity: 0;
  transform: translateY(10px) scale(0.96);
  transition: opacity 0.45s ease, transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
}
.cl-card.cl-in { opacity: 1; transform: none; }
.cl-logo {
  flex: none;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.06);
}
.cl-logo-dark { background: #1c1c1e; }
.cl-logo img { max-width: 26px; max-height: 22px; object-fit: contain; }
.cl-meta { display: flex; flex-direction: column; min-width: 0; line-height: 1.2; }
.cl-co { font-size: 13px; font-weight: 600; }
.cl-role {
  font-size: 10.5px;
  opacity: 0.6;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

/* The rail: true-to-date segments, dashed gaps, start nodes, playhead. */
.cl-rail {
  position: relative;
  height: 4px;
  border-radius: 999px;
}
.cl-seg {
  position: absolute;
  top: 0;
  bottom: 0;
  border-radius: 999px;
  background: rgba(28, 28, 30, 0.1);
  overflow: hidden;
}
.cl-seg-fill {
  position: absolute;
  inset: 0;
  transform-origin: left center;
}
.cl-gap {
  position: absolute;
  top: 1px;
  height: 2px;
  background: repeating-linear-gradient(90deg, rgba(28, 28, 30, 0.28) 0 4px, transparent 4px 8px);
}
.cl-node {
  position: absolute;
  top: 50%;
  width: 10px;
  height: 10px;
  margin: -5px 0 0 -5px;
  border-radius: 50%;
  background: #edeef3;
  box-shadow: 0 0 0 2px rgba(28, 28, 30, 0.18);
  transition: box-shadow 0.3s ease, background 0.3s ease;
}
.cl-node-on { background: #fff; box-shadow: 0 0 0 2px var(--cl-acc); }
.cl-head {
  position: absolute;
  top: 50%;
  width: 14px;
  height: 14px;
  margin: -7px 0 0 -7px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 0 3px var(--cl-head), 0 0 16px var(--cl-head);
  transition: box-shadow 0.3s ease;
  z-index: 1;
}
.cl-head-done::after {
  content: "";
  position: absolute;
  inset: -3px;
  border-radius: 50%;
  border: 2px solid var(--cl-head);
  animation: clPulse 1.2s ease-out infinite;
}
@keyframes clPulse {
  from { transform: scale(1); opacity: 0.8; }
  to { transform: scale(2.6); opacity: 0; }
}

.cl-ends,
.cl-status,
.cl-detail {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  letter-spacing: 0.01em;
}
.cl-ends {
  display: flex;
  justify-content: space-between;
  margin-top: 12px;
  opacity: 0.45;
}

.cl-status-wrap { width: 260px; margin-top: 34px; }
.cl-status {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  opacity: 0.72;
}
.cl-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cl-date { flex: none; font-variant-numeric: tabular-nums; }
.cl-detail { margin-top: 3px; opacity: 0.42; }

/* Sized by the window, not the screen: the small (yellow) window on a
   desktop gets the compact cards too. */
@container (max-width: 480px) {
  .cl-stage { --cl-card-w: 140px; }
  .cl-card { gap: 7px; padding: 7px 8px; }
  .cl-logo { width: 30px; height: 30px; }
}

@media (prefers-reduced-motion: reduce) {
  .cl-card, .cl-node, .cl-head { transition: none; }
  .cl-head-done::after { animation: none; }
}
`;

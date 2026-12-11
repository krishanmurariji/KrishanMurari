// The Projects window's opening loader — same "intro plays, then content
// fades in" role as the Email window's EnvelopeLoader and the Experience
// window's CareerLoader, but this one is *honest*: it stays up exactly as long
// as the first demo video needs to buffer (bounded by ProjectsApp's
// MIN/MAX_LOADER_MS), and its bar is that buffer's real progress.
//
// The motif is a video timeline: the projects' own frames roll past a
// playhead on a strip of film, over a player-style scrubber whose fill and
// knob track the buffer. Scoped `<style>` with `pl-` prefixes, like the
// other loaders, so nothing collides with the global stylesheet.
export interface LoaderCard {
  key: string;
  src: string;
  accent: string;
}

// The strip scrolls by exactly half its width per cycle, so it holds two
// identical runs of frames back to back; each run has at least this many
// frames so it's wider than the window and the loop point never shows.
const MIN_RUN = 8;
const SCROLL_MS = 9000;

export default function ProjectsLoader({
  isLight,
  progress,
  status,
  detail,
  cards,
}: {
  isLight: boolean;
  progress: number;
  status: string;
  detail?: string | null;
  cards: LoaderCard[];
}) {
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  const run =
    cards.length === 0 ? [] : Array.from({ length: Math.ceil(MIN_RUN / cards.length) * cards.length }, (_, i) => cards[i % cards.length]);
  const strip = [...run, ...run];
  const a = cards[0]?.accent ?? '#7c6cf2';
  const b = cards[1]?.accent ?? a;

  return (
    <div
      className={`pl-root ${isLight ? 'pl-light' : 'pl-dark'}`}
      style={{ ['--pl-a' as string]: a, ['--pl-b' as string]: b }}
      role="status"
      aria-live="polite"
      aria-label={`Loading projects, ${pct}%`}
    >
      <style>{CSS}</style>

      <div className="pl-film" aria-hidden>
        <div className="pl-strip">
          {strip.map((c, i) => (
            <div key={`${c.key}-${i}`} className="pl-frame">
              <img src={c.src} alt="" draggable={false} decoding="async" />
            </div>
          ))}
        </div>
        <div className="pl-playhead" />
      </div>

      <div className="pl-scrub">
        <div className="pl-track" aria-hidden>
          {pct < 100 && <div className="pl-lead" style={{ left: `${pct}%`, width: `min(40px, ${100 - pct}%)` }} />}
          <div className="pl-fill" style={{ transform: `scaleX(${pct / 100})` }} />
          <div className="pl-knob" style={{ left: `${pct}%` }} />
        </div>
        <div className="pl-status">
          <span className="pl-label">{status}</span>
          <span className="pl-pct">{pct}%</span>
        </div>
        <div className="pl-detail">{detail ?? ' '}</div>
      </div>
    </div>
  );
}

const CSS = `
.pl-root {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  font-family: var(--font-sans);
  user-select: none;
}
.pl-light { background: #f4f3f7; color: #1c1c1e; }
.pl-dark { background: #0c0c10; color: #ffffff; }

/* Film strip: frames between two rows of sprocket holes, faded out at
   both ends, scrolling left under a fixed playhead. */
.pl-film {
  position: relative;
  width: 100%;
  padding: 14px 0;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent);
}
.pl-film::before,
.pl-film::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  height: 6px;
  background: repeating-linear-gradient(90deg, currentColor 0 6px, transparent 6px 14px);
  opacity: 0.18;
}
.pl-film::before { top: 2px; }
.pl-film::after { bottom: 2px; }
.pl-strip {
  display: flex;
  gap: 10px;
  width: max-content;
  animation: plScroll ${SCROLL_MS}ms linear infinite;
  will-change: transform;
}
.pl-frame {
  flex: none;
  width: 112px;
  height: 72px;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.1);
}
.pl-light .pl-frame { box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.08); }
.pl-frame img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: saturate(0.85);
}
.pl-playhead {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 2px;
  margin-left: -1px;
  background: var(--pl-a);
  box-shadow: 0 0 12px var(--pl-a);
  z-index: 1;
}
.pl-playhead::before {
  content: "";
  position: absolute;
  top: -2px;
  left: -5px;
  border: 6px solid transparent;
  border-top-color: var(--pl-a);
}
@keyframes plScroll {
  to { transform: translate3d(-50%, 0, 0); }
}

/* Player-style scrubber. The fill and knob are the real buffer progress;
   the soft pulse just ahead of the knob only shows it's still working. */
.pl-scrub { width: 240px; margin-top: 30px; }
.pl-track {
  position: relative;
  height: 4px;
  border-radius: 999px;
}
.pl-light .pl-track { background: rgba(0, 0, 0, 0.08); }
.pl-dark .pl-track { background: rgba(255, 255, 255, 0.12); }
.pl-fill {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  transform-origin: left center;
  background: linear-gradient(90deg, var(--pl-a), var(--pl-b));
  transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
.pl-lead {
  position: absolute;
  top: 0;
  bottom: 0;
  border-radius: inherit;
  background: linear-gradient(90deg, currentColor, transparent);
  opacity: 0.18;
  transition: left 0.35s cubic-bezier(0.22, 1, 0.36, 1);
  animation: plLead 1.4s ease-in-out infinite;
}
.pl-knob {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  margin: -6px 0 0 -6px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
  transition: left 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes plLead {
  0%, 100% { opacity: 0.08; }
  50% { opacity: 0.26; }
}

.pl-status,
.pl-detail {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  letter-spacing: 0.01em;
}
.pl-status {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
  opacity: 0.72;
}
.pl-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pl-pct { font-variant-numeric: tabular-nums; }
.pl-detail { margin-top: 3px; opacity: 0.42; }

@media (prefers-reduced-motion: reduce) {
  .pl-strip, .pl-lead { animation: none; }
}
`;

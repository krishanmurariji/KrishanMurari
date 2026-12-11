// The Projects window's opening loader — same "intro plays, then content
// fades in" role as the Email window's EnvelopeLoader and the Experience
// window's EyeIntro, but this one is *honest*: it stays up exactly as long
// as the first demo video needs to buffer (bounded by ProjectsApp's
// MIN/MAX_LOADER_MS), and its bar is that buffer's real progress.
//
// The motif is the showcase itself in miniature: a deck of the four
// projects' own frames, the front card flicking off to the right and
// rejoining at the back — the same gesture that swipes between projects
// once the stage is up. Scoped `<style>` with `pl-` prefixes, like the other
// loaders, so nothing collides with the global stylesheet.
export interface LoaderCard {
  key: string;
  src: string;
  accent: string;
}

const PERIOD_MS = 3200;
const DECK_SIZE = 4;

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
  // The keyframes are written for exactly four slots — repeat cards to fill
  // the deck if fewer projects are configured, so the cycle still lines up.
  const deck = cards.length === 0 ? [] : Array.from({ length: DECK_SIZE }, (_, i) => ({ ...cards[i % cards.length], slot: i }));
  const a = cards[0]?.accent ?? '#7c6cf2';
  const b = cards[1]?.accent ?? a;

  return (
    <div className={`pl-root ${isLight ? 'pl-light' : 'pl-dark'}`} role="status" aria-live="polite" aria-label={`Loading projects, ${pct}%`}>
      <style>{CSS}</style>
      <div
        className="pl-glow"
        style={{ background: `radial-gradient(40% 35% at 35% 40%, ${a}55, transparent 70%), radial-gradient(35% 30% at 68% 62%, ${b}44, transparent 70%)` }}
      />

      <div className="pl-deck" aria-hidden>
        {deck.map((c) => (
          <div
            key={`${c.key}-${c.slot}`}
            className="pl-card"
            style={{
              // Card i starts i slots "behind" the front, so the four are
              // spread across the cycle instead of moving in lockstep.
              animationDelay: `${-(((DECK_SIZE - c.slot) % DECK_SIZE) * PERIOD_MS) / DECK_SIZE}ms`,
              background: `linear-gradient(160deg, ${c.accent}, #101014)`,
            }}
          >
            <img src={c.src} alt="" draggable={false} decoding="async" />
            <span className="pl-play" />
          </div>
        ))}
      </div>

      <div className="pl-meter" aria-hidden>
        <div className="pl-fill" style={{ transform: `scaleX(${pct / 100})`, background: `linear-gradient(90deg, ${a}, ${b})` }} />
      </div>
      <div className="pl-status">
        <span className="pl-label">{status}</span>
        <span className="pl-pct">{pct}%</span>
      </div>
      <div className="pl-detail">{detail ?? ' '}</div>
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

.pl-glow {
  position: absolute;
  inset: -10%;
  filter: blur(40px);
  opacity: 0.55;
  pointer-events: none;
  animation: plGlow 7s ease-in-out infinite alternate;
}
.pl-light .pl-glow { opacity: 0.4; }

.pl-deck {
  position: relative;
  width: 132px;
  height: 176px;
  margin: 72px 0 34px;
}
.pl-card {
  position: absolute;
  inset: 0;
  border-radius: 18px;
  overflow: hidden;
  transform-origin: 50% 100%;
  box-shadow: 0 22px 44px -18px rgba(0, 0, 0, 0.55), inset 0 0 0 1px rgba(255, 255, 255, 0.14);
  animation: plDeck ${PERIOD_MS}ms cubic-bezier(0.65, 0, 0.35, 1) infinite both;
  will-change: transform, opacity;
}
.pl-card img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.pl-card::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.45), transparent 45%);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12);
}
.pl-play {
  position: absolute;
  left: 12px;
  bottom: 12px;
  z-index: 1;
  width: 26px;
  height: 26px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  display: grid;
  place-items: center;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}
.pl-play::before {
  content: "";
  margin-left: 2px;
  border-style: solid;
  border-width: 5px 0 5px 8px;
  border-color: transparent transparent transparent #111;
}

/* One full trip of a card round the deck, four slots of 25% each:
   front → flicked off right → back → third → second → front.
   Cards scale from their bottom edge, so each slot's lift is the shrink
   (176px × (1 − scale)) plus ~8px, leaving every card behind peeking out
   above the one in front. z-index steps are held on both sides of each
   move so a card only rises above its neighbour once the one leaving has
   cleared. */
@keyframes plDeck {
  0%, 14% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); opacity: 1; z-index: 4; }
  22%     { transform: translate3d(118%, -6%, 0) rotate(14deg) scale(0.96); opacity: 0; z-index: 4; }
  23%     { transform: translate3d(0, -50px, 0) scale(0.85); opacity: 0; z-index: 1; }
  25%, 39% { transform: translate3d(0, -50px, 0) scale(0.85); opacity: 0.45; z-index: 1; }
  50%, 64% { transform: translate3d(0, -34px, 0) scale(0.9); opacity: 0.7; z-index: 2; }
  75%, 89% { transform: translate3d(0, -17px, 0) scale(0.95); opacity: 0.9; z-index: 3; }
  99%     { transform: translate3d(0, -0.5px, 0) scale(0.998); opacity: 1; z-index: 3; }
  100%    { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); opacity: 1; z-index: 4; }
}
@keyframes plGlow {
  from { transform: translate3d(-3%, -2%, 0) scale(1); }
  to   { transform: translate3d(3%, 2%, 0) scale(1.08); }
}

.pl-meter {
  position: relative;
  width: 176px;
  height: 4px;
  border-radius: 999px;
  overflow: hidden;
}
.pl-light .pl-meter { background: rgba(0, 0, 0, 0.08); }
.pl-dark .pl-meter { background: rgba(255, 255, 255, 0.12); }
.pl-fill {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  transform-origin: left center;
  transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
.pl-status,
.pl-detail {
  position: relative;
  width: 176px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  letter-spacing: 0.01em;
}
.pl-status {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 10px;
  opacity: 0.72;
}
.pl-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pl-pct { font-variant-numeric: tabular-nums; }
.pl-detail { margin-top: 3px; opacity: 0.42; }

@media (prefers-reduced-motion: reduce) {
  .pl-card, .pl-glow { animation: none; }
  .pl-card:nth-child(1) { transform: none; z-index: 4; }
  .pl-card:nth-child(2) { transform: translate3d(0, -17px, 0) scale(0.95); opacity: 0.9; z-index: 3; }
  .pl-card:nth-child(3) { transform: translate3d(0, -34px, 0) scale(0.9); opacity: 0.7; z-index: 2; }
  .pl-card:nth-child(4) { transform: translate3d(0, -50px, 0) scale(0.85); opacity: 0.45; z-index: 1; }
}
`;

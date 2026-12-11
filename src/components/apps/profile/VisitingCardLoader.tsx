// The Profile window's opening loader: a minimal visiting card that starts
// on its dark back (logo + domain), flips over once, and lands on its white
// front (name, role, location, a few stack chips) just before the bento grid
// fades in — so the intro ends on the same facts the profile opens with.
// Timed to BentoProfile's INTRO_MS (3s): back ~0.9s, flip ~0.9s, front ~1.2s.
//
// Deliberately carries no email address or phone number — only public,
// already-on-the-site details (see ./shared.tsx).
//
// Scoped `<style>` with `vc-` prefixes, same as the other window loaders
// (EnvelopeLoader, ProjectsLoader), so nothing collides with index.css.
import { NAME, DESIGNATION } from './shared';

const DOMAIN = 'krishan.is-a.dev';
const PLACE = 'Mohali, India';
const CHIPS = ['C#', 'ASP.NET Core', 'Angular', 'AI integrations'];

export default function VisitingCardLoader({ isLight = true }: { isLight?: boolean }) {
  return (
    <div
      className={`vc-root ${isLight ? 'vc-light' : 'vc-dark'}`}
      role="status"
      aria-live="polite"
      aria-label={`Loading profile of ${NAME}`}
    >
      <style>{CSS}</style>
      <div className="vc-scene">
        <div className="vc-card">
          <div className="vc-face vc-back" aria-hidden>
            <img className="vc-back-logo" src="/android-chrome-192x192.png" alt="" draggable={false} />
            <span className="vc-domain">{DOMAIN}</span>
          </div>
          <div className="vc-face vc-front">
            <div className="vc-head">
              <img className="vc-logo" src="/android-chrome-192x192.png" alt="" draggable={false} />
              <div className="vc-id">
                <span className="vc-name">{NAME}</span>
                <span className="vc-role">
                  {DESIGNATION} · {PLACE}
                </span>
              </div>
            </div>
            <div className="vc-chips">
              {CHIPS.map((c) => (
                <span key={c} className="vc-chip">
                  {c}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="vc-dots" aria-hidden>
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

const CSS = `
.vc-root {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 28px;
  font-family: Inter, ui-sans-serif, system-ui, sans-serif;
}
.vc-root .vc-scene {
  width: min(360px, 82%);
  aspect-ratio: 360 / 206;
  perspective: 1100px;
  animation: vcRise 0.5s cubic-bezier(.2,.8,.2,1) both;
}
.vc-root .vc-card {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  animation: vcFlip 0.9s cubic-bezier(.65,0,.35,1) 0.9s both;
}
.vc-root .vc-face {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  border-radius: 14px;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}
.vc-root .vc-back {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: #1c1c1e;
  box-shadow: 0 20px 44px -18px rgba(0,0,0,.55);
}
.vc-dark .vc-back { background: #26262a; box-shadow: 0 0 0 1px rgba(255,255,255,.08), 0 20px 44px -18px rgba(0,0,0,.8); }
.vc-root .vc-back-logo {
  width: 56px;
  height: 56px;
  object-fit: contain;
  animation: vcPulse 0.55s ease-in-out infinite alternate;
}
.vc-root .vc-domain {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  letter-spacing: .2em;
  text-transform: uppercase;
  color: #a8a6ae;
}
.vc-root .vc-front {
  transform: rotateY(180deg);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 7% 8%;
  background: #ffffff;
  box-shadow: 0 20px 44px -18px rgba(28,28,30,.35);
}
.vc-dark .vc-front { background: #f4f3f7; }
.vc-root .vc-head { display: flex; align-items: center; gap: 14px; }
.vc-root .vc-logo { width: 40px; height: 40px; object-fit: contain; flex-shrink: 0; }
.vc-root .vc-id { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.vc-root .vc-name { font-size: 21px; font-weight: 700; letter-spacing: -0.01em; color: #1c1c1e; line-height: 1.15; }
.vc-root .vc-role { font-size: 12px; font-weight: 500; color: #6b6b72; }
.vc-root .vc-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.vc-root .vc-chip {
  font-size: 11px;
  font-weight: 500;
  padding: 4px 9px;
  border-radius: 999px;
  background: #f1f0f4;
  color: #3a3a3e;
}
.vc-dark .vc-chip { background: #e6e4ea; }
.vc-root .vc-dots { display: flex; gap: 7px; }
.vc-root .vc-dots span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #1c1c1e;
  animation: vcDot 1.2s ease-in-out infinite;
}
.vc-dark .vc-dots span { background: #f4f3f7; }
.vc-root .vc-dots span:nth-child(2) { animation-delay: .15s; }
.vc-root .vc-dots span:nth-child(3) { animation-delay: .3s; }

@media (max-width: 420px) {
  .vc-root .vc-name { font-size: 17px; }
  .vc-root .vc-role { font-size: 11px; }
  .vc-root .vc-logo { width: 32px; height: 32px; }
  .vc-root .vc-chip { font-size: 10px; padding: 3px 7px; }
}

@keyframes vcRise {
  from { opacity: 0; transform: translateY(14px) scale(.97); }
  to { opacity: 1; transform: none; }
}
@keyframes vcFlip {
  0% { transform: rotateY(0) translateY(0); }
  50% { transform: rotateY(90deg) translateY(-10px); }
  100% { transform: rotateY(180deg) translateY(0); }
}
@keyframes vcPulse {
  from { transform: scale(.94); opacity: .75; }
  to { transform: scale(1.04); opacity: 1; }
}
@keyframes vcDot {
  0%, 100% { opacity: .2; transform: translateY(0); }
  50% { opacity: 1; transform: translateY(-3px); }
}

/* Reduced motion: skip the flip and show the front straight away. */
@media (prefers-reduced-motion: reduce) {
  .vc-root .vc-scene, .vc-root .vc-back-logo, .vc-root .vc-dots span { animation: none; }
  .vc-root .vc-card { animation: none; transform: rotateY(180deg); }
}
`;

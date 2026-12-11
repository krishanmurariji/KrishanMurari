// The Profile window's opening loader: a brushed-titanium visiting card,
// centred on the window's own MagicUI Ripple (BentoProfile draws it behind
// this loader, so the loader itself is transparent), flipping horizontally
// around its vertical axis in slow motion. One side carries only the logo
// (embossed), the other only the name (engraved), as Krishan chose.
//
// The card has real thickness (stacked slices between the two faces,
// visible as it turns edge-on) and a bright reflection gliding across the
// metal.
//
// Deliberately carries no email address or phone number.
//
// Scoped `<style>` with `vc-` prefixes, same as the other window loaders
// (EnvelopeLoader, ProjectsLoader), so nothing collides with index.css.
import { NAME } from './shared';

// Slices that make up the card's edge; enough that no gap shows edge-on.
const EDGE_SLICES = 10;
// One full loop (logo -> name -> logo). The first slow flip to the name
// finishes at ~1.9s, well inside BentoProfile's INTRO_MS.
const SPIN_MS = 5000;

export default function VisitingCardLoader() {
  return (
    <div
      className="vc-root"
      role="status"
      aria-live="polite"
      aria-label={`Loading profile of ${NAME}`}
    >
      <style>{CSS}</style>
      <div className="vc-tilt" aria-hidden>
        <div className="vc-card">
          {Array.from({ length: EDGE_SLICES }, (_, i) => (
            <div
              key={i}
              className="vc-slice"
              style={{ transform: `translateZ(calc(var(--vc-half) * ${(-1 + (2 * i) / (EDGE_SLICES - 1)).toFixed(3)}))` }}
            />
          ))}
          <div className="vc-face vc-front">
            <span className="vc-logo" />
            <span className="vc-sweep" />
          </div>
          <div className="vc-face vc-back">
            <span className="vc-name">{NAME}</span>
            <span className="vc-sweep" />
          </div>
        </div>
      </div>
    </div>
  );
}

const CSS = `
.vc-root {
  --vc-half: 2px;
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  perspective: 1200px;
}

.vc-root .vc-tilt {
  position: relative;
  width: min(300px, 72%);
  aspect-ratio: 300 / 176;
  transform-style: preserve-3d;
  animation: vcIn .6s cubic-bezier(.2,.8,.2,1) both;
}
.vc-root .vc-card {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  animation: vcFlip ${SPIN_MS}ms cubic-bezier(.45,0,.25,1) .3s infinite;
}
.vc-root .vc-slice {
  position: absolute;
  inset: 0;
  border-radius: 12px;
  background: linear-gradient(180deg, #8d9197, #5f6369 50%, #8d9197);
}
.vc-root .vc-face {
  position: absolute;
  inset: 0;
  border-radius: 12px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  /* Brushed titanium: fine horizontal grain over a cool metallic ramp. */
  background:
    repeating-linear-gradient(90deg, rgba(255,255,255,.05) 0 1px, rgba(0,0,0,.04) 1px 3px),
    linear-gradient(135deg, #c9cdd2 0%, #8e9399 35%, #d9dde1 55%, #7f848a 80%, #b5b9be 100%);
  box-shadow:
    inset 0 0 0 1px rgba(255,255,255,.35),
    0 18px 40px -16px rgba(0,0,0,.45);
}
.vc-root .vc-front { transform: translateZ(var(--vc-half)); }
.vc-root .vc-back { transform: translateZ(calc(var(--vc-half) * -1)) rotateY(180deg); container-type: inline-size; }

/* Embossed logo: the logo's own shape, lit from the top-left. */
.vc-root .vc-logo {
  width: 30%;
  aspect-ratio: 1;
  -webkit-mask: url(/android-chrome-512x512.png) center / contain no-repeat;
  mask: url(/android-chrome-512x512.png) center / contain no-repeat;
  background: linear-gradient(135deg, #6b7076, #9da2a8);
  filter: drop-shadow(1px 1px 0 rgba(255,255,255,.55)) drop-shadow(-1px -1px 0 rgba(0,0,0,.35));
}
/* Engraved name. */
.vc-root .vc-name {
  font-family: 'Cormorant Garamond', 'Playfair Display', Didot, 'Bodoni 72', Georgia, serif;
  font-size: clamp(10px, 5cqw, 15px);
  font-weight: 600;
  letter-spacing: .38em;
  padding-left: .38em;
  text-transform: uppercase;
  white-space: nowrap;
  color: #464a50;
  text-shadow: 1px 1px 0 rgba(255,255,255,.55), -1px -1px 0 rgba(0,0,0,.25);
}

/* A bright reflection gliding across the metal. */
.vc-root .vc-sweep {
  position: absolute;
  inset: -40%;
  background: linear-gradient(115deg, transparent 40%, rgba(255,255,255,.35) 50%, transparent 60%);
  mix-blend-mode: screen;
  pointer-events: none;
  animation: vcSweep ${SPIN_MS / 2}ms ease-in-out infinite;
}

/* Slow horizontal flip around the vertical axis: rest on the logo, turn
   slowly to the name, rest, turn on round to the logo. */
@keyframes vcFlip {
  0%, 6% { transform: rotateY(0deg); }
  34%, 56% { transform: rotateY(180deg); }
  84%, 100% { transform: rotateY(360deg); }
}
@keyframes vcIn {
  from { opacity: 0; transform: translateY(14px) scale(.96); }
  to { opacity: 1; transform: none; }
}
@keyframes vcSweep {
  from { transform: translateX(-60%); }
  to { transform: translateX(60%); }
}

/* Reduced motion: no flip, just the logo side at rest. */
@media (prefers-reduced-motion: reduce) {
  .vc-root .vc-tilt, .vc-root .vc-card, .vc-root .vc-sweep { animation: none; }
}
`;

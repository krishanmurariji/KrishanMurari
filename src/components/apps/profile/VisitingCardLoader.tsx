// The Profile window's opening loader: a premium visiting card spinning a
// full 360° on a tilted diagonal axis, modelled on the reference GIF Krishan
// shared. One side carries only the logo, the other only the name. Because
// the spin axis runs corner-to-corner (bottom-left to top-right), the
// landscape front turns portrait on its way round, so the name reads
// vertically on the back, as in the reference.
//
// Finish: "obsidian" — matte black stock, gold-foil logo (a metallic
// gradient painted through the logo PNG's alpha via CSS mask) and gold-foil
// spaced serif name, a gilded edge with real thickness (stacked slices
// between the two faces, visible as the card turns edge-on), and a soft
// light sweep across each face.
//
// Deliberately carries no email address or phone number.
//
// Scoped `<style>` with `vc-` prefixes, same as the other window loaders
// (EnvelopeLoader, ProjectsLoader), so nothing collides with index.css.
import { NAME } from './shared';

// Slices that make up the card's edge; enough that no gap shows edge-on.
const EDGE_SLICES = 10;
const SPIN_MS = 3000;

export default function VisitingCardLoader({ isLight = true }: { isLight?: boolean }) {
  return (
    <div
      className={`vc-root ${isLight ? 'vc-light' : 'vc-dark'}`}
      role="status"
      aria-live="polite"
      aria-label={`Loading profile of ${NAME}`}
    >
      <style>{CSS}</style>
      <div className="vc-floor" aria-hidden />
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
            <span className="vc-logo vc-foil" />
            <span className="vc-sweep" />
          </div>
          <div className="vc-face vc-back">
            <span className="vc-name vc-foil">{NAME}</span>
            <span className="vc-sweep" />
          </div>
        </div>
      </div>
    </div>
  );
}

const CSS = `
.vc-root {
  --vc-half: 2.5px;
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  perspective: 1300px;
}
.vc-dark {
  background: radial-gradient(90% 70% at 25% 0%, #3a3936 0%, #1a1918 55%, #0e0e0d 100%);
}
.vc-light {
  background: radial-gradient(90% 70% at 25% 0%, #ffffff 0%, #e6e4df 50%, #cdcac3 100%);
}

/* Resting pose: a little counter-clockwise and leaning back, as in the
   reference, so the spin reads in depth. */
.vc-root .vc-tilt {
  position: relative;
  z-index: 1;
  width: min(300px, 70%);
  aspect-ratio: 300 / 176;
  transform: rotateZ(-11deg) rotateX(16deg);
  transform-style: preserve-3d;
  animation: vcIn .6s cubic-bezier(.2,.8,.2,1) both;
}
.vc-root .vc-card {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  animation: vcSpin ${SPIN_MS}ms cubic-bezier(.7,0,.3,1) .25s infinite;
}
.vc-root .vc-slice {
  position: absolute;
  inset: 0;
  border-radius: 10px;
  background: linear-gradient(90deg, #8a6a2a, #e3b85a, #8a6a2a);
}
.vc-root .vc-face {
  position: absolute;
  inset: 0;
  border-radius: 10px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  background: radial-gradient(120% 120% at 15% 0%, #2a2a2c 0%, #121213 55%, #0a0a0b 100%);
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.06), inset 0 1px 0 rgba(255,255,255,.12);
}
.vc-root .vc-front { transform: translateZ(var(--vc-half)); }
.vc-root .vc-back { transform: translateZ(calc(var(--vc-half) * -1)) rotateY(180deg); container-type: inline-size; }

.vc-root .vc-foil {
  background: linear-gradient(115deg, #b98227 0%, #f0c75e 30%, #fff3c4 45%, #dba236 60%, #a8741a 100%);
  background-size: 250% 250%;
  animation: vcSheen ${SPIN_MS}ms ease-in-out infinite alternate;
}
.vc-root .vc-logo {
  width: 30%;
  aspect-ratio: 1;
  -webkit-mask: url(/android-chrome-512x512.png) center / contain no-repeat;
  mask: url(/android-chrome-512x512.png) center / contain no-repeat;
  filter: drop-shadow(0 1px 0 rgba(0,0,0,.6));
}
.vc-root .vc-name {
  font-family: 'Cormorant Garamond', 'Playfair Display', Didot, 'Bodoni 72', Georgia, serif;
  font-size: clamp(11px, 5.2cqw, 16px);
  font-weight: 600;
  letter-spacing: .42em;
  padding-left: .42em;
  text-transform: uppercase;
  white-space: nowrap;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

/* A soft band of light gliding across each face. */
.vc-root .vc-sweep {
  position: absolute;
  inset: -40%;
  background: linear-gradient(115deg, transparent 40%, rgba(255,255,255,.10) 50%, transparent 60%);
  mix-blend-mode: screen;
  pointer-events: none;
  animation: vcSweep ${SPIN_MS}ms ease-in-out infinite;
}

/* Contact shadow on the "floor" that shrinks as the card turns edge-on. */
.vc-root .vc-floor {
  position: absolute;
  left: 50%;
  top: calc(50% + min(112px, 21%));
  width: min(280px, 64%);
  height: 30px;
  transform: translateX(-50%);
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(0,0,0,.55), transparent);
  filter: blur(7px);
  animation: vcFloor ${SPIN_MS}ms cubic-bezier(.7,0,.3,1) .25s infinite;
}
.vc-light .vc-floor { background: radial-gradient(closest-side, rgba(0,0,0,.3), transparent); }

/* Holds briefly on each face, then turns; one loop = a full 360°. */
@keyframes vcSpin {
  0%, 12% { transform: rotate3d(1, -1, 0, 0deg); }
  44%, 60% { transform: rotate3d(1, -1, 0, 180deg); }
  92%, 100% { transform: rotate3d(1, -1, 0, 360deg); }
}
@keyframes vcFloor {
  0%, 12%, 44%, 60%, 92%, 100% { opacity: 1; transform: translateX(-50%) scaleX(1); }
  28%, 76% { opacity: .4; transform: translateX(-50%) scaleX(.5); }
}
@keyframes vcIn {
  from { opacity: 0; transform: rotateZ(-11deg) rotateX(16deg) translateY(18px) scale(.96); }
  to { opacity: 1; transform: rotateZ(-11deg) rotateX(16deg); }
}
@keyframes vcSheen {
  from { background-position: 0% 50%; }
  to { background-position: 100% 50%; }
}
@keyframes vcSweep {
  from { transform: translateX(-60%); }
  to { transform: translateX(60%); }
}

/* Reduced motion: no spin, just the logo side at rest. */
@media (prefers-reduced-motion: reduce) {
  .vc-root .vc-tilt, .vc-root .vc-card, .vc-root .vc-foil, .vc-root .vc-sweep, .vc-root .vc-floor { animation: none; }
}
`;

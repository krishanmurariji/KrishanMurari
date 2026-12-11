// The Profile window's opening loader: a premium visiting card spinning a
// full 360° on a tilted diagonal axis, modelled on the reference GIF Krishan
// shared. One side carries only the logo (gold foil, via a CSS mask over the
// site's own logo PNG), the other only the name (spaced gold-foil serif).
// Because the spin axis runs corner-to-corner (bottom-left to top-right),
// the landscape front turns portrait on its way round, so the name reads
// vertically on the back, as in the reference.
//
// Deliberately carries no email address or phone number.
//
// Scoped `<style>` with `vc-` prefixes, same as the other window loaders
// (EnvelopeLoader, ProjectsLoader), so nothing collides with index.css.
import { NAME } from './shared';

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
          <div className="vc-face vc-front">
            <span className="vc-logo" />
          </div>
          <div className="vc-face vc-back">
            <span className="vc-name">{NAME}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const SPIN_MS = 3000;

const CSS = `
.vc-root {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  perspective: 1400px;
}
.vc-dark {
  background:
    radial-gradient(120% 70% at 18% -10%, rgba(214,210,200,.55), rgba(120,116,108,.18) 45%, transparent 70%),
    linear-gradient(170deg, #4a4843 0%, #2f2d29 55%, #262521 100%);
}
.vc-light {
  background:
    radial-gradient(120% 70% at 18% -10%, rgba(255,255,255,.95), rgba(255,255,255,.35) 45%, transparent 70%),
    linear-gradient(170deg, #e4e2dd 0%, #cfccc5 60%, #c3c0b8 100%);
}

/* The resting tilt of the whole card, a little counter-clockwise like the
   reference, plus a slight lean back so the spin reads in depth. */
.vc-root .vc-tilt {
  position: relative;
  z-index: 1;
  width: min(300px, 70%);
  aspect-ratio: 300 / 176;
  transform: rotateZ(-11deg) rotateX(14deg);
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
.vc-root .vc-face {
  position: absolute;
  inset: 0;
  border-radius: 6px;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  /* Uncoated cotton stock: pale sage-white with a faint fibre texture and
     a soft light falloff, not a flat fill. */
  background:
    radial-gradient(140% 120% at 20% 0%, rgba(255,255,255,.55), transparent 60%),
    repeating-linear-gradient(115deg, rgba(0,0,0,.012) 0 2px, rgba(255,255,255,.02) 2px 4px),
    #dfe3df;
  box-shadow:
    inset 0 0 0 1px rgba(255,255,255,.35),
    0 1px 0 rgba(0,0,0,.08),
    0 26px 50px -22px rgba(0,0,0,.6);
}
.vc-root .vc-back { transform: rotateY(180deg); }

/* Gold foil: a metallic gradient painted through the logo's own alpha, with
   a slow sheen travelling across it. */
.vc-root .vc-logo {
  width: 30%;
  aspect-ratio: 1;
  -webkit-mask: url(/android-chrome-512x512.png) center / contain no-repeat;
  mask: url(/android-chrome-512x512.png) center / contain no-repeat;
  background: linear-gradient(115deg, #a8741a 0%, #e9b949 28%, #fff1b8 42%, #d99a2b 56%, #9c6a14 78%, #e3b24a 100%);
  background-size: 250% 250%;
  animation: vcSheen 2.4s ease-in-out infinite alternate;
  filter: drop-shadow(0 .5px 0 rgba(90,60,10,.35));
}
.vc-root .vc-name {
  font-family: 'Cormorant Garamond', 'Playfair Display', Didot, 'Bodoni 72', Georgia, serif;
  font-size: clamp(11px, 4.6cqw, 15px);
  font-weight: 600;
  letter-spacing: .42em;
  text-transform: uppercase;
  white-space: nowrap;
  padding-left: .42em;
  background: linear-gradient(115deg, #c4902f 0%, #e9b949 30%, #fff1b8 45%, #d99a2b 60%, #b07a1c 100%);
  background-size: 250% 250%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: vcSheen 2.4s ease-in-out infinite alternate;
}
.vc-root .vc-back { container-type: inline-size; }

/* Contact shadow on the "floor" that breathes with the spin. */
.vc-root .vc-floor {
  position: absolute;
  left: 50%;
  top: calc(50% + min(120px, 22%));
  width: min(260px, 60%);
  height: 26px;
  transform: translateX(-50%);
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(0,0,0,.35), transparent);
  filter: blur(6px);
  animation: vcFloor ${SPIN_MS}ms cubic-bezier(.7,0,.3,1) .25s infinite;
}
.vc-light .vc-floor { background: radial-gradient(closest-side, rgba(0,0,0,.22), transparent); }

/* Holds briefly on each face, then turns; one loop = a full 360°. */
@keyframes vcSpin {
  0%, 12% { transform: rotate3d(1, -1, 0, 0deg); }
  44%, 60% { transform: rotate3d(1, -1, 0, 180deg); }
  92%, 100% { transform: rotate3d(1, -1, 0, 360deg); }
}
@keyframes vcFloor {
  0%, 12%, 44%, 60%, 92%, 100% { opacity: 1; transform: translateX(-50%) scaleX(1); }
  28%, 76% { opacity: .45; transform: translateX(-50%) scaleX(.55); }
}
@keyframes vcIn {
  from { opacity: 0; transform: rotateZ(-11deg) rotateX(14deg) translateY(18px) scale(.96); }
  to { opacity: 1; transform: rotateZ(-11deg) rotateX(14deg); }
}
@keyframes vcSheen {
  from { background-position: 0% 50%; }
  to { background-position: 100% 50%; }
}

/* Reduced motion: no spin, just the logo side at rest. */
@media (prefers-reduced-motion: reduce) {
  .vc-root .vc-tilt, .vc-root .vc-card, .vc-root .vc-logo, .vc-root .vc-name, .vc-root .vc-floor { animation: none; }
}
`;

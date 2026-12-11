// The Profile window's opening loader, recreated in code from the reference
// video Krishan shared (a black-and-gold business card reveal), so the site
// ships no video file and no watermark:
//
//   1. A black textured card with a gilded edge floats in over a dark stage
//      with soft gold bokeh.
//   2. The gold logo is "drawn" round its circle by a glowing spark, then
//      flashes as it settles.
//   3. The card flips horizontally to its back: a gold frame with notched
//      corners draws itself, and the name is written in gold behind a
//      second spark.
//   4. A thin streak of light arcs over the card as the profile takes over.
//
// One side carries only the logo, the other only the name. Deliberately no
// email address or phone number.
//
// Total run ~4.7s; BentoProfile's INTRO_MS is set to match. Scoped `<style>`
// with `vc-` prefixes, like the other window loaders (EnvelopeLoader,
// ProjectsLoader), so nothing collides with index.css.
import { NAME } from './shared';

// Display face for the name, close to the reference's swash serif. Loaded
// only here (and subset to the name's letters), not site-wide in index.html,
// so no other page pays for it. React 19 hoists this <link> into <head>.
const NAME_FONT_HREF = `https://fonts.googleapis.com/css2?family=Berkshire+Swash&display=swap&text=${encodeURIComponent(NAME)}`;

const EDGE_SLICES = 8;

// Soft gold out-of-focus lights behind the card: [left %, top %, size px, delay s].
const BOKEH: [number, number, number, number][] = [
  [8, 14, 46, 0],
  [22, 6, 30, 1.2],
  [36, 20, 58, 0.6],
  [55, 8, 38, 1.8],
  [68, 22, 66, 0.3],
  [84, 10, 44, 1.4],
  [92, 34, 30, 0.9],
  [14, 42, 34, 2.1],
  [78, 48, 26, 1.6],
];

export default function VisitingCardLoader() {
  return (
    <div className="vc-root" role="status" aria-live="polite" aria-label={`Loading profile of ${NAME}`}>
      <link rel="stylesheet" href={NAME_FONT_HREF} precedence="default" />
      <style>{CSS}</style>

      <div className="vc-bokeh" aria-hidden>
        {BOKEH.map(([x, y, s, d], i) => (
          <span key={i} style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, animationDelay: `${d}s` }} />
        ))}
      </div>
      <div className="vc-floor" aria-hidden />

      <div className="vc-float" aria-hidden>
        <div className="vc-tilt">
          <div className="vc-card">
            {Array.from({ length: EDGE_SLICES }, (_, i) => (
              <div
                key={i}
                className="vc-slice"
                style={{ transform: `translateZ(calc(var(--vc-half) * ${(-1 + (2 * i) / (EDGE_SLICES - 1)).toFixed(3)}))` }}
              />
            ))}

            <div className="vc-face vc-front">
              <div className="vc-logo-wrap">
                <span className="vc-logo-reveal">
                  <span className="vc-logo" />
                </span>
                <span className="vc-orbit">
                  <span className="vc-spark" />
                </span>
              </div>
            </div>

            <div className="vc-face vc-back">
              <svg className="vc-frame" viewBox="0 0 300 176" preserveAspectRatio="none">
                <path
                  pathLength={1}
                  d="M24 12 H276 A12 12 0 0 0 288 24 V152 A12 12 0 0 0 276 164 H24 A12 12 0 0 0 12 152 V24 A12 12 0 0 0 24 12 Z"
                />
              </svg>
              <div className="vc-name-wrap">
                <span className="vc-name">{NAME}</span>
                <span className="vc-pen" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <svg className="vc-streak" viewBox="0 0 400 200" aria-hidden>
        <path pathLength={1} d="M70 150 C 90 40, 250 10, 340 60" />
      </svg>
    </div>
  );
}

const CSS = `
@property --vc-a {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}

.vc-root {
  --vc-half: 2.5px;
  --vc-gold: linear-gradient(115deg, #a8741a 0%, #f3cf72 32%, #fff4cf 46%, #e0a93e 62%, #9c6a14 100%);
  position: absolute;
  inset: 0;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  perspective: 1200px;
  background: radial-gradient(80% 70% at 50% 35%, #2b2721 0%, #151311 60%, #0b0a09 100%);
}

/* ---------- stage ---------- */
.vc-root .vc-bokeh { position: absolute; inset: 0; }
.vc-root .vc-bokeh span {
  position: absolute;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(232,196,128,.38) 0%, rgba(232,196,128,.16) 55%, transparent 72%);
  filter: blur(1.5px);
  animation: vcBokeh 6s ease-in-out infinite alternate;
}
.vc-root .vc-floor {
  position: absolute;
  left: 0; right: 0; bottom: 0;
  height: 30%;
  background:
    radial-gradient(40% 60% at 50% 0%, rgba(0,0,0,.55), transparent 70%),
    linear-gradient(180deg, rgba(20,18,16,0), #0d0c0b 40%);
}

/* ---------- card ---------- */
.vc-root .vc-float {
  position: relative;
  z-index: 1;
  width: min(380px, 78%);
  aspect-ratio: 300 / 176;
  transform-style: preserve-3d;
  animation: vcIn .7s cubic-bezier(.2,.8,.2,1) both, vcBob 3.2s ease-in-out .7s infinite alternate;
}
.vc-root .vc-tilt {
  width: 100%;
  height: 100%;
  transform: rotateX(20deg) rotateZ(-7deg);
  transform-style: preserve-3d;
}
.vc-root .vc-card {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  animation: vcFlip .95s cubic-bezier(.55,0,.2,1) 2s both;
}
.vc-root .vc-slice {
  position: absolute;
  inset: 0;
  border-radius: 6px;
  background: linear-gradient(90deg, #7d5d22, #e6be62, #7d5d22);
}
.vc-root .vc-face {
  position: absolute;
  inset: 0;
  border-radius: 6px;
  overflow: hidden;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  /* Black cotton stock with a faint fibre texture and a soft top light. */
  background:
    radial-gradient(120% 90% at 30% 0%, rgba(255,255,255,.07), transparent 60%),
    repeating-radial-gradient(circle at 30% 40%, rgba(255,255,255,.018) 0 1px, transparent 1px 3px),
    repeating-linear-gradient(35deg, rgba(255,255,255,.012) 0 1px, transparent 1px 4px),
    #161616;
  box-shadow: inset 0 0 0 1px rgba(230,190,98,.18), 0 30px 50px -24px rgba(0,0,0,.9);
}
.vc-root .vc-front { transform: translateZ(var(--vc-half)); }
.vc-root .vc-back { transform: translateZ(calc(var(--vc-half) * -1)) rotateY(180deg); }

/* ---------- front: logo drawn by a spark ---------- */
.vc-root .vc-logo-wrap { position: relative; width: 36%; aspect-ratio: 1; }
.vc-root .vc-logo-reveal {
  position: absolute;
  inset: 0;
  -webkit-mask: conic-gradient(#000 var(--vc-a), transparent 0);
  mask: conic-gradient(#000 var(--vc-a), transparent 0);
  animation: vcDraw 1.2s cubic-bezier(.45,0,.4,1) .45s both;
}
.vc-root .vc-logo {
  position: absolute;
  inset: 0;
  -webkit-mask: url(/android-chrome-512x512.png) center / contain no-repeat;
  mask: url(/android-chrome-512x512.png) center / contain no-repeat;
  background: var(--vc-gold);
  background-size: 220% 220%;
  animation: vcSheen 2.6s ease-in-out infinite alternate, vcFlash .6s ease-out 1.55s both;
}
.vc-root .vc-orbit {
  position: absolute;
  inset: 4%;
  animation: vcOrbit 1.2s cubic-bezier(.45,0,.4,1) .45s both;
}
.vc-root .vc-spark,
.vc-root .vc-pen {
  position: absolute;
  width: 10px;
  height: 10px;
  margin: -5px 0 0 -5px;
  border-radius: 50%;
  background: radial-gradient(circle, #fff 0%, #ffe9a8 30%, rgba(255,200,90,.5) 55%, transparent 72%);
  box-shadow: 0 0 12px 4px rgba(255,205,110,.65), 0 0 28px 8px rgba(255,180,60,.3);
}
.vc-root .vc-spark { left: 50%; top: 0; }

/* ---------- back: frame + name written in gold ---------- */
.vc-root .vc-frame {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.vc-root .vc-frame path {
  fill: none;
  stroke: #d9ad55;
  stroke-width: 1.2;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: vcStroke .8s ease-out 2.75s both;
}
.vc-root .vc-name-wrap { position: relative; container-type: inline-size; width: 84%; display: flex; justify-content: center; }
.vc-root .vc-name {
  font-family: 'Berkshire Swash', 'Playfair Display', Georgia, serif;
  font-size: clamp(16px, 11cqw, 30px);
  line-height: 1.25;
  white-space: nowrap;
  background: var(--vc-gold);
  background-size: 220% 220%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 1px 0 #6e4c12) drop-shadow(0 2px 2px rgba(0,0,0,.6));
  clip-path: inset(-20% 100% -20% 0);
  animation: vcWrite 1.1s cubic-bezier(.5,0,.5,1) 2.95s both, vcSheen 2.6s ease-in-out infinite alternate;
}
.vc-root .vc-pen {
  top: 55%;
  left: 8%;
  opacity: 0;
  animation: vcPen 1.1s cubic-bezier(.5,0,.5,1) 2.95s both;
}

/* ---------- light streak over the card ---------- */
.vc-root .vc-streak {
  position: absolute;
  z-index: 2;
  left: 50%;
  top: 50%;
  width: min(500px, 98%);
  transform: translate(-50%, -62%);
  overflow: visible;
  pointer-events: none;
}
.vc-root .vc-streak path {
  fill: none;
  stroke: #ffe3a0;
  stroke-width: 1.6;
  stroke-linecap: round;
  filter: drop-shadow(0 0 4px rgba(255,200,100,.9)) drop-shadow(0 0 10px rgba(255,170,60,.5));
  stroke-dasharray: .25 1;
  stroke-dashoffset: .25;
  opacity: 0;
  animation: vcStreak .95s ease-in-out 3.75s both;
}

/* ---------- timeline ---------- */
@keyframes vcIn {
  from { opacity: 0; transform: translateY(22px) scale(.94); }
  to { opacity: 1; transform: none; }
}
@keyframes vcBob {
  from { translate: 0 0; }
  to { translate: 0 -6px; }
}
@keyframes vcDraw { from { --vc-a: 0deg; } to { --vc-a: 360deg; } }
@keyframes vcOrbit {
  0% { transform: rotate(0deg); opacity: 0; }
  8% { opacity: 1; }
  88% { opacity: 1; }
  100% { transform: rotate(360deg); opacity: 0; }
}
@keyframes vcFlash {
  0% { filter: brightness(1); }
  35% { filter: brightness(1.45) drop-shadow(0 0 10px rgba(255,210,120,.8)); }
  100% { filter: brightness(1) drop-shadow(0 1px 0 rgba(0,0,0,.6)); }
}
@keyframes vcSheen {
  from { background-position: 0% 50%; }
  to { background-position: 100% 50%; }
}
@keyframes vcFlip {
  from { transform: rotateY(0deg); }
  to { transform: rotateY(180deg); }
}
@keyframes vcStroke { to { stroke-dashoffset: 0; } }
@keyframes vcWrite { to { clip-path: inset(-20% -5% -20% 0); } }
@keyframes vcPen {
  0% { left: 6%; opacity: 0; }
  10% { opacity: 1; }
  85% { opacity: 1; }
  100% { left: 96%; opacity: 0; }
}
@keyframes vcStreak {
  0% { stroke-dashoffset: .25; opacity: 0; }
  15% { opacity: 1; }
  80% { opacity: 1; }
  100% { stroke-dashoffset: -1; opacity: 0; }
}
@keyframes vcBokeh {
  from { transform: translateY(0) scale(1); opacity: .65; }
  to { transform: translateY(-10px) scale(1.08); opacity: 1; }
}

/* Reduced motion: skip the show and rest on the finished name side. */
@media (prefers-reduced-motion: reduce) {
  .vc-root *, .vc-root .vc-float { animation: none !important; }
  .vc-root .vc-card { transform: rotateY(180deg); }
  .vc-root .vc-name { clip-path: none; }
  .vc-root .vc-frame path { stroke-dashoffset: 0; }
  .vc-root .vc-orbit, .vc-root .vc-pen, .vc-root .vc-streak { display: none; }
}
`;

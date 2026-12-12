// The Profile window's opening loader: Krishan's own business-card reveal
// video (black card, gold logo drawn in, flip, gold name written in, light
// streak), played once, muted, before the profile grid fades in. Krishan
// asked for the real video over a CSS recreation for its realism.
//
// The video is AI-generated (Gemini) and carries Gemini's watermark in its
// bottom-right corner. That watermark is a provenance mark, so the frame is
// shown whole: `object-fit: contain` (never `cover`, which would crop the
// corner on a window narrower than 16:9). Any space the 16:9 frame leaves
// (phones, tall windows) is filled by a blurred, dimmed copy of the same
// footage behind it, so there are no hard letterbox bars. A clean export from Krishan's own Gemini/Veo account can be
// dropped in at the same paths later with no code change.
//
// Files (public/videos/profile/): business-card.webm (VP9) and .mp4
// (H.264, faststart) for landscape boxes, business-card-portrait.* (9:16)
// for tall ones, re-encoded from the originals with the audio
// stripped; business-card-poster.jpg (first frame, shown until playback
// starts) and business-card-final.jpg (last frame, shown instead of the
// video under prefers-reduced-motion).
//
// `onDone` fires when the video ends, or right away if it can't play
// (error, or autoplay refused), so a failure never strands the visitor on
// the loader; BentoProfile also keeps its own upper-bound timer.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NAME } from './shared';
import { usePrefersReducedMotion } from '../../../lib/useReducedMotion';

const SRC = '/videos/profile/business-card';
// 9:16 version for tall windows (phones, portrait tablets), so the video
// fills the window there instead of sitting in a blurred band.
const PORTRAIT_SRC = `${SRC}-portrait`;

// Picked from the loader's own box, not the screen: the Profile window is a
// landscape box on desktop even on a tall monitor, and a tall box on phones.
function pickSource(el: HTMLElement | null): string {
  if (!el) return SRC;
  const { width, height } = el.getBoundingClientRect();
  return height > width ? PORTRAIT_SRC : SRC;
}
// How long the finished card rests on screen under reduced motion.
const REDUCED_MOTION_HOLD_MS = 1800;

export default function VisitingCardLoader({ onDone }: { onDone?: () => void }) {
  const reduced = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  // Picked once, before first paint (layout effect), from the loader's
  // measured box; not re-picked on resize, since switching files
  // mid-playback would restart it.
  const [src, setSrc] = useState<string | null>(null);
  useLayoutEffect(() => setSrc(pickSource(rootRef.current)), []);
  // Keep the latest callback without restarting the effects below.
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (!src) return;
    if (reduced) {
      const t = window.setTimeout(() => doneRef.current?.(), REDUCED_MOTION_HOLD_MS);
      return () => window.clearTimeout(t);
    }
    const v = videoRef.current;
    if (!v) return;
    // Some browsers ignore the autoplay attribute on a re-mounted element;
    // ask explicitly, and move on if playback is refused.
    v.play()?.catch(() => doneRef.current?.());
  }, [reduced, src]);

  return (
    <div ref={rootRef} className="vc-root" role="status" aria-live="polite" aria-label={`Loading profile of ${NAME}`}>
      <style>{CSS}</style>
      {!src ? null : reduced ? (
        <>
          <img className="vc-backdrop" src={`${src}-final.jpg`} alt="" draggable={false} />
          <img className="vc-media" src={`${src}-final.jpg`} alt="" draggable={false} />
        </>
      ) : (
        <>
          {/* Fills whatever the 16:9 frame doesn't cover (portrait phones,
              tall or narrow windows) with the same footage, blurred and
              dimmed, so there are no hard bars; the sharp copy on top is
              always shown whole. */}
          <video className="vc-backdrop" autoPlay muted playsInline loop preload="auto" aria-hidden tabIndex={-1} disablePictureInPicture>
            <source src={`${src}.webm`} type="video/webm" />
            <source src={`${src}.mp4`} type="video/mp4" />
          </video>
          <video
            ref={videoRef}
            className="vc-media"
            poster={`${src}-poster.jpg`}
            autoPlay
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
            aria-hidden
            tabIndex={-1}
            onEnded={() => doneRef.current?.()}
          >
            <source src={`${src}.webm`} type="video/webm" />
            {/* With <source> children the error fires on the source, not the
                <video>; the last one failing means nothing can play. */}
            <source src={`${src}.mp4`} type="video/mp4" onError={() => doneRef.current?.()} />
          </video>
        </>
      )}
    </div>
  );
}

const CSS = `
.vc-root {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: #0b0a09;
  display: flex;
  align-items: center;
  justify-content: center;
}
.vc-root .vc-backdrop {
  position: absolute;
  inset: -8%;
  width: 116%;
  height: 116%;
  object-fit: cover;
  filter: blur(28px) brightness(.55) saturate(1.1);
  pointer-events: none;
}
.vc-root .vc-media {
  position: relative;
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
}
`;

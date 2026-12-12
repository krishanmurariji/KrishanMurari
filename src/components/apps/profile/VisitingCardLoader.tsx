// The Profile window's opening loader: Krishan's own business-card reveal
// video (black card, gold logo drawn in, flip, gold name written in, light
// streak), played once, muted, before the profile grid fades in. Krishan
// asked for the real video over a CSS recreation for its realism.
//
// The video is AI-generated (Gemini) and carries Gemini's watermark in its
// bottom-right corner. That watermark is a provenance mark, so the frame is
// shown whole: `object-fit: contain` (never `cover`, which would crop the
// corner on a window narrower than 16:9). Any space the 16:9 frame leaves
// (wide-but-tall windows) is filled by a blurred, dimmed copy of the same
// footage behind it, so there are no hard letterbox bars. Portrait screens
// get their own 9:16 version instead (see PORTRAIT_SRC), whose watermark
// sits where `cover` keeps it. A clean export from Krishan's own Gemini/Veo
// account can be dropped in at the same paths later with no code change.
//
// Files (public/videos/profile/): business-card.webm (VP9) and .mp4
// (H.264, faststart) re-encoded from the original at 1280px with the audio
// stripped; business-card-poster.jpg (first frame, shown until playback
// starts) and business-card-final.jpg (last frame, shown instead of the
// video under prefers-reduced-motion).
//
// `onDone` fires when the video ends, or right away if it can't play
// (error, or autoplay refused), so a failure never strands the visitor on
// the loader; BentoProfile also keeps its own upper-bound timer.
import { useEffect, useRef, useState } from 'react';
import { NAME } from './shared';
import { usePrefersReducedMotion } from '../../../lib/useReducedMotion';

const SRC = '/videos/profile/business-card';
// A 9:16 version for portrait screens (phones), so the video fills the
// window there instead of floating in the middle with empty space above
// and below: Krishan's own portrait cut of the same animation (Gemini), with
// the name set on two lines. Shown with `cover`, anchored low (see
// .vc-portrait below), because a phone's window is usually a little wider
// than 9:16, so filling it trims the top or bottom. In the 720x1280 frame
// the card spans y ~300-950 and Gemini's watermark sits at ~(600, 1160);
// anchoring at 80% keeps both in view for windows from about 1:2 up to
// about 4:5 wide.
const PORTRAIT_SRC: string | null = `${SRC}-portrait`;

function pickSource(): string {
  if (!PORTRAIT_SRC || typeof window === 'undefined' || !window.matchMedia) return SRC;
  return window.matchMedia('(orientation: portrait)').matches ? PORTRAIT_SRC : SRC;
}
// How long the finished card rests on screen under reduced motion.
const REDUCED_MOTION_HOLD_MS = 1800;

export default function VisitingCardLoader({ onDone }: { onDone?: () => void }) {
  const reduced = usePrefersReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  // Picked once at mount: switching files mid-playback would restart it.
  const [src] = useState(pickSource);
  // The portrait file is made to be cropped to fill (see PORTRAIT_SRC);
  // the 16:9 one is always shown whole over its blurred backdrop.
  const portrait = src === PORTRAIT_SRC;
  // Keep the latest callback without restarting the effects below.
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (reduced) {
      const t = window.setTimeout(() => doneRef.current?.(), REDUCED_MOTION_HOLD_MS);
      return () => window.clearTimeout(t);
    }
    const v = videoRef.current;
    if (!v) return;
    // Some browsers ignore the autoplay attribute on a re-mounted element;
    // ask explicitly, and move on if playback is refused.
    v.play()?.catch(() => doneRef.current?.());
  }, [reduced]);

  return (
    <div className={`vc-root${portrait ? ' vc-portrait' : ''}`} role="status" aria-live="polite" aria-label={`Loading profile of ${NAME}`}>
      <style>{CSS}</style>
      {reduced ? (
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
          {!portrait && (
          <video className="vc-backdrop" autoPlay muted playsInline loop preload="auto" aria-hidden tabIndex={-1} disablePictureInPicture>
            <source src={`${src}.webm`} type="video/webm" />
            <source src={`${src}.mp4`} type="video/mp4" />
          </video>
          )}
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
.vc-portrait .vc-media { object-fit: cover; object-position: 50% 80%; }
.vc-portrait .vc-backdrop { display: none; }
`;

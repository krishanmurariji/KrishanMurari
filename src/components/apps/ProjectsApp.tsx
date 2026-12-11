// Content for the dock's "Portfolio" window (see APP_BODIES in
// AppWindow.tsx). One project at a time: its demo video on top, and a case
// study under it (the problem, what Krishan built, highlights, stack and
// links). A row of project tabs lets a visitor jump straight to any one;
// the video still auto-advances to the next project when it ends.
//
// The projects and their copy come from src/data/projects.ts, so the window
// renders instantly with no network call. GitHub is only asked for two
// optional extras (latest release tag, language mix); if GitHub is slow or
// rate-limited the card simply shows without them.
import { useEffect, useRef, useState } from 'react';
import { PROJECTS, GITHUB_USER, type PortfolioProject } from '../../data/projects';
import { fetchRepoExtras, type RepoExtras } from '../../lib/github-projects';
import { usePrefersReducedMotion } from '../../lib/useReducedMotion';

function PlayIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" {...props}>
      <polygon points="6 3 20 12 6 21 6 3" />
    </svg>
  );
}
function PauseIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" {...props}>
      <rect x="5" y="3" width="5" height="18" rx="1" />
      <rect x="14" y="3" width="5" height="18" rx="1" />
    </svg>
  );
}
function PrevIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" {...props}>
      <polygon points="19 20 9 12 19 4 19 20" />
      <rect x="5" y="4" width="2" height="16" />
    </svg>
  );
}
function NextIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" {...props}>
      <polygon points="5 4 15 12 5 20 5 4" />
      <rect x="17" y="4" width="2" height="16" />
    </svg>
  );
}

const glassButton = {
  background: 'rgba(10,10,14,0.55)',
  backdropFilter: 'blur(10px)',
  WebkitBackdropFilter: 'blur(10px)',
} as const;

function useRepoExtras(project: PortfolioProject): RepoExtras | null {
  const [extras, setExtras] = useState<RepoExtras | null>(null);
  useEffect(() => {
    let cancelled = false;
    setExtras(null);
    fetchRepoExtras(project.repo)
      .then((e) => {
        if (!cancelled) setExtras(e);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [project.repo]);
  return extras;
}

function ProjectShowcase({ isLight }: { isLight: boolean }) {
  const [index, setIndex] = useState(0);
  const reducedMotion = usePrefersReducedMotion();
  // With reduced motion the demo waits for a press instead of autoplaying.
  const [playing, setPlaying] = useState(!reducedMotion);
  const videoRef = useRef<HTMLVideoElement>(null);

  const current = PROJECTS[index % PROJECTS.length];
  const extras = useRepoExtras(current);

  useEffect(() => {
    if (reducedMotion) return;
    videoRef.current?.play().catch(() => {
      // Autoplay can be refused in some embedding contexts; the video sits
      // on its first frame and the onPlay/onPause handlers keep `playing`
      // honest either way.
    });
  }, [index, reducedMotion]);

  const count = PROJECTS.length;
  const next = () => setIndex((i) => (i + 1) % count);
  const prev = () => setIndex((i) => (i - 1 + count) % count);
  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  const textPrimary = isLight ? '#1c1c1e' : '#ffffff';
  const textMuted = isLight ? 'text-black/60' : 'text-white/65';
  const labelClass = isLight ? 'text-black/45' : 'text-white/45';
  const border = isLight ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.14)';
  const chipBg = isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.08)';
  const outlineBtnText = isLight ? 'text-black/80' : 'text-white/85';
  const outlineBtnHover = isLight ? 'hover:bg-black/5' : 'hover:bg-white/10';
  const accent = extras?.languages[0]?.color ?? (isLight ? '#1c1c1e' : '#ffffff');
  const accentText = extras?.languages[0] ? '#000000' : isLight ? '#ffffff' : '#000000';

  return (
    <div className="px-5 pb-6">
      {/* Project tabs: every project is one click away, and the visitor can
          see at a glance how many there are. */}
      <div role="tablist" aria-label="Projects" className="mb-3 flex flex-wrap gap-2">
        {PROJECTS.map((p, i) => {
          const selected = i === index % count;
          return (
            <button
              key={p.slug}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="project-panel"
              onClick={() => setIndex(i)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${selected ? '' : outlineBtnHover}`}
              style={{
                border: `1px solid ${selected ? 'transparent' : border}`,
                background: selected ? (isLight ? '#1c1c1e' : '#ffffff') : 'transparent',
                color: selected ? (isLight ? '#ffffff' : '#000000') : textPrimary,
              }}
            >
              {p.title}
            </button>
          );
        })}
      </div>

      {/* Video stage. Controls stay hidden until hover or keyboard focus so
          the loop reads as ambient at rest. */}
      <div className="group relative h-[300px] overflow-hidden rounded-2xl bg-black">
        <video
          key={current.slug}
          ref={videoRef}
          src={current.video}
          autoPlay={!reducedMotion}
          muted
          playsInline
          preload="metadata"
          aria-label={`${current.title} demo video`}
          onEnded={next}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className="h-full w-full object-contain"
        />

        <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-4 pb-4 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
          <button
            type="button"
            aria-label="Previous project"
            onClick={prev}
            className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:scale-105 hover:text-white"
            style={glassButton}
          >
            <PrevIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={playing ? 'Pause demo' : 'Play demo'}
            onClick={togglePlay}
            className="flex h-11 w-11 items-center justify-center rounded-full text-black transition hover:scale-105"
            style={{ background: '#ffffff' }}
          >
            {playing ? <PauseIcon className="h-[18px] w-[18px]" /> : <PlayIcon className="ml-0.5 h-[18px] w-[18px]" />}
          </button>
          <button
            type="button"
            aria-label="Next project"
            onClick={next}
            className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:scale-105 hover:text-white"
            style={glassButton}
          >
            <NextIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Case study for the project on screen. */}
      <article id="project-panel" role="tabpanel" aria-label={current.title} className="mt-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xl font-bold" style={{ color: textPrimary }}>
            {current.title}
          </h3>
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${textMuted}`} style={{ background: chipBg }}>
            {current.platform}
          </span>
          {extras?.releaseTag && (
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${textMuted}`} style={{ background: chipBg }}>
              {extras.releaseTag}
            </span>
          )}
        </div>
        <p className={`mt-1 text-sm font-medium ${textMuted}`}>{current.tagline}</p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <h4 className={`text-[11px] font-semibold uppercase tracking-wider ${labelClass}`}>The problem</h4>
            <p className={`mt-1 text-sm leading-relaxed ${textMuted}`}>{current.problem}</p>
          </div>
          <div>
            <h4 className={`text-[11px] font-semibold uppercase tracking-wider ${labelClass}`}>What I built</h4>
            <p className={`mt-1 text-sm leading-relaxed ${textMuted}`}>{current.role}</p>
          </div>
        </div>

        <h4 className={`mt-4 text-[11px] font-semibold uppercase tracking-wider ${labelClass}`}>Highlights</h4>
        <ul className={`mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed ${textMuted}`}>
          {current.highlights.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>

        <ul aria-label="Tech stack" className="mt-4 flex flex-wrap gap-1.5">
          {current.stack.map((s) => (
            <li
              key={s}
              className={`rounded-md px-2 py-1 text-[11px] font-medium ${textMuted}`}
              style={{ background: chipBg }}
            >
              {s}
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap gap-2">
          {current.primaryLink && (
            <a
              href={current.primaryLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full px-4 py-2 text-xs font-semibold transition hover:brightness-110"
              style={{ background: accent, color: accentText }}
            >
              {current.primaryLink.label} ↗
            </a>
          )}
          <a
            href={current.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${outlineBtnText} ${outlineBtnHover}`}
            style={{ border: `1px solid ${border}` }}
          >
            View on GitHub ↗
          </a>
          {/* The project's own page (built by dev/project-pages.ts): a plain,
              shareable link with the same write-up, for posts and resumes. */}
          <a
            href={`/projects/${current.slug}/`}
            target="_blank"
            rel="noopener"
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${outlineBtnText} ${outlineBtnHover}`}
            style={{ border: `1px solid ${border}` }}
          >
            Project page ↗
          </a>
        </div>
      </article>
    </div>
  );
}

export default function ProjectsApp({ isLight = true }: { isLight?: boolean }) {
  const bg = isLight ? '#f4f3f7' : '#0c0c10';
  const headingClass = isLight ? 'text-[#1c1c1e]' : 'text-white';
  const subTextClass = isLight ? 'text-black/50' : 'text-white/50';

  return (
    <div data-lenis-prevent className="no-scrollbar h-full w-full overflow-y-auto" style={{ background: bg }}>
      <div className="px-6 pb-3 pt-6">
        <h2 className={`text-lg font-semibold ${headingClass}`}>Projects</h2>
        <p className={`mt-0.5 text-xs ${subTextClass}`}>
          Things I've designed and built. More on{' '}
          <a
            href={`https://github.com/${GITHUB_USER}`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
          >
            GitHub
          </a>
          .
        </p>
      </div>
      <ProjectShowcase isLight={isLight} />
    </div>
  );
}

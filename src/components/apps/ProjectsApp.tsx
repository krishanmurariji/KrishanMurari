// Content for the dock's "Projects" window (see APP_BODIES in
// AppWindow.tsx) — a hand-picked set of repos (see SHOWN_REPOS in
// src/lib/github-projects.ts), fetched live from GitHub at runtime. One
// project is shown at a time, full width: its demo video plays to
// completion, then both the video and the info panel below it (name,
// description, languages, Fork/Live/Code) advance together to the next
// project, looping through all four forever. No live-site preview or
// per-project card grid — just the video and that one panel, in sync.
import { useEffect, useRef, useState } from 'react';
import { fetchLiveProjects, GITHUB_USER, FALLBACK_LANGUAGE_COLOR, type Project } from '../../lib/github-projects';

// Demo recordings, keyed by repo name (matching SHOWN_REPOS in
// github-projects.ts). A repo with no entry here is skipped by the
// showcase entirely — nothing to play or show for it.
const PROJECT_VIDEOS: Record<string, string> = {
  noor: '/videos/noor-demo.mp4',
  'ally-releases': '/videos/ally-demo.mp4',
  smallmart: '/videos/smallmart-demo.mp4',
  'horilla-ai-recruitment': '/videos/horilla-demo.mp4',
};

function ProjectShowcase({ projects, isLight }: { projects: Project[]; isLight: boolean }) {
  const playable = projects.filter((p) => PROJECT_VIDEOS[p.name.toLowerCase()]);
  const [index, setIndex] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  const current = playable[index % Math.max(playable.length, 1)];

  useEffect(() => {
    videoRef.current?.play().catch(() => {
      // Autoplay can be refused in some embedding contexts; the video just
      // sits on its first frame until a user interacts with it.
    });
  }, [index]);

  if (!current) return null;

  const next = () => setIndex((i) => (i + 1) % playable.length);

  const textPrimary = isLight ? '#1c1c1e' : '#ffffff';
  const textMuted = isLight ? 'text-black/55' : 'text-white/60';
  const outlineBtnBorder = isLight ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.14)';
  const outlineBtnText = isLight ? 'text-black/80' : 'text-white/85';
  const outlineBtnHover = isLight ? 'hover:bg-black/5' : 'hover:bg-white/10';

  return (
    <div className="px-5 pb-6">
      {/* Video stage */}
      <div className="relative h-[320px] overflow-hidden rounded-2xl bg-black">
        <video
          key={current.id}
          ref={videoRef}
          src={PROJECT_VIDEOS[current.name.toLowerCase()]}
          autoPlay
          muted
          playsInline
          onEnded={next}
          className="h-full w-full object-contain"
        />

        {playable.length > 1 && (
          <div className="absolute right-4 top-4 flex gap-1.5">
            {playable.map((p, i) => (
              <button
                key={p.id}
                type="button"
                aria-label={`Play ${p.name} demo`}
                onClick={() => setIndex(i)}
                className="h-1.5 rounded-full transition-all"
                style={{ width: i === index % playable.length ? 20 : 8, background: i === index % playable.length ? '#ffffff' : 'rgba(255,255,255,0.4)' }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Info panel for whoever's playing right now — full width, one
          project at a time, swapping in step with the video above. */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-xl font-bold" style={{ color: textPrimary }}>
            {current.name}
          </h3>
          <p className={`mt-1.5 max-w-2xl text-sm leading-relaxed ${textMuted}`}>{current.description}</p>

          {current.languages.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-3">
              {current.languages.map((lang) => (
                <span key={lang.name} className={`flex items-center gap-1.5 text-xs font-medium ${textMuted}`}>
                  <span className="h-2 w-2 rounded-full" style={{ background: lang.color }} />
                  {lang.name}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex shrink-0 gap-2">
          <a
            href={`${current.repoUrl}/fork`}
            target="_blank"
            rel="noopener noreferrer"
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${outlineBtnText} ${outlineBtnHover}`}
            style={{ border: `1px solid ${outlineBtnBorder}` }}
          >
            Fork
          </a>
          {current.homepage && (
            <a
              href={current.homepage}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full px-4 py-2 text-xs font-semibold text-black transition hover:brightness-110"
              style={{ background: current.languages[0]?.color ?? FALLBACK_LANGUAGE_COLOR }}
            >
              Live ↗
            </a>
          )}
          <a
            href={current.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${outlineBtnText} ${outlineBtnHover}`}
            style={{ border: `1px solid ${outlineBtnBorder}` }}
          >
            Code
          </a>
        </div>
      </div>
    </div>
  );
}

export default function ProjectsApp({ isLight = true }: { isLight?: boolean }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchLiveProjects()
      .then((p) => {
        if (cancelled) return;
        setProjects(p);
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load projects.');
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const bg = isLight ? '#f4f3f7' : '#0c0c10';
  const headingClass = isLight ? 'text-[#1c1c1e]' : 'text-white';
  const subTextClass = isLight ? 'text-black/50' : 'text-white/50';

  return (
    <div data-lenis-prevent className="no-scrollbar h-full w-full overflow-y-auto" style={{ background: bg }}>
      <div className="px-6 pb-2 pt-6">
        <h2 className={`text-lg font-semibold ${headingClass}`}>Projects</h2>
      </div>

      {status === 'loading' && (
        <div className={`flex items-center justify-center gap-2 py-16 text-sm ${subTextClass}`}>
          <span
            className="h-4 w-4 animate-spin rounded-full border-2"
            style={{ borderColor: isLight ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.2)', borderTopColor: isLight ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.7)' }}
          />
          Loading projects&hellip;
        </div>
      )}

      {status === 'error' && (
        <div className={`flex flex-col items-center gap-2 py-16 text-center text-sm ${subTextClass}`}>
          <p>{error}</p>
          <a
            href={`https://github.com/${GITHUB_USER}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`underline underline-offset-2 ${isLight ? 'text-black/80' : 'text-white/80'}`}
          >
            View on GitHub instead ↗
          </a>
        </div>
      )}

      {status === 'ready' && projects.length === 0 && (
        <div className={`py-16 text-center text-sm ${subTextClass}`}>No public projects with a live URL yet.</div>
      )}

      {status === 'ready' && projects.length > 0 && <ProjectShowcase projects={projects} isLight={isLight} />}
    </div>
  );
}

// Content for the dock's "Projects" window (see APP_BODIES in
// AppWindow.tsx) — a hand-picked set of repos (see SHOWN_REPOS in
// src/lib/github-projects.ts), fetched live from GitHub at runtime so each
// card's language mix/commit count/latest release stay current without a
// rebuild, but which repos show at all is curated. A single shared video
// stage at the top plays each project's own demo recording to completion,
// then advances to the next, looping through all four forever — replacing
// an earlier attempt at a live per-card preview (an <iframe> of each
// homepage) that didn't read well. Below it, the cards carry the metadata:
// language mix, latest release, commit count, fork source, and topics.
import { useEffect, useRef, useState } from 'react';
import { fetchLiveProjects, GITHUB_USER, FALLBACK_LANGUAGE_COLOR, type Project } from '../../lib/github-projects';

// Demo recordings for the shared video stage, keyed by repo name (matching
// SHOWN_REPOS in github-projects.ts). A repo with no entry here just gets
// skipped by the showcase — it still shows as a card below, minus a video.
const PROJECT_VIDEOS: Record<string, string> = {
  noor: '/videos/noor-demo.mp4',
  'ally-releases': '/videos/ally-demo.mp4',
  smallmart: '/videos/smallmart-demo.mp4',
  'horilla-ai-recruitment': '/videos/horilla-demo.mp4',
};

// A flat hex->darker-hex blend for the card hero gradient's second stop —
// there's no hand-curated dark variant for every language color, so this
// derives one instead of guessing at more hex pairs.
function darken(hex: string, amount: number): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!match) return hex;
  const num = parseInt(match[1], 16);
  const channel = (shift: number) => Math.round(((num >> shift) & 0xff) * (1 - amount));
  return `#${[16, 8, 0].map((shift) => channel(shift).toString(16).padStart(2, '0')).join('')}`;
}

function ProjectVideoShowcase({ projects, isLight }: { projects: Project[]; isLight: boolean }) {
  const playable = projects.filter((p) => PROJECT_VIDEOS[p.name.toLowerCase()]);
  const [index, setIndex] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Clamp in case the playable list shrinks (shouldn't happen once loaded,
  // but keeps this from indexing past the end).
  const current = playable[index % playable.length];

  useEffect(() => {
    videoRef.current?.play().catch(() => {
      // Autoplay can be refused in some embedding contexts; the poster
      // frame / gradient just stays put until a user interacts, same as
      // any other autoplay-blocked video.
    });
  }, [index]);

  if (playable.length === 0) return null;

  const next = () => setIndex((i) => (i + 1) % playable.length);

  const textMuted = isLight ? 'text-black/50' : 'text-white/50';

  return (
    <div className="px-5 pb-2">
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

        <div
          className="absolute inset-x-0 bottom-0 px-4 py-3"
          style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.65), transparent)' }}
        >
          <div className="text-[11px] font-medium uppercase tracking-wide text-white/60">Now playing</div>
          <div className="truncate text-base font-bold text-white">{current.name}</div>
        </div>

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
      <div className={`mt-1.5 text-[11px] ${textMuted}`}>Demo reel — plays each project in full, on loop.</div>
    </div>
  );
}

function ProjectCard({ project, isLight }: { project: Project; isLight: boolean }) {
  const cardBg = isLight ? '#ffffff' : '#17171c';
  const cardBorder = isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)';
  const cardShadow = isLight
    ? '0 1px 2px rgba(0,0,0,0.04), 0 8px 24px rgba(0,0,0,0.05)'
    : '0 1px 2px rgba(0,0,0,0.3), 0 8px 24px rgba(0,0,0,0.35)';
  const textPrimary = isLight ? '#1c1c1e' : '#ffffff';
  const textMuted = isLight ? 'text-black/55' : 'text-white/60';
  const textFaint = isLight ? 'text-black/35' : 'text-white/40';
  const pillBg = isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.07)';

  const primaryColor = project.languages[0]?.color ?? FALLBACK_LANGUAGE_COLOR;
  const heroBg = `linear-gradient(135deg, ${primaryColor}, ${darken(primaryColor, 0.65)})`;
  const topicsShown = project.topics.slice(0, 3);
  const extraTopics = project.topics.length - topicsShown.length;

  return (
    <div className="flex flex-col gap-3.5">
      {/* Wrapped in its own positioning context (rather than sharing one
          with the chips/topics rows below) so the language pill's bottom-0
          lands on this hero's own edge instead of the bottom of the whole
          card. */}
      <div className="relative">
        <div
          className="relative flex h-[160px] items-center justify-center overflow-hidden rounded-[20px] transition hover:-translate-y-0.5"
          style={{ background: heroBg, boxShadow: cardShadow }}
        >
          <span className="text-4xl font-black opacity-30" style={{ color: '#fff' }}>
            {project.name.slice(0, 2).toUpperCase()}
          </span>

          {/* Name + description, blurred glass over the hero */}
          <div
            className="absolute inset-x-0 top-0 px-4 py-3"
            style={{ backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', background: 'rgba(10,10,14,0.38)' }}
          >
            <div className="truncate text-[15px] font-bold text-white">{project.name}</div>
            <div className="mt-1 line-clamp-2 text-[11.5px] leading-snug text-white/82">{project.description}</div>
          </div>

          <div className="absolute right-3 top-3 flex gap-1.5">
            <a
              href={`${project.repoUrl}/fork`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full px-3 py-1.5 text-[11px] font-bold text-white transition hover:brightness-110"
              style={{ background: 'rgba(10,10,14,0.5)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)' }}
            >
              Fork
            </a>
            <a
              href={project.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full px-3 py-1.5 text-[11px] font-bold text-white transition hover:brightness-110"
              style={{ background: 'rgba(10,10,14,0.5)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)' }}
            >
              Code
            </a>
          </div>
        </div>

        {/* Language pill, straddling the hero's own bottom edge */}
        {project.languages.length > 0 && (
          <div
            className="absolute bottom-0 left-1/2 flex -translate-x-1/2 translate-y-1/2 items-center gap-2.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[10.5px] font-semibold"
            style={{ background: cardBg, border: `1px solid ${cardBorder}`, boxShadow: cardShadow, color: textPrimary }}
          >
            {project.languages.map((lang) => (
              <span key={lang.name} className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: lang.color }} />
                {lang.name}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {project.releaseTag && (
          <span className="rounded-full px-2.5 py-1 text-[10.5px] font-semibold" style={{ background: pillBg, color: textPrimary }}>
            {project.releaseTag}
          </span>
        )}
        <span className="rounded-full px-2.5 py-1 text-[10.5px] font-semibold" style={{ background: pillBg, color: textPrimary }}>
          {project.commits !== null ? `${project.commits} commit${project.commits === 1 ? '' : 's'}` : 'commits unavailable'}
        </span>
        {project.forkOf && (
          <span className="rounded-full px-2.5 py-1 text-[10.5px] font-semibold" style={{ background: pillBg, color: textPrimary }}>
            Fork of {project.forkOf}
          </span>
        )}
      </div>

      {topicsShown.length > 0 && (
        <div className="-mt-1.5 flex flex-wrap gap-1.5">
          {topicsShown.map((t) => (
            <span key={t} className={`rounded-full px-2.5 py-0.5 text-[10.5px] ${textMuted}`} style={{ border: `1px solid ${cardBorder}` }}>
              {t}
            </span>
          ))}
          {extraTopics > 0 && <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] ${textFaint}`}>+{extraTopics}</span>}
        </div>
      )}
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

      {status === 'ready' && projects.length > 0 && <ProjectVideoShowcase projects={projects} isLight={isLight} />}

      <div className="px-5 pb-6">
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

        {status === 'ready' && projects.length > 0 && (
          <div className="@container">
            <div className="grid grid-cols-1 gap-x-5 gap-y-9 @[560px]:grid-cols-2 @[900px]:grid-cols-3 @[1200px]:grid-cols-4">
              {projects.map((p) => (
                <ProjectCard key={p.id} project={p} isLight={isLight} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

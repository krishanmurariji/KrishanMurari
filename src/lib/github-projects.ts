// Optional live extras for the Portfolio window (ProjectsApp.tsx). The
// projects themselves, their copy and their order are curated in
// src/data/projects.ts and render instantly with no network at all. This
// module only adds two small live details on top: the latest release tag
// and the repo's language mix, fetched from GitHub's public REST API.
//
// Why extras only: GitHub allows 60 unauthenticated requests an hour per
// visitor IP. When the whole list depended on those calls, a rate-limited
// visitor (an office NAT, a recruiter refreshing a few times) saw an empty
// Projects window. Now a failed call just means the card shows without its
// release badge. Two requests per repo, cached for the visit.
import { GITHUB_USER } from '../data/projects';

// GitHub's own linguist colours for the languages present across the
// featured repos. Unlisted languages fall back to FALLBACK_LANGUAGE_COLOR.
export const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  HTML: '#e34c26',
  CSS: '#563d7c',
  SCSS: '#c6538c',
  Python: '#3572A5',
  Kotlin: '#A97BFF',
  'C#': '#178600',
  Dart: '#00B4AB',
  Java: '#b07219',
  PHP: '#4F5D95',
  Swift: '#F05138',
  'C++': '#f34b7d',
  XML: '#0060ac',
};
export const FALLBACK_LANGUAGE_COLOR = '#8b8b93';

export interface ProjectLanguage {
  name: string;
  color: string;
}

export interface RepoExtras {
  /** Latest release's tag name, or null when there is none or the call failed. */
  releaseTag: string | null;
  /** Top 4 languages by bytes. Empty when the call failed. */
  languages: ProjectLanguage[];
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function topLanguages(bytes: Record<string, number> | null): ProjectLanguage[] {
  if (!bytes) return [];
  return Object.entries(bytes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([name]) => ({ name, color: LANGUAGE_COLORS[name] ?? FALLBACK_LANGUAGE_COLOR }));
}

// Cached per repo at module scope (in-flight promise included), so
// reopening the window, or two quick opens, never repeat a request.
const cache = new Map<string, Promise<RepoExtras>>();

export function fetchRepoExtras(repo: string): Promise<RepoExtras> {
  const key = repo.toLowerCase();
  const hit = cache.get(key);
  if (hit) return hit;

  const base = `https://api.github.com/repos/${GITHUB_USER}/${repo}`;
  const promise = Promise.all([
    fetchJson<{ tag_name: string }>(`${base}/releases/latest`),
    fetchJson<Record<string, number>>(`${base}/languages`),
  ]).then(([release, languageBytes]) => ({
    releaseTag: release?.tag_name ?? null,
    languages: topLanguages(languageBytes),
  }));

  cache.set(key, promise);
  return promise;
}

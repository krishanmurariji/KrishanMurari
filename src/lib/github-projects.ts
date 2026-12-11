// Project list for the dock's "Projects" window (see
// src/components/apps/ProjectsApp.tsx) — a hand-picked set of repos (see
// SHOWN_REPOS below). Each repo's details are fetched live from the public
// GitHub API at runtime so descriptions/languages/release tags stay current
// without a rebuild, but the showcase never *depends* on that fetch: every
// shown repo also has a static seed (FALLBACK_PROJECTS) baked in, so the
// window renders all four immediately and simply swaps in live details when
// (if) they arrive.
//
// That matters because GitHub's unauthenticated REST limit is 60 req/hour
// per visitor IP and each repo costs up to 4 requests — a visitor who
// reloads a few times, or shares an office NAT with someone else browsing
// GitHub, could previously exhaust it and land on an empty Projects window.
// Results are also cached in sessionStorage for LIVE_CACHE_TTL_MS so a
// reload within the same visit doesn't spend the budget again.
export const GITHUB_USER = 'Krishanmurariji';

// The only repos shown on the Projects page, in display order. Matched
// case-insensitively against the repo name; a repo's fork status and
// whether it has a homepage set don't matter here — if it's listed, it
// shows, regardless.
export const SHOWN_REPOS = ['noor', 'ally-releases', 'smallmart', 'horilla-ai-recruitment'] as const;

// GitHub's own linguist colors for the languages actually present across
// these repos (plus a few likely future ones) — an unlisted language falls
// back to FALLBACK_LANGUAGE_COLOR rather than guessing.
export const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  HTML: '#e34c26',
  CSS: '#663399',
  SCSS: '#c6538c',
  Python: '#3572A5',
  Kotlin: '#A97BFF',
  'C#': '#178600',
  Dart: '#00B4AB',
  Java: '#b07219',
  PHP: '#4F5D95',
  Swift: '#F05138',
  'C++': '#f34b7d',
  C: '#555555',
  CMake: '#DA3434',
  Shell: '#89e051',
  PowerShell: '#012456',
  Dockerfile: '#384d54',
  Go: '#00ADD8',
  Rust: '#dea584',
  Ruby: '#701516',
  Vue: '#41b883',
  Svelte: '#ff3e00',
  'Jupyter Notebook': '#DA5B0B',
  XML: '#0060ac',
};
export const FALLBACK_LANGUAGE_COLOR = '#8b8b93';

// A language has to make up at least this share of the repo's bytes to get
// a badge — Flutter/Android scaffolding drags in CMake, C, Objective-C etc.
// at a fraction of a percent (Noor reports Objective-C at 38 bytes), which
// would otherwise crowd the column with languages the project isn't really
// written in.
const MIN_LANGUAGE_SHARE = 0.01;
const MAX_LANGUAGES = 6;

// Languages to show for a repo whose GitHub language breakdown is empty or
// unrepresentative — e.g. a releases-only repo (ally-releases ships
// binaries, so GitHub reports no languages at all). Keyed by lowercase repo
// name; names must match GitHub linguist's spelling (see LANGUAGE_COLORS).
const LANGUAGE_OVERRIDES: Record<string, string[]> = {
  'ally-releases': ['Python', 'JavaScript', 'C#'],
};

// Card titles for repos whose GitHub name isn't how the project is known —
// a release-only repo named after its product, or a slug that reads badly
// as a heading. Keyed by lowercase repo name; anything not listed uses the
// repo's own name as GitHub reports it.
const DISPLAY_NAMES: Record<string, string> = {
  'ally-releases': 'Ally',
  'horilla-ai-recruitment': 'Horilla AI Recruitment',
};

export interface ProjectLanguage {
  name: string;
  color: string;
  /** Fraction of the repo's bytes, 0–1 — null for manual overrides. */
  share: number | null;
}

export interface Project {
  /** Lowercase repo name — stable key, matches SHOWN_REPOS and the media manifest. */
  key: string;
  name: string;
  description: string;
  // Null when the repo has no homepage set (e.g. a mobile app with no
  // hosted web demo) — the card hides its Live pill rather than assuming
  // every shown repo has a live URL.
  homepage: string | null;
  repoUrl: string;
  languages: ProjectLanguage[];
  stars: number | null;
  forks: number | null;
  // Null when the per-commit-count request itself fails — distinct from 0,
  // which is a real (if unlikely) answer for a brand-new repo.
  commits: number | null;
  // Latest release's tag name, or null when the repo has none.
  releaseTag: string | null;
  // "owner/repo" of the parent this was forked from, or null when it isn't
  // a fork.
  forkOf: string | null;
}

function toLanguages(key: string, bytes: Record<string, number> | null): ProjectLanguage[] {
  const override = LANGUAGE_OVERRIDES[key];
  if (override) return override.map((name) => ({ name, color: LANGUAGE_COLORS[name] ?? FALLBACK_LANGUAGE_COLOR, share: null }));
  if (!bytes) return [];
  const total = Object.values(bytes).reduce((a, b) => a + b, 0);
  if (total <= 0) return [];
  return Object.entries(bytes)
    .map(([name, n]) => ({ name, color: LANGUAGE_COLORS[name] ?? FALLBACK_LANGUAGE_COLOR, share: n / total }))
    .filter((l) => l.share >= MIN_LANGUAGE_SHARE)
    .sort((a, b) => b.share - a.share)
    .slice(0, MAX_LANGUAGES);
}

// Static seeds — what the window shows before (or instead of) the live
// fetch. Snapshot of the GitHub data as of Dec 2026; the live fetch keeps
// these honest, so they only need touching when a repo is added/renamed.
const SEED_LANGUAGE_BYTES: Record<string, Record<string, number>> = {
  noor: { Dart: 1472234, HTML: 365387, Python: 90256, Kotlin: 29780, 'C++': 26010 },
  smallmart: { 'C#': 482293, TypeScript: 407805, SCSS: 174309, Python: 42620, HTML: 41263, JavaScript: 31637, Java: 18970 },
  'horilla-ai-recruitment': { HTML: 12443130, Python: 11850217, JavaScript: 3380159, CSS: 922950 },
};

const FALLBACK_PROJECTS: Record<string, Omit<Project, 'languages'>> = {
  noor: {
    key: 'noor',
    name: 'Noor',
    description: 'Noor Music Player',
    homepage: 'https://krishanmurariji.github.io/Noor/',
    repoUrl: 'https://github.com/krishanmurariji/Noor',
    stars: null,
    forks: null,
    commits: null,
    releaseTag: null,
    forkOf: null,
  },
  'ally-releases': {
    key: 'ally-releases',
    name: DISPLAY_NAMES['ally-releases'],
    description:
      'Ally: AI meeting assistant for Windows. Live answers, rolling notes and your own documents, hidden from screen sharing. Works offline or with your own Claude or ChatGPT key.',
    homepage: 'https://krishanmurariji.github.io/ally-releases/',
    repoUrl: 'https://github.com/krishanmurariji/ally-releases',
    stars: null,
    forks: null,
    commits: null,
    releaseTag: null,
    forkOf: null,
  },
  smallmart: {
    key: 'smallmart',
    name: 'SmallMart',
    description: 'Small Mart',
    homepage: 'https://smallmart.pages.dev/',
    repoUrl: 'https://github.com/krishanmurariji/SmallMart',
    stars: null,
    forks: null,
    commits: null,
    releaseTag: null,
    forkOf: null,
  },
  'horilla-ai-recruitment': {
    key: 'horilla-ai-recruitment',
    name: DISPLAY_NAMES['horilla-ai-recruitment'],
    description:
      'Horilla HRMS fork with AI recruitment (ATS): Gmail/Outlook candidate intake, AI resume scoring, better-job matching, Teams/Google Meet interviews. Django, Docker.',
    homepage: 'https://horillhrms.duckdns.org/',
    repoUrl: 'https://github.com/krishanmurariji/horilla-ai-recruitment',
    stars: null,
    forks: null,
    commits: null,
    releaseTag: null,
    forkOf: null,
  },
};

/** Every shown repo, in display order, from the static seeds — always complete. */
export function getFallbackProjects(): Project[] {
  return SHOWN_REPOS.map((key) => ({ ...FALLBACK_PROJECTS[key], languages: toLanguages(key, SEED_LANGUAGE_BYTES[key] ?? null) }));
}

/** Seeds overlaid with whatever live data came back — same order, never shorter. */
export function mergeProjects(live: Project[] | null): Project[] {
  const byKey = new Map((live ?? []).map((p) => [p.key, p]));
  return getFallbackProjects().map((seed) => {
    const fresh = byKey.get(seed.key);
    if (!fresh) return seed;
    return {
      ...seed,
      ...fresh,
      // A live repo with an empty breakdown (rate-limited languages call,
      // say) shouldn't wipe out the seed's languages.
      languages: fresh.languages.length > 0 ? fresh.languages : seed.languages,
    };
  });
}

interface GitHubRepo {
  name: string;
  fork: boolean;
  description: string | null;
  homepage: string | null;
  html_url: string;
  stargazers_count?: number;
  forks_count?: number;
  parent?: { full_name: string };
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

// GitHub doesn't expose a total-commit-count field directly — the common
// trick is asking for 1 commit per page and reading the last page number
// off the response's Link header, which costs one request either way (the
// commit body itself is discarded). No Link header at all means everything
// fit on a single page, so the count is just how many commits came back (0
// or 1).
async function fetchCommitCount(owner: string, name: string): Promise<number | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${name}/commits?per_page=1`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const link = res.headers.get('Link');
    const lastPageMatch = link?.match(/[?&]page=(\d+)>;\s*rel="last"/);
    if (lastPageMatch) return Number(lastPageMatch[1]);
    const body = (await res.json()) as unknown[];
    return body.length;
  } catch {
    return null;
  }
}

async function fetchOneProject(key: string): Promise<Project | null> {
  const repo = await fetchJson<GitHubRepo>(`https://api.github.com/repos/${GITHUB_USER}/${key}`);
  if (!repo) return null;

  const [languageBytes, release, commits] = await Promise.all([
    fetchJson<Record<string, number>>(`https://api.github.com/repos/${GITHUB_USER}/${key}/languages`),
    fetchJson<{ tag_name: string }>(`https://api.github.com/repos/${GITHUB_USER}/${key}/releases/latest`),
    fetchCommitCount(GITHUB_USER, key),
  ]);

  return {
    key,
    name: DISPLAY_NAMES[key] ?? repo.name,
    description: repo.description?.trim() || FALLBACK_PROJECTS[key]?.description || 'No description provided.',
    homepage: repo.homepage?.trim() || null,
    repoUrl: repo.html_url,
    languages: toLanguages(key, languageBytes),
    stars: repo.stargazers_count ?? null,
    forks: repo.forks_count ?? null,
    commits,
    releaseTag: release?.tag_name ?? null,
    forkOf: repo.fork ? (repo.parent?.full_name ?? null) : null,
  };
}

const LIVE_CACHE_KEY = 'portfolio:githubProjects:v2';
const LIVE_CACHE_TTL_MS = 30 * 60 * 1000;

function readSessionCache(): Project[] | null {
  try {
    const raw = sessionStorage.getItem(LIVE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; projects: Project[] };
    if (!parsed || typeof parsed.at !== 'number' || !Array.isArray(parsed.projects)) return null;
    if (Date.now() - parsed.at > LIVE_CACHE_TTL_MS) return null;
    return parsed.projects;
  } catch {
    return null;
  }
}

function writeSessionCache(projects: Project[]) {
  try {
    sessionStorage.setItem(LIVE_CACHE_KEY, JSON.stringify({ at: Date.now(), projects }));
  } catch {
    // storage full/disabled — the module-level cache below still covers this visit
  }
}

// Cached at module scope (not per-mount state) so reopening the window
// after the first load doesn't re-fetch. The in-flight promise itself is
// cached too, so two mounts back-to-back share one fetch instead of racing.
let cache: Project[] | null = null;
let inFlight: Promise<Project[]> | null = null;

/** Synchronous peek at already-fetched live data (module or session cache). */
export function peekLiveProjects(): Project[] | null {
  if (!cache) cache = readSessionCache();
  return cache;
}

export function fetchLiveProjects(): Promise<Project[]> {
  const cached = peekLiveProjects();
  if (cached) return Promise.resolve(cached);
  if (inFlight) return inFlight;

  // One repo's fetch failing (renamed, rate-limited, momentary network
  // blip) shouldn't take the rest of the list down with it — it just drops
  // out of the live set and its static seed keeps showing instead.
  inFlight = Promise.all(SHOWN_REPOS.map((key) => fetchOneProject(key).catch(() => null)))
    .then((results) => {
      const projects = results.filter((p): p is Project => p !== null);
      // Only cache a complete answer — a partial one (rate limit hit midway)
      // is still used for this mount, but the next open gets another try.
      if (projects.length === SHOWN_REPOS.length) {
        cache = projects;
        writeSessionCache(projects);
      }
      return projects;
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}

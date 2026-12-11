// Plain-HTML pages for each featured project, written into the build at
// /projects/<slug>/index.html, plus a /projects/ index that lists them.
//
// Why: the main site is one URL, a WebGL desktop whose content opens in
// windows. One URL can rank for "Krishan Murari", but not for "Ally meeting
// assistant" or "Small Mart ordering app". Each page here is its own
// indexable address with its own title, description, preview card and
// structured data, and a clean link to share in posts. The pages are static
// HTML with inline CSS and no JavaScript, so they load instantly on phones
// and every crawler reads them in full.
//
// Everything comes from src/data/projects.ts, the same source as the
// Projects window, so the copy never drifts.
import { PROJECTS, SITE_URL, type PortfolioProject } from '../src/data/projects';

export const PERSON_ID = `${SITE_URL}#person`;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// JSON inside <script> must not be able to close the tag.
export function safeJson(value: unknown): string {
  return JSON.stringify(value, null, 2).replace(/</g, '\\u003c');
}

/** Path of a project's page, always with the trailing slash it is served at. */
export function projectPath(p: PortfolioProject): string {
  return `/projects/${p.slug}/`;
}

export function projectUrl(p: PortfolioProject): string {
  return `${SITE_URL}projects/${p.slug}/`;
}

export const PROJECTS_INDEX_URL = `${SITE_URL}projects/`;

const STYLE = `
:root{color-scheme:light dark;--bg:#f4f3f7;--fg:#16151a;--muted:#5d5b66;--card:#fff;--line:#e2e0e8;--accent:#4f46e5;--accent-fg:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#0c0c10;--fg:#eeedf2;--muted:#a19fab;--card:#16161c;--line:#2a2933;--accent:#818cf8;--accent-fg:#0c0c10}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:760px;margin:0 auto;padding:32px 20px 64px}
nav{font-size:14px;color:var(--muted);margin-bottom:28px}
nav a{color:inherit}
h1{font-size:clamp(28px,5vw,40px);line-height:1.15;margin:0 0 8px}
.tagline{font-size:19px;color:var(--muted);margin:0 0 24px}
h2{font-size:20px;margin:32px 0 8px}
video{width:100%;border-radius:14px;border:1px solid var(--line);background:#000;margin:8px 0 8px}
ul{padding-left:20px}
.chips{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:8px}
.chips li{background:var(--card);border:1px solid var(--line);border-radius:999px;padding:2px 12px;font-size:14px}
.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:28px}
.btn{display:inline-block;padding:10px 18px;border-radius:999px;font-weight:600;text-decoration:none;border:1px solid var(--line);color:var(--fg)}
.btn.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-fg)}
.cards{list-style:none;padding:0;display:grid;gap:14px}
.cards li{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px}
.cards a{color:var(--fg);font-weight:600;font-size:18px}
.cards p{margin:4px 0 0;color:var(--muted)}
footer{margin-top:48px;padding-top:20px;border-top:1px solid var(--line);font-size:14px;color:var(--muted)}
footer a{color:inherit}
`;

interface PageMeta {
  title: string;
  description: string;
  url: string;
  jsonLd: unknown;
}

function layout(meta: PageMeta, body: string): string {
  const t = escapeHtml(meta.title);
  const d = escapeHtml(meta.description);
  const u = escapeHtml(meta.url);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${t}</title>
<meta name="description" content="${d}" />
<meta name="author" content="Krishan Murari" />
<meta name="robots" content="index, follow" />
<link rel="canonical" href="${u}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Krishan Murari" />
<meta property="og:title" content="${t}" />
<meta property="og:description" content="${d}" />
<meta property="og:url" content="${u}" />
<meta property="og:image" content="${SITE_URL}og-image.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:locale" content="en_US" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${t}" />
<meta name="twitter:description" content="${d}" />
<meta name="twitter:image" content="${SITE_URL}og-image.png" />
<link rel="icon" type="image/png" sizes="192x192" href="/android-chrome-192x192.png" />
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
<style>${STYLE}</style>
<script type="application/ld+json">
${safeJson(meta.jsonLd)}
</script>
</head>
<body>
<main>
${body}
<footer>
<p>Built by <a href="${SITE_URL}">Krishan Murari</a>, Full Stack Developer in Mohali, India (C#, ASP.NET Core, Angular).
Email <a href="mailto:murari@krishan.is-a.dev">murari@krishan.is-a.dev</a> ·
<a href="https://github.com/krishanmurariji" rel="me">GitHub</a> ·
<a href="https://www.linkedin.com/in/krishan-murari/" rel="me">LinkedIn</a></p>
</footer>
</main>
</body>
</html>
`;
}

function breadcrumbs(items: { name: string; url: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function pageDescription(p: PortfolioProject): string {
  // Search results show about 155 characters; keep the useful part first.
  const text = `${p.title}: ${p.tagline}. ${p.problem}`;
  return text.length > 158 ? `${text.slice(0, 155).replace(/\s+\S*$/, '')}…` : text;
}

export function projectPageHtml(p: PortfolioProject): string {
  const url = projectUrl(p);
  const title = `${p.title}: ${p.tagline} | Krishan Murari`;
  const description = pageDescription(p);

  const links = [
    p.primaryLink
      ? `<a class="btn primary" href="${escapeHtml(p.primaryLink.url)}">${escapeHtml(p.primaryLink.label)} ${escapeHtml(p.title)}</a>`
      : '',
    `<a class="btn" href="${escapeHtml(p.repoUrl)}">Source code on GitHub</a>`,
    `<a class="btn" href="${SITE_URL}">Open the full portfolio</a>`,
  ]
    .filter(Boolean)
    .join('\n');

  const body = `<nav><a href="${SITE_URL}">Krishan Murari</a> / <a href="/projects/">Projects</a> / ${escapeHtml(p.title)}</nav>
<article>
<h1>${escapeHtml(p.title)}</h1>
<p class="tagline">${escapeHtml(p.tagline)}</p>
<video controls preload="metadata" playsinline src="${escapeHtml(p.video)}#t=0.1" aria-label="${escapeHtml(p.title)} demo video"></video>
<h2>The problem</h2>
<p>${escapeHtml(p.problem)}</p>
<h2>What I built</h2>
<p>${escapeHtml(p.role)}</p>
<h2>Highlights</h2>
<ul>${p.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>
<h2>Tech stack</h2>
<ul class="chips">${p.stack.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>
<p>Runs on: ${escapeHtml(p.platform)}</p>
<div class="actions">
${links}
</div>
</article>
<h2>More projects</h2>
<ul class="cards">${PROJECTS.filter((o) => o.slug !== p.slug)
    .map((o) => `<li><a href="${projectPath(o)}">${escapeHtml(o.title)}</a><p>${escapeHtml(o.tagline)}</p></li>`)
    .join('')}</ul>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#page`,
        url,
        name: title,
        description,
        isPartOf: { '@id': `${SITE_URL}#website` },
        about: { '@id': `${SITE_URL}#${p.slug}` },
        author: { '@id': PERSON_ID },
      },
      {
        '@type': 'SoftwareSourceCode',
        '@id': `${SITE_URL}#${p.slug}`,
        name: p.title,
        headline: p.tagline,
        description: `${p.problem} ${p.role}`,
        url,
        codeRepository: p.repoUrl,
        programmingLanguage: p.stack,
        runtimePlatform: p.platform,
        applicationCategory: p.category,
        ...(p.operatingSystem ? { operatingSystem: p.operatingSystem } : {}),
        author: { '@type': 'Person', '@id': PERSON_ID, name: 'Krishan Murari', url: SITE_URL },
      },
      breadcrumbs([
        { name: 'Krishan Murari', url: SITE_URL },
        { name: 'Projects', url: PROJECTS_INDEX_URL },
        { name: p.title, url },
      ]),
    ],
  };

  return layout({ title, description, url, jsonLd }, body);
}

export function projectsIndexHtml(): string {
  const title = 'Projects by Krishan Murari, Full Stack Developer';
  const description = `Apps Krishan Murari has designed and built: ${PROJECTS.map((p) => p.title).join(', ')}. C#, ASP.NET Core, Angular, Flutter and practical AI.`;
  const body = `<nav><a href="${SITE_URL}">Krishan Murari</a> / Projects</nav>
<h1>Projects</h1>
<p class="tagline">Things I have designed and built, with demos and source code.</p>
<ul class="cards">${PROJECTS.map(
    (p) => `<li><a href="${projectPath(p)}">${escapeHtml(p.title)}</a><p>${escapeHtml(p.tagline)}</p></li>`,
  ).join('')}</ul>
<div class="actions"><a class="btn primary" href="${SITE_URL}">Open the full portfolio</a></div>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${PROJECTS_INDEX_URL}#page`,
        url: PROJECTS_INDEX_URL,
        name: title,
        description,
        isPartOf: { '@id': `${SITE_URL}#website` },
        author: { '@id': PERSON_ID },
        hasPart: PROJECTS.map((p) => ({ '@id': `${projectUrl(p)}#page` })),
      },
      breadcrumbs([
        { name: 'Krishan Murari', url: SITE_URL },
        { name: 'Projects', url: PROJECTS_INDEX_URL },
      ]),
    ],
  };

  return layout({ title, description, url: PROJECTS_INDEX_URL, jsonLd }, body);
}

/** Every page this file builds, keyed by its output path in dist/. */
export function projectPageFiles(): { fileName: string; url: string; html: string }[] {
  return [
    { fileName: 'projects/index.html', url: PROJECTS_INDEX_URL, html: projectsIndexHtml() },
    ...PROJECTS.map((p) => ({
      fileName: `projects/${p.slug}/index.html`,
      url: projectUrl(p),
      html: projectPageHtml(p),
    })),
  ];
}

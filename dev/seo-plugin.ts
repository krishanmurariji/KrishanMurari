// Build-time SEO for a site whose real content lives inside a JS-driven
// macOS desktop that crawlers never click through. Runs in both `vite dev`
// and `vite build` (transformIndexHtml), so the dev server shows exactly
// what ships.
//
// It does four things, all from src/data/projects.ts so nothing is copied
// by hand:
//   1. Replaces <!--seo:projects--> in index.html with a plain-HTML list of
//      the featured projects inside the visually-hidden #seo-content block.
//      That block is static HTML in the very first response, so every
//      crawler sees it, including ones that never run JavaScript (Bing in
//      many cases, LinkedIn and Slack previews, AI search crawlers).
//   2. Replaces <!--seo:jsonld--> with a schema.org @graph: WebSite,
//      ProfilePage and one SoftwareSourceCode entry per project, all tied
//      to the Person entity already declared in index.html.
//   3. Emits sitemap.xml with today's build date as <lastmod>, so every
//      deploy tells search engines the page changed (a hand-edited date
//      goes stale and gets ignored).
//   4. Builds a plain-HTML page per project at /projects/<slug>/ and a
//      /projects/ index (see dev/project-pages.ts), and lists them in the
//      sitemap, so each project can rank and be shared on its own.
import type { Plugin } from 'vite';
import { PROJECTS, SITE_URL } from '../src/data/projects';
import { PERSON_ID, escapeHtml, safeJson, projectPath, projectUrl, projectPageFiles } from './project-pages';

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function projectsHtml(): string {
  const items = PROJECTS.map((p) => {
    const links = [
      p.primaryLink ? `<a href="${escapeHtml(p.primaryLink.url)}">${escapeHtml(p.primaryLink.label)} ${escapeHtml(p.title)}</a>` : '',
      `<a href="${escapeHtml(p.repoUrl)}">${escapeHtml(p.title)} source code on GitHub</a>`,
    ]
      .filter(Boolean)
      .join(' · ');
    return [
      `<li id="${escapeHtml(p.slug)}">`,
      `<h3><a href="${projectPath(p)}">${escapeHtml(p.title)}: ${escapeHtml(p.tagline)}</a></h3>`,
      `<p>${escapeHtml(p.problem)} ${escapeHtml(p.role)}</p>`,
      `<ul>${p.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`,
      `<p>Platform: ${escapeHtml(p.platform)}. Built with ${escapeHtml(p.stack.join(', '))}.</p>`,
      `<p>${links}</p>`,
      `</li>`,
    ].join('');
  }).join('\n        ');

  return `<h2><a href="/projects/">Projects</a></h2>\n      <ul>\n        ${items}\n      </ul>`;
}

function jsonLd(): string {
  const graph = [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}#website`,
      url: SITE_URL,
      name: 'Krishan Murari',
      inLanguage: 'en',
      publisher: { '@id': PERSON_ID },
    },
    {
      '@type': 'ProfilePage',
      '@id': `${SITE_URL}#profile`,
      url: SITE_URL,
      name: 'Krishan Murari — Full Stack Developer & Software Engineer',
      isPartOf: { '@id': `${SITE_URL}#website` },
      mainEntity: { '@id': PERSON_ID },
      dateModified: today(),
      hasPart: PROJECTS.map((p) => ({ '@id': `${SITE_URL}#${p.slug}` })),
    },
    ...PROJECTS.map((p) => ({
      '@type': 'SoftwareSourceCode',
      '@id': `${SITE_URL}#${p.slug}`,
      name: p.title,
      headline: p.tagline,
      description: `${p.problem} ${p.role}`,
      url: projectUrl(p),
      codeRepository: p.repoUrl,
      programmingLanguage: p.stack,
      runtimePlatform: p.platform,
      applicationCategory: p.category,
      ...(p.operatingSystem ? { operatingSystem: p.operatingSystem } : {}),
      author: { '@id': PERSON_ID },
      creator: { '@id': PERSON_ID },
    })),
  ];
  return `<script type="application/ld+json">\n${safeJson({ '@context': 'https://schema.org', '@graph': graph })}\n    </script>`;
}

function sitemapXml(): string {
  const urls = [SITE_URL, ...projectPageFiles().map((f) => f.url)];
  const entries = urls.map((loc) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today()}</lastmod>\n  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}

export function seoPlugin(): Plugin {
  return {
    name: 'krishan-seo',
    transformIndexHtml(html) {
      return html.replace('<!--seo:projects-->', projectsHtml()).replace('<!--seo:jsonld-->', jsonLd());
    },
    configureServer(server) {
      // Same sitemap in dev as in production.
      server.middlewares.use('/sitemap.xml', (_req, res) => {
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.end(sitemapXml());
      });
      // Serve the project pages in dev exactly as they ship.
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0];
        if (path !== '/projects' && !path.startsWith('/projects/')) return next();
        const wanted = path.replace(/^\/+/, '').replace(/\/?$/, '/') + 'index.html';
        const page = projectPageFiles().find((f) => f.fileName === wanted);
        if (!page) return next();
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(page.html);
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml() });
      for (const page of projectPageFiles()) {
        this.emitFile({ type: 'asset', fileName: page.fileName, source: page.html });
      }
    },
  };
}

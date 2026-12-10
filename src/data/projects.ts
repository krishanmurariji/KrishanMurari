// The single source of truth for the Portfolio window (ProjectsApp.tsx),
// the crawlable projects list baked into index.html at build time, and the
// projects' schema.org JSON-LD (both injected by seoPlugin in
// vite.config.ts). Keep this file free of browser-only imports: vite.config
// imports it while it runs in Node.
//
// Every fact here comes from the project's own public README on GitHub.
// Edit the copy freely, but keep it honest: recruiters and search engines
// both read it.

export interface PortfolioProject {
  /** URL-safe id, also the #anchor on the crawlable list. */
  slug: string;
  /** GitHub repo name under GITHUB_USER (used for live release/language data). */
  repo: string;
  /** Display name. Never the raw repo name ("ally-releases" reads as junk). */
  title: string;
  /** One line a visitor reads first. */
  tagline: string;
  /** The problem it solves, in one or two sentences. */
  problem: string;
  /** What Krishan personally built. */
  role: string;
  /** Short, concrete, verifiable outcomes or features. 3-4 lines max. */
  highlights: string[];
  stack: string[];
  /** Where it runs, shown as a small badge. */
  platform: string;
  /** schema.org applicationCategory for the JSON-LD entry. */
  category: string;
  operatingSystem?: string;
  repoUrl: string;
  /** Primary call to action: a live site, a download page, or null. */
  primaryLink: { label: string; url: string } | null;
  video: string;
}

export const GITHUB_USER = 'krishanmurariji';
export const SITE_URL = 'https://krishan.is-a.dev/';

const gh = (repo: string) => `https://github.com/${GITHUB_USER}/${repo}`;

// Display order: the first one is what a visitor sees when the window opens,
// so lead with the strongest, most "you" project.
export const PROJECTS: PortfolioProject[] = [
  {
    slug: 'ally',
    repo: 'ally-releases',
    title: 'Ally',
    tagline: 'A personal AI companion for meetings and calls on Windows',
    problem:
      'Keeping notes and finding the right answer while a call is still going is hard. Ally listens along and does the note-taking and lookups for you.',
    role: 'Designed and built the whole desktop app myself, from audio capture to the answer window.',
    highlights: [
      'Live transcription with Whisper on the PC, or cloud speech recognition if you choose it',
      'Rolling notes: summary, decisions, action items, saved as Markdown',
      'Answers from your own PDFs, spreadsheets and documents',
      'Runs fully offline with Ollama, or online with Claude or ChatGPT; six modes, 48 presets',
    ],
    stack: ['Windows desktop', 'Whisper', 'Ollama', 'OpenAI', 'Claude', 'Document search'],
    platform: 'Windows 10 and 11',
    category: 'BusinessApplication',
    operatingSystem: 'Windows 10, Windows 11',
    repoUrl: gh('ally-releases'),
    primaryLink: { label: 'Download', url: `${gh('ally-releases')}/releases/latest` },
    video: '/videos/ally-demo.mp4',
  },
  {
    slug: 'small-mart',
    repo: 'SmallMart',
    title: 'Small Mart',
    tagline: 'An ordering app for small neighbourhood shops',
    problem:
      'Small shops rarely have a simple way to take orders online. Owners list their items, and customers browse, order and pay by cash on delivery or UPI.',
    role: 'Built the ASP.NET Core API, the Angular and Ionic app, the admin section and the AI item import.',
    highlights: [
      'Roles for customers, shop owners and admins, with Google and Microsoft sign-in',
      'Cart, checkout, UPI and cash on delivery, order tracking and in-app notifications',
      'Inventory with stock history and low-stock warnings',
      'Add an item from a photo: details read by an OpenAI vision model, plus barcode lookup',
    ],
    stack: ['ASP.NET Core', 'C#', 'EF Core', 'PostgreSQL', 'Angular', 'Ionic', 'Capacitor', 'OpenAI'],
    platform: 'Web, Android, iOS, Windows',
    category: 'ShoppingApplication',
    repoUrl: gh('SmallMart'),
    primaryLink: null,
    video: '/videos/smallmart-demo.mp4',
  },
  {
    slug: 'ariel-hrms',
    repo: 'horilla-ai-recruitment',
    title: 'Ariel HRMS',
    tagline: 'Open-source HR software with an AI-powered hiring pipeline',
    problem:
      'Hiring teams spend hours copying applications out of email and reading resumes. This extends the Horilla HRMS recruitment module to do that part automatically.',
    role: 'Built the recruitment extensions on top of the Horilla open-source HRMS.',
    highlights: [
      'Candidates created automatically from Gmail and Outlook applications',
      'AI resume scoring from 0 to 100 with reasons, using Ollama or OpenAI',
      'Suggests a better-fitting open job and moves the candidate in one click',
      'Schedules Microsoft Teams and Google Meet interviews and mails everyone',
    ],
    stack: ['Python', 'Django', 'Django Channels', 'PostgreSQL', 'Ollama', 'OpenAI', 'Docker'],
    platform: 'Web',
    category: 'BusinessApplication',
    repoUrl: gh('horilla-ai-recruitment'),
    primaryLink: null,
    video: '/videos/horilla-demo.mp4',
  },
  {
    slug: 'noor',
    repo: 'Noor',
    title: 'Noor',
    tagline: 'A minimal, swipe-driven music player for Android',
    problem:
      'Most music apps need an account and fill the screen with controls. Noor streams with no account or API key and keeps every song for offline listening.',
    role: 'Designed and built the app, its audio engine and its CI and Android release workflows.',
    highlights: [
      'Turntable player whose record label is the song artwork',
      'Swipe a song to queue it, add it to a playlist or delete it',
      'Offline cache of everything played, with a disk LRU',
      'One audio handler keeps the notification, lock screen and headphones in step',
    ],
    stack: ['Flutter', 'Dart', 'Riverpod', 'just_audio', 'audio_service', 'GitHub Actions'],
    platform: 'Android',
    category: 'MultimediaApplication',
    operatingSystem: 'Android',
    repoUrl: gh('Noor'),
    primaryLink: { label: 'Download', url: `${gh('Noor')}/releases/latest` },
    video: '/videos/noor-demo.mp4',
  },
];

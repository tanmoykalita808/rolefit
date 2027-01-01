import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CACHE_TTL_MS = 60 * 60 * 1000; // 60 minutes
const BOARD_TIMEOUT_MS = 5000; // 5s per board
const MAX_RESULTS = 20;

interface BoardConfig {
  company: string;
  ats: 'greenhouse' | 'lever' | 'ashby';
  token: string;
}

export interface LiveJobItem {
  title: string;
  company: string;
  location: string;
  url: string;
  source: 'greenhouse' | 'lever' | 'ashby' | 'jobicy';
}

interface InternalJobItem extends LiveJobItem {
  searchLocation: string;
}

interface CacheEntry<T> {
  fetchedAt: number;
  items: T[];
}

let atsCache: CacheEntry<InternalJobItem> | null = null;
let jobicyCache: CacheEntry<InternalJobItem> | null = null;
let inFlightAts: Promise<InternalJobItem[]> | null = null;
let inFlightJobicy: Promise<InternalJobItem[]> | null = null;

function sanitizeHttpsUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function loadBoardConfigs(): BoardConfig[] {
  const filePath = path.resolve(__dirname, '../data/startup_boards.json');
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((item): item is BoardConfig => {
    if (typeof item !== 'object' || item === null) return false;
    const obj = item as Record<string, unknown>;
    return (
      typeof obj.company === 'string' &&
      typeof obj.token === 'string' &&
      /^[a-zA-Z0-9_-]+$/.test(obj.token) &&
      (obj.ats === 'greenhouse' || obj.ats === 'lever' || obj.ats === 'ashby')
    );
  });
}

function buildBoardUrl(board: BoardConfig): string {
  const encodedToken = encodeURIComponent(board.token);
  if (board.ats === 'greenhouse') {
    // Intentionally omit ?content=true to keep payloads lightweight
    return `https://boards-api.greenhouse.io/v1/boards/${encodedToken}/jobs`;
  }
  if (board.ats === 'lever') {
    return `https://api.lever.co/v0/postings/${encodedToken}?mode=json`;
  }
  return `https://api.ashbyhq.com/posting-api/job-board/${encodedToken}?includeCompensation=true`;
}

async function fetchSingleBoard(board: BoardConfig): Promise<InternalJobItem[]> {
  const url = buildBoardUrl(board);
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(BOARD_TIMEOUT_MS),
  });
  if (!res.ok) {
    return [];
  }
  const data: unknown = await res.json();
  const items: InternalJobItem[] = [];

  if (board.ats === 'greenhouse') {
    const jobs =
      typeof data === 'object' && data !== null && 'jobs' in data
        ? (data as { jobs?: unknown }).jobs
        : null;
    if (Array.isArray(jobs)) {
      for (const raw of jobs) {
        if (typeof raw !== 'object' || raw === null) continue;
        const job = raw as Record<string, unknown>;
        const title = typeof job.title === 'string' ? job.title.trim() : '';
        const jobUrl = sanitizeHttpsUrl(job.absolute_url);
        const locObj =
          typeof job.location === 'object' && job.location !== null
            ? (job.location as Record<string, unknown>)
            : null;
        const location =
          typeof locObj?.name === 'string' && locObj.name.trim()
            ? locObj.name.trim()
            : 'Location unlisted';
        if (title && jobUrl) {
          items.push({
            title,
            company: board.company,
            location,
            searchLocation: location.toLowerCase(),
            url: jobUrl,
            source: 'greenhouse',
          });
        }
      }
    }
  } else if (board.ats === 'lever') {
    if (Array.isArray(data)) {
      for (const raw of data) {
        if (typeof raw !== 'object' || raw === null) continue;
        const job = raw as Record<string, unknown>;
        const title = typeof job.text === 'string' ? job.text.trim() : '';
        const jobUrl = sanitizeHttpsUrl(job.hostedUrl);
        const cats =
          typeof job.categories === 'object' && job.categories !== null
            ? (job.categories as Record<string, unknown>)
            : null;
        const rawLoc =
          typeof cats?.location === 'string' ? cats.location.trim() : '';
        const allLocs = Array.isArray(cats?.allLocations)
          ? cats.allLocations
              .filter((l): l is string => typeof l === 'string')
              .map((l) => l.trim())
              .filter(Boolean)
          : [];
        const location = rawLoc || allLocs.join(', ') || 'Location unlisted';
        const searchLocation = [location, ...allLocs].join(' ').toLowerCase();
        if (title && jobUrl) {
          items.push({
            title,
            company: board.company,
            location,
            searchLocation,
            url: jobUrl,
            source: 'lever',
          });
        }
      }
    }
  } else if (board.ats === 'ashby') {
    const jobs =
      typeof data === 'object' && data !== null && 'jobs' in data
        ? (data as { jobs?: unknown }).jobs
        : null;
    if (Array.isArray(jobs)) {
      for (const raw of jobs) {
        if (typeof raw !== 'object' || raw === null) continue;
        const job = raw as Record<string, unknown>;
        const title = typeof job.title === 'string' ? job.title.trim() : '';
        const jobUrl = sanitizeHttpsUrl(job.jobUrl);
        const baseLoc =
          typeof job.location === 'string' && job.location.trim()
            ? job.location.trim()
            : '';
        const isRemote = job.isRemote === true;
        const location =
          baseLoc && isRemote && !baseLoc.toLowerCase().includes('remote')
            ? `${baseLoc} · Remote`
            : baseLoc || (isRemote ? 'Remote' : 'Location unlisted');
        const secondary = Array.isArray(job.secondaryLocations)
          ? job.secondaryLocations
              .map((s) =>
                typeof s === 'object' && s !== null && 'location' in s
                  ? String((s as { location?: unknown }).location ?? '')
                  : '',
              )
              .filter(Boolean)
          : [];
        const searchLocation = [location, isRemote ? 'remote' : '', ...secondary]
          .join(' ')
          .toLowerCase();
        if (title && jobUrl) {
          items.push({
            title,
            company: board.company,
            location,
            searchLocation,
            url: jobUrl,
            source: 'ashby',
          });
        }
      }
    }
  }

  return items;
}

async function getCachedAtsJobs(): Promise<InternalJobItem[]> {
  if (atsCache && Date.now() - atsCache.fetchedAt < CACHE_TTL_MS) {
    return atsCache.items;
  }
  if (inFlightAts) {
    return inFlightAts;
  }

  inFlightAts = (async () => {
    try {
      const boards = loadBoardConfigs();
      const settled = await Promise.allSettled(
        boards.map((board) => fetchSingleBoard(board)),
      );
      const merged: InternalJobItem[] = [];
      for (const result of settled) {
        if (result.status === 'fulfilled') {
          merged.push(...result.value);
        }
      }
      if (merged.length > 0) {
        atsCache = { fetchedAt: Date.now(), items: merged };
      }
      return merged;
    } finally {
      inFlightAts = null;
    }
  })();

  return inFlightAts;
}

async function getCachedJobicyJobs(): Promise<InternalJobItem[]> {
  if (jobicyCache && Date.now() - jobicyCache.fetchedAt < CACHE_TTL_MS) {
    return jobicyCache.items;
  }
  if (inFlightJobicy) {
    return inFlightJobicy;
  }

  inFlightJobicy = (async () => {
    try {
      const res = await fetch('https://jobicy.com/api/v2/remote-jobs?count=50', {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(BOARD_TIMEOUT_MS),
      });
      if (!res.ok) return [];
      const data: unknown = await res.json();
      const jobs =
        typeof data === 'object' && data !== null && 'jobs' in data
          ? (data as { jobs?: unknown }).jobs
          : null;
      if (!Array.isArray(jobs)) return [];

      const items: InternalJobItem[] = [];
      for (const raw of jobs) {
        if (typeof raw !== 'object' || raw === null) continue;
        const job = raw as Record<string, unknown>;
        const title =
          typeof job.jobTitle === 'string' ? job.jobTitle.trim() : '';
        const company =
          typeof job.companyName === 'string' && job.companyName.trim()
            ? job.companyName.trim()
            : 'Remote Company';
        const geo =
          typeof job.jobGeo === 'string' && job.jobGeo.trim()
            ? job.jobGeo.replace(/\s{2,}/g, ' ').trim()
            : 'Anywhere';
        const url = sanitizeHttpsUrl(job.url);
        if (title && url) {
          items.push({
            title,
            company,
            location: `Remote · ${geo}`,
            searchLocation: `remote ${geo}`.toLowerCase(),
            url,
            source: 'jobicy',
          });
        }
      }
      if (items.length > 0) {
        jobicyCache = { fetchedAt: Date.now(), items };
      }
      return items;
    } catch {
      return [];
    } finally {
      inFlightJobicy = null;
    }
  })();

  return inFlightJobicy;
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'at',
  'in',
  'of',
  'to',
  'a',
  'an',
  'or',
  'role',
  'job',
]);

function tokenize(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9+.#\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t))
    .slice(0, 6);
}

const INDIA_HINTS = [
  'india',
  'bengaluru',
  'bangalore',
  'mumbai',
  'delhi',
  'gurgaon',
  'gurugram',
  'noida',
  'hyderabad',
  'pune',
  'chennai',
  'kolkata',
  'jaipur',
  'ahmedabad',
];

function locationMatches(searchLocation: string, locQuery: string): boolean {
  if (!locQuery) return true;
  if (locQuery === 'india') {
    return INDIA_HINTS.some((city) => searchLocation.includes(city));
  }
  const tokens = tokenize(locQuery);
  if (tokens.length === 0) return true;
  return tokens.every((token) => searchLocation.includes(token));
}

function scoreTitleMatch(title: string, roleTokens: string[]): number {
  if (roleTokens.length === 0) return 1;
  const lower = title.toLowerCase();
  let hits = 0;
  for (const token of roleTokens) {
    if (lower.includes(token)) {
      hits += 1;
      continue;
    }
    // Simple stem match (e.g., "intern" matches "internship", "engineer" matches "engineering")
    if (token.length >= 5 && lower.includes(token.slice(0, 5))) {
      hits += 0.85;
    }
  }
  return hits;
}

export interface LiveJobsQuery {
  role: string;
  location: string;
  includeRemote: boolean;
}

export interface LiveJobsResponse {
  jobs: LiveJobItem[];
  totalMatched: number;
  cachedAt: string;
  includesJobicy: boolean;
  jobicyAttribution: boolean;
}

export async function searchLiveJobs(
  query: LiveJobsQuery,
): Promise<LiveJobsResponse> {
  const roleTokens = tokenize(query.role.slice(0, 80));
  const locQuery = query.location.trim().toLowerCase().slice(0, 60);

  const [atsJobs, jobicyJobs] = await Promise.all([
    getCachedAtsJobs(),
    query.includeRemote ? getCachedJobicyJobs() : Promise.resolve([]),
  ]);

  const pool = query.includeRemote ? [...jobicyJobs, ...atsJobs] : atsJobs;

  const scored: Array<{ item: InternalJobItem; score: number }> = [];
  for (const item of pool) {
    if (!locationMatches(item.searchLocation, locQuery)) continue;
    const score = scoreTitleMatch(item.title, roleTokens);
    if (roleTokens.length > 0 && score === 0) continue;
    scored.push({ item, score });
  }

  // Prefer higher role relevance; interleave companies so results stay varied
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.item.company.localeCompare(b.item.company);
  });

  const selected: LiveJobItem[] = [];
  const seenUrls = new Set<string>();
  const companyCounts = new Map<string, number>();

  const pushIfAllowed = (item: InternalJobItem, maxPerCompany: number) => {
    if (selected.length >= MAX_RESULTS) return;
    if (seenUrls.has(item.url)) return;
    const count = companyCounts.get(item.company) ?? 0;
    if (count >= maxPerCompany) return;
    seenUrls.add(item.url);
    companyCounts.set(item.company, count + 1);
    selected.push({
      title: item.title,
      company: item.company,
      location: item.location,
      url: item.url,
      source: item.source,
    });
  };

  // When Remote toggle is active, reserve up to 6 slots for matching Jobicy listings
  if (query.includeRemote) {
    let jobicyAdded = 0;
    for (const { item } of scored) {
      if (jobicyAdded >= 6 || selected.length >= MAX_RESULTS) break;
      if (item.source !== 'jobicy') continue;
      const before = selected.length;
      pushIfAllowed(item, 2);
      if (selected.length > before) jobicyAdded += 1;
    }
  }

  // First pass: max 2 roles per company for diversity
  for (const { item } of scored) {
    if (selected.length >= MAX_RESULTS) break;
    pushIfAllowed(item, 2);
  }

  // Second pass: top up to MAX_RESULTS if fewer than 20
  if (selected.length < MAX_RESULTS) {
    for (const { item } of scored) {
      if (selected.length >= MAX_RESULTS) break;
      pushIfAllowed(item, MAX_RESULTS);
    }
  }

  const timestamp = atsCache?.fetchedAt ?? jobicyCache?.fetchedAt ?? Date.now();
  return {
    jobs: selected,
    totalMatched: scored.length,
    cachedAt: new Date(timestamp).toISOString(),
    includesJobicy: query.includeRemote && jobicyJobs.length > 0,
    jobicyAttribution: selected.some((j) => j.source === 'jobicy'),
  };
}

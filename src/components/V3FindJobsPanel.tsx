import {
  ArrowRight,
  ExternalLink,
  Loader2,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CsvQueueContact, DraftTonePreset } from '../types/v3';

export interface LiveJobItem {
  title: string;
  company: string;
  location: string;
  url: string;
  source: 'greenhouse' | 'lever' | 'ashby' | 'jobicy';
}

interface LiveJobsPayload {
  jobs?: LiveJobItem[];
  totalMatched?: number;
  jobicyAttribution?: boolean;
  error?: string;
}

interface V3FindJobsPanelProps {
  open: boolean;
  primaryResumeText: string;
  csvQueue: CsvQueueContact[];
  onCsvQueueChange: (rows: CsvQueueContact[]) => void;
  onUseLiveJob: (job: LiveJobItem) => void;
  onUseCsvContact: (
    contact: CsvQueueContact,
    tonePreset: DraftTonePreset,
  ) => void;
  onClose: () => void;
}

type PanelTab = 'jobs' | 'directories-csv';

const MAX_CSV_BYTES = 2 * 1024 * 1024;
const MAX_CSV_ROWS = 200;

const ROLE_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bdata\s+analyst\b/i, label: 'Data Analyst' },
  { pattern: /\bbusiness\s+analyst\b/i, label: 'Business Analyst' },
  { pattern: /\bproduct\s+analyst\b/i, label: 'Product Analyst' },
  { pattern: /\bdata\s+scien(tist|ce)\b/i, label: 'Data Scientist' },
  { pattern: /\bmachine\s+learning\b|\bml\s+engineer\b/i, label: 'ML Engineer' },
  { pattern: /\bsoftware\s+(engineer|developer)\b|\bsde\b/i, label: 'Software Engineer' },
  { pattern: /\bfull[\s-]?stack\b/i, label: 'Full Stack Engineer' },
  { pattern: /\bfront[\s-]?end\b/i, label: 'Frontend Engineer' },
  { pattern: /\bback[\s-]?end\b/i, label: 'Backend Engineer' },
  { pattern: /\bproduct\s+manager\b|\bproduct\s+management\b/i, label: 'Product Manager' },
  { pattern: /\bui\/ux\b|\bproduct\s+designer\b/i, label: 'Product Designer' },
  { pattern: /\bdevops\b/i, label: 'DevOps Engineer' },
  { pattern: /\banalytics\b/i, label: 'Analytics' },
];

const OFFICIAL_DIRECTORIES = [
  {
    title: 'IIT Bombay — Faculty',
    desc: 'Official department & lab listings',
    url: 'https://www.iitb.ac.in/en/academics/faculty',
  },
  {
    title: 'IIT Delhi — Faculty',
    desc: 'Official departments & profiles',
    url: 'https://home.iitd.ac.in/faculty.php',
  },
  {
    title: 'IIT Madras — Departments',
    desc: 'Official research groups & labs',
    url: 'https://www.iitm.ac.in/academics/departments',
  },
  {
    title: 'IISc Bangalore — Divisions',
    desc: 'Official faculty & research centres',
    url: 'https://iisc.ac.in/research/divisions/',
  },
  {
    title: 'YC Work at a Startup',
    desc: 'Official startup career directory',
    url: 'https://www.workatastartup.com/jobs',
  },
  {
    title: 'Wellfound Jobs',
    desc: 'Official startup roles portal',
    url: 'https://wellfound.com/jobs',
  },
];

function inferRoleFromResume(resumeText: string): string {
  if (!resumeText) return '';
  const sample = resumeText.slice(0, 1500);
  for (const entry of ROLE_PATTERNS) {
    if (entry.pattern.test(sample)) return entry.label;
  }
  return '';
}

function buildGoogleSearchUrl(query: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

function buildInternshalaUrl(role: string): string {
  const clean = role.trim();
  if (!clean) return 'https://internshala.com/internships/';
  const slug = clean
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug
    ? `https://internshala.com/internships/${encodeURIComponent(slug)}-internship/`
    : 'https://internshala.com/internships/';
}

function buildWellfoundUrl(role: string): string {
  const clean = role.trim();
  if (!clean) return 'https://wellfound.com/jobs';
  const slug = clean
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug
    ? `https://wellfound.com/role/${encodeURIComponent(slug)}`
    : 'https://wellfound.com/jobs';
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function parseLocalCsv(text: string): CsvQueueContact[] {
  const rawLines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((line) => line.trim().length > 0);
  if (rawLines.length === 0) return [];

  const firstCells = parseCsvLine(rawLines[0]).map((c) => c.toLowerCase());
  const looksLikeHeader = firstCells.some(
    (h) =>
      h.includes('name') ||
      h.includes('email') ||
      h.includes('org') ||
      h.includes('company') ||
      h.includes('lab') ||
      h.includes('note') ||
      h.includes('focus'),
  );

  let nameIdx = 0;
  let emailIdx = 1;
  let orgIdx = 2;
  let noteIdx = 3;
  let startRow = 0;

  if (looksLikeHeader) {
    startRow = 1;
    nameIdx = firstCells.findIndex((h) => h.includes('name'));
    emailIdx = firstCells.findIndex((h) => h.includes('email'));
    orgIdx = firstCells.findIndex(
      (h) =>
        h.includes('org') ||
        h.includes('company') ||
        h.includes('institute') ||
        h.includes('lab') ||
        h.includes('university'),
    );
    noteIdx = firstCells.findIndex(
      (h) =>
        h.includes('focus') ||
        h.includes('note') ||
        h.includes('topic') ||
        h.includes('paper') ||
        h.includes('role'),
    );
    if (nameIdx < 0) nameIdx = 0;
    if (emailIdx < 0) emailIdx = 1;
    if (orgIdx < 0) orgIdx = 2;
    if (noteIdx < 0) noteIdx = 3;
  }

  const parsed: CsvQueueContact[] = [];
  for (
    let i = startRow;
    i < rawLines.length && parsed.length < MAX_CSV_ROWS;
    i++
  ) {
    const row = parseCsvLine(rawLines[i]);
    const name = (row[nameIdx] ?? '').trim();
    const email = (row[emailIdx] ?? '').trim();
    const organization = (row[orgIdx] ?? '').trim();
    const note = (row[noteIdx] ?? '').trim();
    if (!email && !name && !organization) continue;
    parsed.push({
      id: `csv_${i}_${Math.random().toString(36).slice(2, 6)}`,
      name: name || 'Contact',
      email,
      organization: organization || 'Organization',
      note,
    });
  }
  return parsed;
}

export function V3FindJobsPanel({
  open,
  primaryResumeText,
  csvQueue,
  onCsvQueueChange,
  onUseLiveJob,
  onUseCsvContact,
  onClose,
}: V3FindJobsPanelProps) {
  const [tab, setTab] = useState<PanelTab>('jobs');
  const [role, setRole] = useState(() => inferRoleFromResume(primaryResumeText));
  const [location, setLocation] = useState('');
  const [includeRemote, setIncludeRemote] = useState(false);

  const [jobs, setJobs] = useState<LiveJobItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showJobicyAttribution, setShowJobicyAttribution] = useState(false);

  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvAcademicTone, setCsvAcademicTone] = useState(true);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const fetchLiveRoles = useCallback(
    async (opts?: { role?: string; location?: string; remote?: boolean }) => {
      const qRole = (opts?.role ?? role).trim();
      const qLoc = (opts?.location ?? location).trim();
      const qRemote = opts?.remote ?? includeRemote;

      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (qRole) params.set('role', qRole);
        if (qLoc) params.set('location', qLoc);
        if (qRemote) params.set('remote', '1');

        const res = await fetch(`/api/jobs/live?${params.toString()}`);
        const data = (await res.json().catch(() => null)) as LiveJobsPayload | null;
        if (!res.ok || !data || data.error) {
          throw new Error(data?.error || 'Could not load live roles right now.');
        }
        setJobs(Array.isArray(data.jobs) ? data.jobs : []);
        setShowJobicyAttribution(Boolean(data.jobicyAttribution));
        setHasLoaded(true);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load live roles right now.',
        );
        setJobs([]);
        setHasLoaded(true);
      } finally {
        setLoading(false);
      }
    },
    [role, location, includeRemote],
  );

  useEffect(() => {
    if (open && tab === 'jobs' && !hasLoaded && !loading) {
      fetchLiveRoles();
    }
  }, [open, tab, hasLoaded, loading, fetchLiveRoles]);

  if (!open) return null;

  const handleToggleRemote = () => {
    const next = !includeRemote;
    setIncludeRemote(next);
    fetchLiveRoles({ remote: next });
  };

  const handleCsvUpload = async (file: File) => {
    setCsvError(null);
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setCsvError('Please choose a valid .csv file.');
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      setCsvError('CSV file cannot exceed 2 MB.');
      return;
    }
    try {
      const content = await file.text();
      const rows = parseLocalCsv(content);
      if (rows.length === 0) {
        setCsvError(
          'No rows found. Expected: Name, Email, Organization, Focus/Note.',
        );
        return;
      }
      onCsvQueueChange(rows);
    } catch {
      setCsvError('Could not read that CSV file.');
    }
  };

  const cleanRole = role.trim() || 'Data Analyst Intern';
  const locClause = location.trim() ? ` "${location.trim()}"` : '';

  const emailPostPills = [
    {
      label: 'LinkedIn Posts',
      url: buildGoogleSearchUrl(
        `site:linkedin.com/posts "${cleanRole}" "hiring" ("email" OR "send resume" OR "gmail.com" OR "careers@")${locClause}`,
      ),
    },
    {
      label: 'Startup ATS',
      url: buildGoogleSearchUrl(
        `(site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com) "${cleanRole}"${locClause}`,
      ),
    },
    {
      label: 'X / Twitter',
      url: buildGoogleSearchUrl(
        `(site:x.com OR site:twitter.com) "${cleanRole}" ("hiring" OR "DM" OR "email")${locClause}`,
      ),
    },
    {
      label: 'Internshala',
      url: buildInternshalaUrl(cleanRole),
    },
    {
      label: 'Wellfound',
      url: buildWellfoundUrl(cleanRole),
    },
  ];

  const panelBody = (
    <div className="flex h-full flex-col bg-white">
      {/* Compact Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#E4E4E7] px-4 py-3">
        <h2 className="text-[13.5px] font-semibold tracking-[-0.01em] text-[#18181B]">
          Find Jobs
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Find Jobs panel"
          className="rounded-lg p-1 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Compact Tab Switcher */}
      <div className="shrink-0 border-b border-[#F4F4F5] px-4 py-2.5">
        <div className="grid grid-cols-2 rounded-full border border-[#E4E4E7] bg-[#FAFAFA] p-0.5">
          <button
            type="button"
            onClick={() => setTab('jobs')}
            className={`rounded-full py-1 text-[12px] font-medium transition-colors ${
              tab === 'jobs'
                ? 'bg-[#18181B] text-white'
                : 'text-[#71717A] hover:text-[#18181B]'
            }`}
          >
            Jobs
          </button>
          <button
            type="button"
            onClick={() => setTab('directories-csv')}
            className={`rounded-full py-1 text-[12px] font-medium transition-colors ${
              tab === 'directories-csv'
                ? 'bg-[#18181B] text-white'
                : 'text-[#71717A] hover:text-[#18181B]'
            }`}
          >
            Directories &amp; CSV
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      {tab === 'jobs' ? (
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Upper Section — Search & Email Posts */}
          <div className="shrink-0 space-y-3 border-b border-[#E4E4E7] px-4 py-3.5 bg-[#FAFAFA]/60">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                fetchLiveRoles();
              }}
              className="space-y-2"
            >
              <div className="grid grid-cols-5 gap-2">
                <input
                  type="text"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  placeholder="Role (e.g. Analyst)"
                  aria-label="Target role"
                  className="col-span-3 rounded-xl border border-[#E4E4E7] bg-white px-3 py-1.5 text-[12.5px] text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:outline-none transition-colors"
                />
                <input
                  type="text"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  placeholder="Location"
                  aria-label="Location"
                  className="col-span-2 rounded-xl border border-[#E4E4E7] bg-white px-3 py-1.5 text-[12.5px] text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:outline-none transition-colors"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleToggleRemote}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                    includeRemote
                      ? 'border-[#18181B] bg-[#18181B] text-white'
                      : 'border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#D4D4D8] hover:text-[#18181B]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      includeRemote ? 'bg-[#10B981]' : 'bg-[#D4D4D8]'
                    }`}
                  />
                  <span>Remote</span>
                </button>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] px-3 py-1 text-[12px] font-medium text-white hover:bg-[#27272A] disabled:opacity-50 transition-colors"
                >
                  {loading ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Search className="h-3 w-3" />
                  )}
                  <span>Search</span>
                </button>
              </div>
            </form>

            <div className="space-y-1.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                Email Posts
              </p>
              <div className="flex flex-wrap gap-1.5">
                {emailPostPills.map((pill) => (
                  <a
                    key={pill.label}
                    href={pill.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#18181B] hover:border-[#18181B] transition-colors"
                  >
                    <span>{pill.label}</span>
                    <ExternalLink className="h-2.5 w-2.5 text-[#71717A]" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Lower Section — Scrollable Live Roles */}
          <div className="flex items-center justify-between px-4 py-2 border-b border-[#F4F4F5] shrink-0">
            <span className="text-[11.5px] font-medium text-[#71717A]">
              Live Roles
            </span>
            <span className="text-[11px] text-[#A1A1AA]">
              {loading
                ? 'Refreshing…'
                : `${jobs.length} ${jobs.length === 1 ? 'role' : 'roles'}`}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2 text-[#71717A]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <p className="text-[12px]">Loading live boards…</p>
              </div>
            ) : error ? (
              <div className="px-4 py-10 text-center text-[12.5px] text-[#52525B]">
                {error}
              </div>
            ) : jobs.length === 0 ? (
              <div className="px-4 py-10 text-center text-[12.5px] text-[#71717A] leading-relaxed">
                No matches in the curated board list yet — try Email Posts above
                or paste any link into the composer.
              </div>
            ) : (
              <ul className="divide-y divide-[#F4F4F5]">
                {jobs.map((job) => (
                  <li
                    key={job.url}
                    className="flex items-center justify-between gap-2.5 px-4 py-3 hover:bg-[#FAFAFA] transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[#18181B]">
                        {job.title}
                      </p>
                      <p className="truncate text-[11.5px] text-[#71717A]">
                        {job.company} · {job.location}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUseLiveJob(job)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#18181B] hover:border-[#18181B] hover:bg-[#18181B] hover:text-white transition-colors shrink-0"
                    >
                      <span>Use</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {showJobicyAttribution && (
            <div className="shrink-0 border-t border-[#F4F4F5] px-4 py-1.5 text-right">
              <a
                href="https://jobicy.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-[#A1A1AA] hover:text-[#18181B]"
              >
                Powered by Jobicy
              </a>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-1 flex-col overflow-y-auto">
          {/* Official Public Directories */}
          <div className="border-b border-[#E4E4E7] px-4 py-3.5 space-y-2.5">
            <div>
              <p className="text-[12px] font-semibold text-[#18181B]">
                Official Public Directories
              </p>
              <p className="text-[11.5px] text-[#71717A]">
                Official portals only — zero bundled email lists.
              </p>
            </div>
            <div className="space-y-1.5">
              {OFFICIAL_DIRECTORIES.map((dir) => (
                <a
                  key={dir.url}
                  href={dir.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 hover:border-[#18181B] hover:bg-white transition-colors group"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium text-[#18181B]">
                      {dir.title}
                    </p>
                    <p className="truncate text-[11px] text-[#71717A]">
                      {dir.desc}
                    </p>
                  </div>
                  <ExternalLink className="h-3 w-3 text-[#A1A1AA] group-hover:text-[#18181B] shrink-0" />
                </a>
              ))}
            </div>
          </div>

          {/* Private Local CSV Queue */}
          <div className="flex flex-1 flex-col">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) handleCsvUpload(file);
                event.target.value = '';
              }}
            />

            <div className="px-4 py-3.5 space-y-2.5 border-b border-[#F4F4F5]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-semibold text-[#18181B]">
                  Private Local CSV Queue
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => csvInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-full bg-[#18181B] px-2.5 py-1 text-[11.5px] font-medium text-white hover:bg-[#27272A] transition-colors"
                  >
                    <Upload className="h-3 w-3" />
                    <span>{csvQueue.length > 0 ? 'Replace' : 'Upload .csv'}</span>
                  </button>
                  {csvQueue.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onCsvQueueChange([])}
                      aria-label="Clear CSV queue"
                      className="rounded-full border border-[#E4E4E7] p-1 text-[#71717A] hover:border-red-200 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setCsvAcademicTone((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium transition-colors ${
                    csvAcademicTone
                      ? 'border-[#18181B] bg-[#18181B] text-white'
                      : 'border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#D4D4D8]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      csvAcademicTone ? 'bg-[#10B981]' : 'bg-[#D4D4D8]'
                    }`}
                  />
                  <span>Academic tone</span>
                </button>
                <span className="text-[11px] text-[#A1A1AA]">
                  {csvQueue.length} in browser
                </span>
              </div>

              <p className="text-[11px] text-[#71717A] leading-snug">
                Columns: Name, Email, Organization, Focus/Note. Never uploaded.
              </p>
            </div>

            {csvError && (
              <p className="px-4 py-2.5 text-[12px] text-red-600 border-b border-[#F4F4F5]">
                {csvError}
              </p>
            )}

            {csvQueue.length === 0 ? (
              <div className="px-4 py-8 text-center text-[12px] text-[#71717A]">
                Upload a CSV to queue outreach rows locally.
              </div>
            ) : (
              <ul className="divide-y divide-[#F4F4F5]">
                {csvQueue.map((row) => (
                  <li
                    key={row.id}
                    className="flex items-center justify-between gap-2.5 px-4 py-3 hover:bg-[#FAFAFA] transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-medium text-[#18181B]">
                        {row.name}{' '}
                        <span className="font-normal text-[#71717A]">
                          · {row.organization}
                        </span>
                      </p>
                      <p className="truncate text-[11px] text-[#71717A]">
                        {row.email || 'No email'}
                        {row.note ? ` — ${row.note}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUseCsvContact(
                          row,
                          csvAcademicTone ? 'academic' : 'standard',
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#18181B] hover:border-[#18181B] hover:bg-[#18181B] hover:text-white transition-colors shrink-0"
                    >
                      <span>Use</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop: docked sticky right-side panel */}
      <aside
        aria-label="Find Jobs panel"
        data-tour="find-jobs-panel"
        className="hidden lg:flex lg:w-[380px] xl:w-[420px] shrink-0 sticky top-[52px] h-[calc(100vh-52px)] border-l border-[#E4E4E7] overflow-hidden flex-col"
      >
        {panelBody}
      </aside>

      {/* Mobile / Tablet: slide-over drawer */}
      <div className="fixed inset-0 z-40 lg:hidden flex justify-end">
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 bg-[#18181B]/25 backdrop-blur-[1px]"
        />
        <aside
          aria-label="Find Jobs drawer"
          className="relative z-10 flex h-full w-full max-w-[380px] border-l border-[#E4E4E7] shadow-[0_12px_40px_rgba(0,0,0,0.12)] flex-col overflow-hidden"
        >
          {panelBody}
        </aside>
      </div>
    </>
  );
}

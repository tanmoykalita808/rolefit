import {
  type ApplicationRecord,
  type BackupPayload,
  EMPTY_PROFILE,
  type MasterProfile,
  createId,
} from '../types/profile';

export const PROFILE_STORAGE_KEY = 'rolefit_profile';
export const APPLICATIONS_STORAGE_KEY = 'rolefit_applications';
export const USER_SAVED_KEY = 'rolefit_user_saved';

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function cloneEmptyProfile(): MasterProfile {
  return {
    personal: { ...EMPTY_PROFILE.personal },
    education: [],
    experience: [],
    projects: [],
    skills: {},
    leadership: [],
    achievements: [],
  };
}

export function normalizeIncomingProfile(raw: unknown): MasterProfile {
  if (!isRecord(raw)) {
    return cloneEmptyProfile();
  }

  const p = isRecord(raw.personal) ? raw.personal : {};
  const personal = {
    fullName: asString(p.fullName),
    roleSubtitle: asString(p.roleSubtitle),
    phone: asString(p.phone),
    email: asString(p.email),
    location: asString(p.location),
    linkedin: asString(p.linkedin),
    github: asString(p.github),
    portfolio: asString(p.portfolio),
  };

  const education = Array.isArray(raw.education)
    ? raw.education
        .filter(isRecord)
        .map((item) => ({
          id: asString(item.id) || createId('edu'),
          degree: asString(item.degree),
          institution: asString(item.institution),
          dates: asString(item.dates),
          score: asString(item.score),
          details: asString(item.details),
        }))
        .filter((item) => item.degree || item.institution)
    : [];

  const experience = Array.isArray(raw.experience)
    ? raw.experience
        .filter(isRecord)
        .map((item) => ({
          id: asString(item.id) || createId('exp'),
          title: asString(item.title),
          organization: asString(item.organization),
          dates: asString(item.dates),
          technologies: asStringArray(item.technologies),
          bullets: asStringArray(item.bullets),
        }))
        .filter((item) => item.title || item.organization)
    : [];

  const projects = Array.isArray(raw.projects)
    ? raw.projects
        .filter(isRecord)
        .map((item) => ({
          id: asString(item.id) || createId('proj'),
          name: asString(item.name),
          url: asString(item.url),
          techStack: asStringArray(item.techStack),
          categoryTags: asStringArray(item.categoryTags),
          bullets: asStringArray(item.bullets),
        }))
        .filter((item) => item.name)
    : [];

  const skills: Record<string, string[]> = {};
  if (isRecord(raw.skills)) {
    for (const [category, values] of Object.entries(raw.skills)) {
      const cleanCat = category.trim();
      if (!cleanCat) continue;
      const list = asStringArray(values);
      if (list.length > 0) {
        skills[cleanCat] = list;
      }
    }
  }

  const leadership = Array.isArray(raw.leadership)
    ? raw.leadership
        .filter(isRecord)
        .map((item) => ({
          id: asString(item.id) || createId('lead'),
          role: asString(item.role),
          organization: asString(item.organization),
          dates: asString(item.dates),
          impact: asString(item.impact),
        }))
        .filter((item) => item.role || item.organization)
    : [];

  const achievements = Array.isArray(raw.achievements)
    ? raw.achievements
        .filter(isRecord)
        .map((item) => ({
          id: asString(item.id) || createId('ach'),
          title: asString(item.title),
          context: asString(item.context),
          metric: asString(item.metric),
        }))
        .filter((item) => item.title)
    : [];

  return {
    personal,
    education,
    experience,
    projects,
    skills,
    leadership,
    achievements,
  };
}

export function loadProfile(): MasterProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return cloneEmptyProfile();
    const parsed: unknown = JSON.parse(raw);
    return normalizeIncomingProfile(parsed);
  } catch {
    return cloneEmptyProfile();
  }
}

export function saveProfile(profile: MasterProfile, markUserSaved = true): void {
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  if (markUserSaved) {
    localStorage.setItem(USER_SAVED_KEY, 'true');
  }
}

export function hasUserSaved(): boolean {
  try {
    return localStorage.getItem(USER_SAVED_KEY) === 'true';
  } catch {
    return false;
  }
}

const VALID_STATUSES = new Set([
  'Drafted',
  'Applied',
  'Replied',
  'Interview',
  'Rejected',
]);

function normalizeApplicationRecord(raw: unknown): ApplicationRecord | null {
  if (!isRecord(raw)) return null;
  const rawStatus = asString(raw.status);
  const status = (
    VALID_STATUSES.has(rawStatus) ? rawStatus : 'Drafted'
  ) as ApplicationRecord['status'];

  const score =
    typeof raw.atsScorePct === 'number' && Number.isFinite(raw.atsScorePct)
      ? Math.max(0, Math.min(100, Math.round(raw.atsScorePct)))
      : 0;

  return {
    id: asString(raw.id) || createId('app'),
    companyName: asString(raw.companyName) || 'Untitled Company',
    companyUrl: asString(raw.companyUrl),
    roleTitle: asString(raw.roleTitle),
    createdAt: asString(raw.createdAt) || new Date().toISOString(),
    template: asString(raw.template) || 'Classic 2-Column',
    atsScorePct: score,
    status,
    notes: asString(raw.notes),
  };
}

export function loadApplications(): ApplicationRecord[] {
  try {
    const raw = localStorage.getItem(APPLICATIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeApplicationRecord)
      .filter((item): item is ApplicationRecord => item !== null);
  } catch {
    return [];
  }
}

export function saveApplications(apps: ApplicationRecord[]): void {
  localStorage.setItem(APPLICATIONS_STORAGE_KEY, JSON.stringify(apps));
}

export function clearAllRoleFitData(): void {
  localStorage.removeItem(PROFILE_STORAGE_KEY);
  localStorage.removeItem(APPLICATIONS_STORAGE_KEY);
  localStorage.removeItem(USER_SAVED_KEY);
}

export function validateBackupJson(
  text: string,
): { ok: true; payload: BackupPayload } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'That file is not valid JSON. Choose a RoleFit backup (.json) file.' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Backup file structure is invalid. Expected a JSON object.' };
  }

  const rawProfile: Record<string, unknown> = isRecord(parsed.profile)
    ? parsed.profile
    : parsed;

  const expectedKeys = [
    'personal',
    'education',
    'experience',
    'projects',
    'skills',
    'leadership',
    'achievements',
  ];
  const hasAnyKey = expectedKeys.some((key) => key in rawProfile);
  if (!hasAnyKey) {
    return {
      ok: false,
      error: 'No RoleFit profile sections were found in that JSON file.',
    };
  }

  const profile = normalizeIncomingProfile(rawProfile);
  const rawApps = Array.isArray(parsed.applications) ? parsed.applications : [];
  const applications: ApplicationRecord[] = rawApps
    .map(normalizeApplicationRecord)
    .filter((item): item is ApplicationRecord => item !== null);

  return {
    ok: true,
    payload: {
      version: typeof parsed.version === 'number' ? parsed.version : 2,
      exportedAt: asString(parsed.exportedAt) || new Date().toISOString(),
      profile,
      applications,
    },
  };
}

export function downloadBackupJson(
  profile: MasterProfile,
  applications: ApplicationRecord[],
): void {
  const payload: BackupPayload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    profile,
    applications,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  anchor.href = url;
  anchor.download = `rolefit-backup-${dateStamp}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

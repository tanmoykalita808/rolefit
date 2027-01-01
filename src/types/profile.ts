export interface PersonalInfo {
  fullName: string;
  roleSubtitle: string;
  phone: string;
  email: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
}

export interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  dates: string;
  score: string;
  details: string;
}

export interface ExperienceItem {
  id: string;
  title: string;
  organization: string;
  dates: string;
  technologies: string[];
  bullets: string[];
}

export interface ProjectItem {
  id: string;
  name: string;
  url: string;
  techStack: string[];
  categoryTags: string[];
  bullets: string[];
}

export interface LeadershipItem {
  id: string;
  role: string;
  organization: string;
  dates: string;
  impact: string;
}

export interface AchievementItem {
  id: string;
  title: string;
  context: string;
  metric: string;
}

export interface MasterProfile {
  personal: PersonalInfo;
  education: EducationItem[];
  experience: ExperienceItem[];
  projects: ProjectItem[];
  skills: Record<string, string[]>;
  leadership: LeadershipItem[];
  achievements: AchievementItem[];
}

export type ApplicationStatus =
  | 'Drafted'
  | 'Applied'
  | 'Replied'
  | 'Interview'
  | 'Rejected';

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  'Drafted',
  'Applied',
  'Replied',
  'Interview',
  'Rejected',
];

export interface ApplicationRecord {
  id: string;
  companyName: string;
  companyUrl: string;
  roleTitle: string;
  createdAt: string;
  template: string;
  atsScorePct: number;
  status: ApplicationStatus;
  notes: string;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  profile: MasterProfile;
  applications: ApplicationRecord[];
}

export type AppTab = 'quick' | 'profile' | 'applications' | 'settings';

export type ProfileSectionKey =
  | 'personal'
  | 'education'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'leadership'
  | 'achievements';

export const PROJECT_CATEGORY_SUGGESTIONS: string[] = [
  'Product',
  'Data Analytics',
  'AI/CV',
  'Full-Stack',
  'Operations/GTM',
];

export const SKILL_CATEGORY_SUGGESTIONS: string[] = [
  'Programming',
  'Data & Analytics',
  'AI & ML',
  'Visualization & Tools',
  'Product & Business',
];

export const EMPTY_PROFILE: MasterProfile = {
  personal: {
    fullName: '',
    roleSubtitle: '',
    phone: '',
    email: '',
    location: '',
    linkedin: '',
    github: '',
    portfolio: '',
  },
  education: [],
  experience: [],
  projects: [],
  skills: {},
  leadership: [],
  achievements: [],
};

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(\/|$)/i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function countTotalSkills(skills: Record<string, string[]>): number {
  const seen = new Set<string>();
  for (const list of Object.values(skills)) {
    for (const item of list) {
      const key = item.trim().toLowerCase();
      if (key) seen.add(key);
    }
  }
  return seen.size;
}

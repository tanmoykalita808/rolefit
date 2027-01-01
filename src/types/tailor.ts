import type { MasterProfile } from './profile';

export type TemplateId = 'classic-two-column' | 'ats-single-column';
export type DensityMode = 'compact' | 'balanced' | 'spacious';
export type AccentColorId = 'black' | 'indigo' | 'navy' | 'slate' | 'forest';

export const ACCENT_COLORS: Record<
  AccentColorId,
  { label: string; hex: string; ruleHex: string }
> = {
  black: { label: 'Classic Black', hex: '#111827', ruleHex: '#1f2937' },
  indigo: { label: 'Calm Indigo', hex: '#3730a3', ruleHex: '#6366f1' },
  navy: { label: 'Deep Navy', hex: '#1e3a5f', ruleHex: '#3b608c' },
  slate: { label: 'Slate Charcoal', hex: '#334155', ruleHex: '#64748b' },
  forest: { label: 'Muted Forest', hex: '#14532d', ruleHex: '#2f6f4a' },
};

export const DENSITY_PRESETS: Record<
  DensityMode,
  {
    label: string;
    bodyPt: number;
    smallPt: number;
    headingPt: number;
    namePt: number;
    lineHeight: number;
    sectionGapPx: number;
    itemGapPx: number;
    bulletGapPx: number;
    paddingY: number;
    paddingX: number;
  }
> = {
  compact: {
    label: 'Compact',
    bodyPt: 8.8,
    smallPt: 7.9,
    headingPt: 8.8,
    namePt: 18.5,
    lineHeight: 1.32,
    sectionGapPx: 11,
    itemGapPx: 7,
    bulletGapPx: 2.5,
    paddingY: 22,
    paddingX: 26,
  },
  balanced: {
    label: 'Balanced',
    bodyPt: 9.4,
    smallPt: 8.4,
    headingPt: 9.3,
    namePt: 20,
    lineHeight: 1.38,
    sectionGapPx: 14,
    itemGapPx: 9,
    bulletGapPx: 3.5,
    paddingY: 28,
    paddingX: 30,
  },
  spacious: {
    label: 'Spacious',
    bodyPt: 10.1,
    smallPt: 8.9,
    headingPt: 9.8,
    namePt: 21.5,
    lineHeight: 1.44,
    sectionGapPx: 17,
    itemGapPx: 11,
    bulletGapPx: 4.5,
    paddingY: 32,
    paddingX: 32,
  },
};

export interface StrategistOutput {
  companyName: string;
  companySummary: string;
  atsKeywords: string[];
  recommendedAngle: string;
  outreachHook: string;
  sourceUsed: 'url_context' | 'notes_fallback' | 'url_and_notes';
  urlRetrievalNote?: string;
}

export interface TailoredExperienceItem {
  id: string;
  title: string;
  organization: string;
  dates: string;
  technologies: string[];
  bullets: string[];
}

export interface TailoredProjectItem {
  id: string;
  name: string;
  url: string;
  techStack: string[];
  bullets: string[];
}

export interface TailoredSkillGroup {
  category: string;
  items: string[];
}

export interface TailoredEducationItem {
  id: string;
  degree: string;
  institution: string;
  dates: string;
  score: string;
  details: string;
}

export interface TailoredResumeData {
  headline: string;
  summary: string;
  experience: TailoredExperienceItem[];
  projects: TailoredProjectItem[];
  skills: TailoredSkillGroup[];
  education: TailoredEducationItem[];
  leadership: string[];
  achievements: string[];
  emailSubject: string;
  emailBody: string;
  linkedinDm: string;
  reasoningBullets: string[];
}

export interface AtsEvaluation {
  matchedKeywords: string[];
  missingKeywords: string[];
  atsScorePct: number;
}

export interface AgentTraceStep {
  step: string;
  label: string;
  status: 'ok' | 'warning' | 'retry';
  detail: string;
  durationMs: number;
}

export interface TailorResult {
  strategist: StrategistOutput;
  resume: TailoredResumeData;
  ats: AtsEvaluation;
  removedUnverifiedSkills: string[];
  trace: AgentTraceStep[];
  model: string;
  createdAt: string;
  targetRole: string;
  companyUrl: string;
}

export interface TailorRequestPayload {
  masterProfile: MasterProfile;
  companyUrl?: string;
  companyNotesFallback?: string;
  targetRole: string;
  optionalHook?: string;
  templateId?: TemplateId;
  accentColor?: AccentColorId;
}

export interface FitRequestPayload {
  mode: 'trim' | 'balance';
  masterProfile: MasterProfile;
  resume: TailoredResumeData;
  atsKeywords: string[];
  targetRole: string;
  overflowPx?: number;
  fillPct?: number;
}

export interface RefineRequestPayload {
  masterProfile: MasterProfile;
  tailoredResume: TailoredResumeData;
  userInstruction: string;
  atsKeywords: string[];
  targetRole: string;
}

export interface PageMeasurement {
  contentHeight: number;
  pageHeight: number;
  fillPct: number;
  overflowPx: number;
  status: 'optimal' | 'overflow' | 'underfilled';
}

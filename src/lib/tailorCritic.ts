import type { MasterProfile } from '../types/profile';
import type {
  AtsEvaluation,
  TailoredProjectItem,
  TailoredResumeData,
  TailoredSkillGroup,
} from '../types/tailor';

/**
 * Normalizes a skill/tool token for forgiving verification:
 * - lowercases
 * - strips parenthetical notes e.g. "SQL (Window Functions, CTEs)" -> "sql"
 * - strips punctuation & collapses whitespace ("Power BI" == "powerbi")
 */
export function normalizeCompact(raw: string): string {
  const withoutParens = raw.replace(/\([^)]*\)/g, ' ');
  return withoutParens
    .toLowerCase()
    .replace(/[^a-z0-9+#]/g, '')
    .trim();
}

export function normalizeSpaced(raw: string): string {
  const withoutParens = raw.replace(/\([^)]*\)/g, ' ');
  return withoutParens
    .toLowerCase()
    .replace(/[^a-z0-9+#\s./-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function addTokenVariants(set: Set<string>, raw: string) {
  const clean = raw.trim();
  if (!clean) return;
  const fullCompact = clean.toLowerCase().replace(/[^a-z0-9+#]/g, '');
  if (fullCompact.length >= 2) set.add(fullCompact);

  const baseCompact = normalizeCompact(clean);
  if (baseCompact.length >= 2) set.add(baseCompact);

  // Split parenthetical items so "SQL (CTEs, Window Functions)" allows "CTEs" too
  const parenMatches = clean.match(/\(([^)]+)\)/g);
  if (parenMatches) {
    for (const match of parenMatches) {
      const inner = match.slice(1, -1);
      for (const part of inner.split(/[,;/|]/)) {
        const partCompact = part.toLowerCase().replace(/[^a-z0-9+#]/g, '');
        if (partCompact.length >= 2) set.add(partCompact);
      }
    }
  }

  // Split slash / & / comma composites
  for (const part of clean.split(/[,/|;&]/)) {
    const p = normalizeCompact(part);
    if (p.length >= 2) set.add(p);
  }
}

export function buildProfileTextCorpus(profile: MasterProfile): string {
  const parts: string[] = [
    profile.personal.roleSubtitle,
    ...profile.education.flatMap((e) => [e.degree, e.institution, e.details]),
    ...profile.experience.flatMap((e) => [
      e.title,
      e.organization,
      ...e.technologies,
      ...e.bullets,
    ]),
    ...profile.projects.flatMap((p) => [
      p.name,
      ...p.techStack,
      ...p.categoryTags,
      ...p.bullets,
    ]),
    ...Object.entries(profile.skills).flatMap(([cat, list]) => [cat, ...list]),
    ...profile.leadership.flatMap((l) => [l.role, l.organization, l.impact]),
    ...profile.achievements.flatMap((a) => [a.title, a.context, a.metric]),
  ];
  return parts.join(' ').toLowerCase();
}

export function buildSkillAllowlist(profile: MasterProfile): {
  tokens: Set<string>;
  corpusCompact: string;
  corpusSpaced: string;
} {
  const tokens = new Set<string>();

  for (const list of Object.values(profile.skills)) {
    for (const skill of list) addTokenVariants(tokens, skill);
  }
  for (const exp of profile.experience) {
    for (const tech of exp.technologies) addTokenVariants(tokens, tech);
    for (const bullet of exp.bullets) {
      for (const word of bullet.split(/[\s,;/()]+/)) {
        const w = word.toLowerCase().replace(/[^a-z0-9+#]/g, '');
        if (w.length >= 2) tokens.add(w);
      }
    }
  }
  for (const proj of profile.projects) {
    for (const tech of proj.techStack) addTokenVariants(tokens, tech);
    for (const tag of proj.categoryTags) addTokenVariants(tokens, tag);
    for (const bullet of proj.bullets) {
      for (const word of bullet.split(/[\s,;/()]+/)) {
        const w = word.toLowerCase().replace(/[^a-z0-9+#]/g, '');
        if (w.length >= 2) tokens.add(w);
      }
    }
  }
  for (const edu of profile.education) {
    for (const word of `${edu.degree} ${edu.details}`.split(/[\s,;/()]+/)) {
      const w = word.toLowerCase().replace(/[^a-z0-9+#]/g, '');
      if (w.length >= 2) tokens.add(w);
    }
  }
  for (const lead of profile.leadership) {
    for (const word of `${lead.role} ${lead.impact}`.split(/[\s,;/()]+/)) {
      const w = word.toLowerCase().replace(/[^a-z0-9+#]/g, '');
      if (w.length >= 2) tokens.add(w);
    }
  }

  const rawCorpus = buildProfileTextCorpus(profile);
  const corpusSpaced = rawCorpus
    .replace(/[^a-z0-9+#\s]/g, ' ')
    .replace(/\s+/g, ' ');
  const corpusCompact = rawCorpus.replace(/[^a-z0-9+#]/g, '');

  return { tokens, corpusCompact, corpusSpaced };
}

export function isSkillVerified(
  skill: string,
  allowlist: ReturnType<typeof buildSkillAllowlist>,
): boolean {
  const clean = skill.trim();
  if (!clean) return false;

  const baseCompact = normalizeCompact(clean);
  const fullCompact = clean.toLowerCase().replace(/[^a-z0-9+#]/g, '');

  if (baseCompact.length >= 2 && allowlist.tokens.has(baseCompact)) return true;
  if (fullCompact.length >= 2 && allowlist.tokens.has(fullCompact)) return true;

  // Check exact phrase in spaced corpus or compact corpus (handles "PowerBI" vs "Power BI")
  const baseSpaced = normalizeSpaced(clean);
  if (baseSpaced.length >= 3 && allowlist.corpusSpaced.includes(baseSpaced)) {
    return true;
  }
  if (baseCompact.length >= 4 && allowlist.corpusCompact.includes(baseCompact)) {
    return true;
  }

  // Multi-word skill: verify if all meaningful words (>=3 chars) exist in allowlist
  const words = baseSpaced
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['and', 'for', 'the', 'with'].includes(w));
  if (words.length >= 2) {
    const hits = words.filter((w) => {
      const wc = w.replace(/[^a-z0-9+#]/g, '');
      return allowlist.tokens.has(wc) || allowlist.corpusSpaced.includes(w);
    });
    if (hits.length === words.length) return true;
  }

  return false;
}

export function verifyTailoredProjects(
  candidateProjects: TailoredProjectItem[],
  profile: MasterProfile,
): TailoredProjectItem[] {
  const masterById = new Map(profile.projects.map((p) => [p.id, p]));
  const masterByName = new Map(
    profile.projects.map((p) => [p.name.trim().toLowerCase(), p]),
  );

  const seenIds = new Set<string>();
  const verified: TailoredProjectItem[] = [];

  for (const proj of candidateProjects) {
    const matched =
      masterById.get(proj.id) ??
      masterByName.get((proj.name || '').trim().toLowerCase());
    if (!matched || seenIds.has(matched.id)) continue;

    seenIds.add(matched.id);
    verified.push({
      id: matched.id,
      name: matched.name,
      url: matched.url || '',
      techStack:
        Array.isArray(proj.techStack) && proj.techStack.length > 0
          ? proj.techStack
          : matched.techStack,
      bullets: Array.isArray(proj.bullets)
        ? proj.bullets.filter((b) => typeof b === 'string' && b.trim())
        : matched.bullets.slice(0, 3),
    });

    if (verified.length >= 3) break;
  }

  return verified;
}

export function verifyTailoredSkills(
  groups: TailoredSkillGroup[],
  profile: MasterProfile,
): { verifiedGroups: TailoredSkillGroup[]; removedSkills: string[] } {
  const allowlist = buildSkillAllowlist(profile);
  const removedSkills: string[] = [];
  const verifiedGroups: TailoredSkillGroup[] = [];

  for (const group of groups) {
    const category = (group.category || '').trim();
    if (!category || !Array.isArray(group.items)) continue;

    const seen = new Set<string>();
    const kept: string[] = [];
    for (const rawSkill of group.items) {
      if (typeof rawSkill !== 'string') continue;
      const skill = rawSkill.trim();
      if (!skill) continue;
      const key = normalizeCompact(skill) || skill.toLowerCase();
      if (seen.has(key)) continue;

      if (isSkillVerified(skill, allowlist)) {
        seen.add(key);
        kept.push(skill);
      } else {
        removedSkills.push(skill);
      }
    }

    if (kept.length > 0) {
      verifiedGroups.push({ category, items: kept });
    }
  }

  return { verifiedGroups, removedSkills };
}

export function extractResumePlainText(resume: TailoredResumeData): string {
  const chunks: string[] = [
    resume.headline,
    resume.summary,
    ...resume.experience.flatMap((e) => [
      e.title,
      e.organization,
      ...e.technologies,
      ...e.bullets,
    ]),
    ...resume.projects.flatMap((p) => [
      p.name,
      ...p.techStack,
      ...p.bullets,
    ]),
    ...resume.skills.flatMap((s) => [s.category, ...s.items]),
    ...resume.education.flatMap((e) => [e.degree, e.institution, e.details]),
    ...resume.leadership,
    ...resume.achievements,
  ];
  return chunks
    .join(' ')
    .replace(/\*\*/g, '')
    .toLowerCase();
}

export function computeAtsEvaluation(
  atsKeywords: string[],
  resume: TailoredResumeData,
): AtsEvaluation {
  const uniqueKeywords: string[] = [];
  const seen = new Set<string>();
  for (const raw of atsKeywords) {
    const clean = (raw || '').trim();
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      uniqueKeywords.push(clean);
    }
  }

  if (uniqueKeywords.length === 0) {
    return { matchedKeywords: [], missingKeywords: [], atsScorePct: 100 };
  }

  const text = extractResumePlainText(resume);
  const textCompact = text.replace(/[^a-z0-9+#]/g, '');

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const keyword of uniqueKeywords) {
    const kwLower = keyword.toLowerCase();
    const kwCompact = normalizeCompact(keyword);
    const matchedDirect = text.includes(kwLower);
    const matchedCompact = kwCompact.length >= 3 && textCompact.includes(kwCompact);

    if (matchedDirect || matchedCompact) {
      matchedKeywords.push(keyword);
    } else {
      missingKeywords.push(keyword);
    }
  }

  const atsScorePct = Math.round(
    (matchedKeywords.length / uniqueKeywords.length) * 100,
  );

  return { matchedKeywords, missingKeywords, atsScorePct };
}

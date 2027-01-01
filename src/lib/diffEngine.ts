import {
  type AchievementItem,
  type EducationItem,
  type ExperienceItem,
  type LeadershipItem,
  type MasterProfile,
  type PersonalInfo,
  type ProfileSectionKey,
  type ProjectItem,
  createId,
} from '../types/profile';

export type DiffKind =
  | 'personal_field'
  | 'education_new'
  | 'education_field'
  | 'experience_new'
  | 'experience_bullet'
  | 'experience_tech'
  | 'experience_dates'
  | 'project_new'
  | 'project_url'
  | 'project_bullet'
  | 'project_tech'
  | 'project_tag'
  | 'skill_new'
  | 'leadership_new'
  | 'leadership_field'
  | 'achievement_new'
  | 'achievement_field';

export interface DiffItem {
  id: string;
  section: ProfileSectionKey;
  kind: DiffKind;
  label: string;
  detail: string;
  meta?: string;
  payload: Record<string, unknown>;
}

const PERSONAL_LABELS: Record<keyof PersonalInfo, string> = {
  fullName: 'Full Name',
  roleSubtitle: 'Role Subtitle',
  phone: 'Phone',
  email: 'Email',
  location: 'Location',
  linkedin: 'LinkedIn',
  github: 'GitHub',
  portfolio: 'Portfolio',
};

function norm(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function samePair(a1: string, a2: string, b1: string, b2: string): boolean {
  return norm(a1) === norm(b1) && norm(a2) === norm(b2);
}

function hasTextInList(list: string[], candidate: string): boolean {
  const key = norm(candidate);
  return list.some((item) => norm(item) === key);
}

export function computeProfileDiff(
  current: MasterProfile,
  incoming: MasterProfile,
): DiffItem[] {
  const diffs: DiffItem[] = [];
  let seq = 0;
  const nextId = (prefix: string) => `${prefix}_${++seq}`;

  // 1. Personal fields (only missing fields)
  (Object.keys(PERSONAL_LABELS) as (keyof PersonalInfo)[]).forEach((field) => {
    const incomingVal = incoming.personal[field]?.trim();
    const currentVal = current.personal[field]?.trim();
    if (incomingVal && !currentVal) {
      diffs.push({
        id: nextId('diff_personal'),
        section: 'personal',
        kind: 'personal_field',
        label: PERSONAL_LABELS[field],
        detail: incomingVal,
        meta: 'Missing contact field',
        payload: { field, value: incomingVal },
      });
    }
  });

  // 2. Education
  const matchedEduKeys = new Set<string>();
  for (const edu of incoming.education) {
    const dedupKey = `${norm(edu.degree)}||${norm(edu.institution)}`;
    if (matchedEduKeys.has(dedupKey)) continue;
    matchedEduKeys.add(dedupKey);

    const existing = current.education.find((e) =>
      samePair(e.degree, e.institution, edu.degree, edu.institution),
    );
    if (!existing) {
      diffs.push({
        id: nextId('diff_edu'),
        section: 'education',
        kind: 'education_new',
        label: edu.degree || edu.institution,
        detail: [edu.institution, edu.dates, edu.score].filter(Boolean).join(' · '),
        meta: 'New entry',
        payload: { item: edu },
      });
    } else {
      for (const field of ['dates', 'score', 'details'] as const) {
        if (edu[field] && !existing[field]) {
          diffs.push({
            id: nextId('diff_edu_f'),
            section: 'education',
            kind: 'education_field',
            label: `${existing.degree || existing.institution} — missing ${field}`,
            detail: edu[field],
            meta: 'Enriches existing entry',
            payload: { targetId: existing.id, field, value: edu[field] },
          });
        }
      }
    }
  }

  // 3. Experience
  const seenExpKeys = new Set<string>();
  for (const exp of incoming.experience) {
    const dedupKey = `${norm(exp.title)}||${norm(exp.organization)}`;
    if (seenExpKeys.has(dedupKey)) continue;
    seenExpKeys.add(dedupKey);

    const existing = current.experience.find((e) =>
      samePair(e.title, e.organization, exp.title, exp.organization),
    );
    if (!existing) {
      const bulletPreview = exp.bullets.length
        ? `${exp.bullets.length} bullet${exp.bullets.length === 1 ? '' : 's'}`
        : 'No bullets yet';
      diffs.push({
        id: nextId('diff_exp'),
        section: 'experience',
        kind: 'experience_new',
        label: `${exp.title} — ${exp.organization}`,
        detail: [exp.dates, bulletPreview].filter(Boolean).join(' · '),
        meta: exp.technologies.length ? exp.technologies.slice(0, 5).join(', ') : 'New role',
        payload: { item: exp },
      });
    } else {
      if (exp.dates && !existing.dates) {
        diffs.push({
          id: nextId('diff_exp_d'),
          section: 'experience',
          kind: 'experience_dates',
          label: `${existing.title} (${existing.organization}) — dates`,
          detail: exp.dates,
          meta: 'Missing dates',
          payload: { targetId: existing.id, dates: exp.dates },
        });
      }
      for (const tech of exp.technologies) {
        if (!hasTextInList(existing.technologies, tech)) {
          diffs.push({
            id: nextId('diff_exp_t'),
            section: 'experience',
            kind: 'experience_tech',
            label: `${existing.title} (${existing.organization}) — technology`,
            detail: tech,
            meta: 'New tech',
            payload: { targetId: existing.id, tech },
          });
        }
      }
      for (const bullet of exp.bullets) {
        if (!hasTextInList(existing.bullets, bullet)) {
          diffs.push({
            id: nextId('diff_exp_b'),
            section: 'experience',
            kind: 'experience_bullet',
            label: `${existing.title} (${existing.organization}) — new bullet`,
            detail: bullet,
            meta: 'Missing metric or detail',
            payload: { targetId: existing.id, bullet },
          });
        }
      }
    }
  }

  // 4. Projects
  const seenProjKeys = new Set<string>();
  for (const proj of incoming.projects) {
    const key = norm(proj.name);
    if (!key || seenProjKeys.has(key)) continue;
    seenProjKeys.add(key);

    const existing = current.projects.find((p) => norm(p.name) === key);
    if (!existing) {
      const bulletPreview = proj.bullets.length
        ? `${proj.bullets.length} bullet${proj.bullets.length === 1 ? '' : 's'}`
        : 'No bullets yet';
      diffs.push({
        id: nextId('diff_proj'),
        section: 'projects',
        kind: 'project_new',
        label: proj.name,
        detail: [
          proj.categoryTags.join(', '),
          bulletPreview,
          proj.url ? 'Includes link' : '',
        ]
          .filter(Boolean)
          .join(' · '),
        meta: proj.techStack.length ? proj.techStack.slice(0, 6).join(', ') : 'New project',
        payload: { item: proj },
      });
    } else {
      if (proj.url && !existing.url) {
        diffs.push({
          id: nextId('diff_proj_u'),
          section: 'projects',
          kind: 'project_url',
          label: `${existing.name} — URL`,
          detail: proj.url,
          meta: 'Missing link',
          payload: { targetId: existing.id, url: proj.url },
        });
      }
      for (const tech of proj.techStack) {
        if (!hasTextInList(existing.techStack, tech)) {
          diffs.push({
            id: nextId('diff_proj_t'),
            section: 'projects',
            kind: 'project_tech',
            label: `${existing.name} — tech stack`,
            detail: tech,
            meta: 'New technology',
            payload: { targetId: existing.id, tech },
          });
        }
      }
      for (const tag of proj.categoryTags) {
        if (!hasTextInList(existing.categoryTags, tag)) {
          diffs.push({
            id: nextId('diff_proj_tag'),
            section: 'projects',
            kind: 'project_tag',
            label: `${existing.name} — category`,
            detail: tag,
            meta: 'New category tag',
            payload: { targetId: existing.id, tag },
          });
        }
      }
      for (const bullet of proj.bullets) {
        if (!hasTextInList(existing.bullets, bullet)) {
          diffs.push({
            id: nextId('diff_proj_b'),
            section: 'projects',
            kind: 'project_bullet',
            label: `${existing.name} — new bullet`,
            detail: bullet,
            meta: 'Missing metric or detail',
            payload: { targetId: existing.id, bullet },
          });
        }
      }
    }
  }

  // 5. Skills (case-insensitive dedup across categories)
  const existingSkillCatMap = new Map<string, string>();
  const existingSkillsGlobal = new Set<string>();
  for (const [cat, list] of Object.entries(current.skills)) {
    existingSkillCatMap.set(norm(cat), cat);
    for (const s of list) {
      existingSkillsGlobal.add(`${norm(cat)}||${norm(s)}`);
    }
  }
  const queuedSkills = new Set<string>();
  for (const [incomingCat, skills] of Object.entries(incoming.skills)) {
    const cleanCat = incomingCat.trim();
    if (!cleanCat) continue;
    const resolvedCat = existingSkillCatMap.get(norm(cleanCat)) ?? cleanCat;
    for (const skill of skills) {
      const cleanSkill = skill.trim();
      if (!cleanSkill) continue;
      const skillKey = `${norm(resolvedCat)}||${norm(cleanSkill)}`;
      if (existingSkillsGlobal.has(skillKey) || queuedSkills.has(skillKey)) {
        continue;
      }
      queuedSkills.add(skillKey);
      diffs.push({
        id: nextId('diff_skill'),
        section: 'skills',
        kind: 'skill_new',
        label: cleanSkill,
        detail: `Category: ${resolvedCat}`,
        meta: 'New skill',
        payload: { category: resolvedCat, skill: cleanSkill },
      });
    }
  }

  // 6. Leadership
  const seenLeadKeys = new Set<string>();
  for (const lead of incoming.leadership) {
    const dedupKey = `${norm(lead.role)}||${norm(lead.organization)}`;
    if (seenLeadKeys.has(dedupKey)) continue;
    seenLeadKeys.add(dedupKey);

    const existing = current.leadership.find((l) =>
      samePair(l.role, l.organization, lead.role, lead.organization),
    );
    if (!existing) {
      diffs.push({
        id: nextId('diff_lead'),
        section: 'leadership',
        kind: 'leadership_new',
        label: `${lead.role}${lead.organization ? ` — ${lead.organization}` : ''}`,
        detail: [lead.dates, lead.impact].filter(Boolean).join(' · '),
        meta: 'New leadership entry',
        payload: { item: lead },
      });
    } else {
      for (const field of ['dates', 'impact'] as const) {
        if (lead[field] && !existing[field]) {
          diffs.push({
            id: nextId('diff_lead_f'),
            section: 'leadership',
            kind: 'leadership_field',
            label: `${existing.role} — missing ${field}`,
            detail: lead[field],
            meta: 'Enriches existing entry',
            payload: { targetId: existing.id, field, value: lead[field] },
          });
        }
      }
    }
  }

  // 7. Achievements
  const seenAchKeys = new Set<string>();
  for (const ach of incoming.achievements) {
    const key = norm(ach.title);
    if (!key || seenAchKeys.has(key)) continue;
    seenAchKeys.add(key);

    const existing = current.achievements.find((a) => norm(a.title) === key);
    if (!existing) {
      diffs.push({
        id: nextId('diff_ach'),
        section: 'achievements',
        kind: 'achievement_new',
        label: ach.title,
        detail: [ach.context, ach.metric].filter(Boolean).join(' · '),
        meta: 'New achievement',
        payload: { item: ach },
      });
    } else {
      for (const field of ['context', 'metric'] as const) {
        if (ach[field] && !existing[field]) {
          diffs.push({
            id: nextId('diff_ach_f'),
            section: 'achievements',
            kind: 'achievement_field',
            label: `${existing.title} — missing ${field}`,
            detail: ach[field],
            meta: 'Enriches existing entry',
            payload: { targetId: existing.id, field, value: ach[field] },
          });
        }
      }
    }
  }

  return diffs;
}

export function applySelectedDiffs(
  current: MasterProfile,
  diffs: DiffItem[],
  selectedIds: Set<string>,
): MasterProfile {
  const next: MasterProfile = {
    personal: { ...current.personal },
    education: current.education.map((e) => ({ ...e })),
    experience: current.experience.map((e) => ({
      ...e,
      technologies: [...e.technologies],
      bullets: [...e.bullets],
    })),
    projects: current.projects.map((p) => ({
      ...p,
      techStack: [...p.techStack],
      categoryTags: [...p.categoryTags],
      bullets: [...p.bullets],
    })),
    skills: Object.fromEntries(
      Object.entries(current.skills).map(([k, v]) => [k, [...v]]),
    ),
    leadership: current.leadership.map((l) => ({ ...l })),
    achievements: current.achievements.map((a) => ({ ...a })),
  };

  for (const diff of diffs) {
    if (!selectedIds.has(diff.id)) continue;

    switch (diff.kind) {
      case 'personal_field': {
        const field = diff.payload.field as keyof PersonalInfo;
        const value = diff.payload.value as string;
        if (!next.personal[field]) {
          next.personal[field] = value;
        }
        break;
      }
      case 'education_new': {
        const item = diff.payload.item as EducationItem;
        next.education.push({ ...item, id: createId('edu') });
        break;
      }
      case 'education_field': {
        const target = next.education.find((e) => e.id === diff.payload.targetId);
        const field = diff.payload.field as 'dates' | 'score' | 'details';
        if (target && !target[field]) {
          target[field] = diff.payload.value as string;
        }
        break;
      }
      case 'experience_new': {
        const item = diff.payload.item as ExperienceItem;
        next.experience.push({
          ...item,
          id: createId('exp'),
          technologies: [...item.technologies],
          bullets: [...item.bullets],
        });
        break;
      }
      case 'experience_dates': {
        const target = next.experience.find((e) => e.id === diff.payload.targetId);
        if (target && !target.dates) {
          target.dates = diff.payload.dates as string;
        }
        break;
      }
      case 'experience_tech': {
        const target = next.experience.find((e) => e.id === diff.payload.targetId);
        const tech = diff.payload.tech as string;
        if (target && !hasTextInList(target.technologies, tech)) {
          target.technologies.push(tech);
        }
        break;
      }
      case 'experience_bullet': {
        const target = next.experience.find((e) => e.id === diff.payload.targetId);
        const bullet = diff.payload.bullet as string;
        if (target && !hasTextInList(target.bullets, bullet)) {
          target.bullets.push(bullet);
        }
        break;
      }
      case 'project_new': {
        const item = diff.payload.item as ProjectItem;
        next.projects.push({
          ...item,
          id: createId('proj'),
          techStack: [...item.techStack],
          categoryTags: [...item.categoryTags],
          bullets: [...item.bullets],
        });
        break;
      }
      case 'project_url': {
        const target = next.projects.find((p) => p.id === diff.payload.targetId);
        if (target && !target.url) {
          target.url = diff.payload.url as string;
        }
        break;
      }
      case 'project_tech': {
        const target = next.projects.find((p) => p.id === diff.payload.targetId);
        const tech = diff.payload.tech as string;
        if (target && !hasTextInList(target.techStack, tech)) {
          target.techStack.push(tech);
        }
        break;
      }
      case 'project_tag': {
        const target = next.projects.find((p) => p.id === diff.payload.targetId);
        const tag = diff.payload.tag as string;
        if (target && !hasTextInList(target.categoryTags, tag)) {
          target.categoryTags.push(tag);
        }
        break;
      }
      case 'project_bullet': {
        const target = next.projects.find((p) => p.id === diff.payload.targetId);
        const bullet = diff.payload.bullet as string;
        if (target && !hasTextInList(target.bullets, bullet)) {
          target.bullets.push(bullet);
        }
        break;
      }
      case 'skill_new': {
        const category = diff.payload.category as string;
        const skill = diff.payload.skill as string;
        if (!next.skills[category]) {
          next.skills[category] = [];
        }
        if (!hasTextInList(next.skills[category], skill)) {
          next.skills[category].push(skill);
        }
        break;
      }
      case 'leadership_new': {
        const item = diff.payload.item as LeadershipItem;
        next.leadership.push({ ...item, id: createId('lead') });
        break;
      }
      case 'leadership_field': {
        const target = next.leadership.find((l) => l.id === diff.payload.targetId);
        const field = diff.payload.field as 'dates' | 'impact';
        if (target && !target[field]) {
          target[field] = diff.payload.value as string;
        }
        break;
      }
      case 'achievement_new': {
        const item = diff.payload.item as AchievementItem;
        next.achievements.push({ ...item, id: createId('ach') });
        break;
      }
      case 'achievement_field': {
        const target = next.achievements.find((a) => a.id === diff.payload.targetId);
        const field = diff.payload.field as 'context' | 'metric';
        if (target && !target[field]) {
          target[field] = diff.payload.value as string;
        }
        break;
      }
    }
  }

  return next;
}

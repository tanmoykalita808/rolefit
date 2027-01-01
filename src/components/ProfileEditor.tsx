import {
  Award,
  Briefcase,
  Check,
  ExternalLink,
  FolderKanban,
  GraduationCap,
  Pencil,
  Plus,
  Trash2,
  User,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { type ComponentType, useEffect, useState } from 'react';
import {
  type AchievementItem,
  type EducationItem,
  type ExperienceItem,
  type LeadershipItem,
  type MasterProfile,
  PROJECT_CATEGORY_SUGGESTIONS,
  type PersonalInfo,
  type ProfileSectionKey,
  type ProjectItem,
  SKILL_CATEGORY_SUGGESTIONS,
  countTotalSkills,
  createId,
  sanitizeExternalUrl,
} from '../types/profile';
import { BulletListInput } from './BulletListInput';
import { TagListInput } from './TagListInput';

interface ProfileEditorProps {
  profile: MasterProfile;
  activeSection: ProfileSectionKey;
  onSelectSection: (section: ProfileSectionKey) => void;
  onSaveProfile: (next: MasterProfile, toastMessage?: string) => void;
}

const RAIL_ITEMS: Array<{
  key: ProfileSectionKey;
  label: string;
  icon: ComponentType<{ className?: string }>;
}> = [
  { key: 'personal', label: 'Personal', icon: User },
  { key: 'education', label: 'Education', icon: GraduationCap },
  { key: 'experience', label: 'Experience', icon: Briefcase },
  { key: 'projects', label: 'Projects', icon: FolderKanban },
  { key: 'skills', label: 'Skills', icon: Wrench },
  { key: 'leadership', label: 'Leadership', icon: Users },
  { key: 'achievements', label: 'Achievements', icon: Award },
];

const inputClass =
  'w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-[13px] text-[#18181B] placeholder:text-[#A1A1AA] focus:bg-white focus:border-[#18181B] focus:outline-none transition-colors';
const labelClass = 'block text-[12px] font-medium text-[#71717A] mb-1';

function getSectionCount(
  profile: MasterProfile,
  key: ProfileSectionKey,
): number | null {
  switch (key) {
    case 'personal': {
      const filled = Object.values(profile.personal).filter((v) =>
        v.trim(),
      ).length;
      return filled;
    }
    case 'education':
      return profile.education.length;
    case 'experience':
      return profile.experience.length;
    case 'projects':
      return profile.projects.length;
    case 'skills':
      return countTotalSkills(profile.skills);
    case 'leadership':
      return profile.leadership.length;
    case 'achievements':
      return profile.achievements.length;
  }
}

function cleanBullets(list: string[]): string[] {
  return list.map((b) => b.trim()).filter(Boolean);
}

export function ProfileEditor({
  profile,
  activeSection,
  onSelectSection,
  onSaveProfile,
}: ProfileEditorProps) {
  return (
    <section
      aria-label="Profile Editor"
      className="rounded-2xl border border-[#E4E4E7] bg-white overflow-hidden"
    >
      {/* Clean horizontal section tab strip */}
      <div className="border-b border-[#E4E4E7] px-3 py-2 bg-[#FAFAFA]/60">
        <nav
          aria-label="Profile sections"
          className="flex items-center gap-1 overflow-x-auto"
        >
          {RAIL_ITEMS.map(({ key, label }) => {
            const active = activeSection === key;
            const count = getSectionCount(profile, key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectSection(key)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#18181B] text-white font-medium'
                    : 'text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B]'
                }`}
              >
                <span>{label}</span>
                {count !== null && (
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? 'text-white/70' : 'text-[#A1A1AA]'
                    }`}
                  >
                    {key === 'personal' ? `${count}/8` : count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Focused inline editor */}
      <div className="p-5 sm:p-6">
        {activeSection === 'personal' && (
          <PersonalSection
            personal={profile.personal}
            onSave={(nextPersonal) =>
              onSaveProfile(
                { ...profile, personal: nextPersonal },
                'Saved personal details',
              )
            }
          />
        )}
        {activeSection === 'education' && (
          <EducationSection
            items={profile.education}
            onSave={(education, msg) =>
              onSaveProfile({ ...profile, education }, msg)
            }
          />
        )}
        {activeSection === 'experience' && (
          <ExperienceSection
            items={profile.experience}
            onSave={(experience, msg) =>
              onSaveProfile({ ...profile, experience }, msg)
            }
          />
        )}
        {activeSection === 'projects' && (
          <ProjectsSection
            items={profile.projects}
            onSave={(projects, msg) =>
              onSaveProfile({ ...profile, projects }, msg)
            }
          />
        )}
        {activeSection === 'skills' && (
          <SkillsSection
            skills={profile.skills}
            onSave={(skills, msg) => onSaveProfile({ ...profile, skills }, msg)}
          />
        )}
        {activeSection === 'leadership' && (
          <LeadershipSection
            items={profile.leadership}
            onSave={(leadership, msg) =>
              onSaveProfile({ ...profile, leadership }, msg)
            }
          />
        )}
        {activeSection === 'achievements' && (
          <AchievementsSection
            items={profile.achievements}
            onSave={(achievements, msg) =>
              onSaveProfile({ ...profile, achievements }, msg)
            }
          />
        )}
      </div>
    </section>
  );
}

/* ---------------- Personal Section ---------------- */

function PersonalSection({
  personal,
  onSave,
}: {
  personal: PersonalInfo;
  onSave: (next: PersonalInfo) => void;
}) {
  const [form, setForm] = useState<PersonalInfo>(personal);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setForm(personal);
    setDirty(false);
  }, [personal]);

  const update = (field: keyof PersonalInfo, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setDirty(true);
  };

  const fields: Array<{
    key: keyof PersonalInfo;
    label: string;
    placeholder: string;
    type?: string;
    wide?: boolean;
  }> = [
    { key: 'fullName', label: 'Full Name', placeholder: 'e.g., Jordan Patel' },
    {
      key: 'roleSubtitle',
      label: 'Role Subtitle',
      placeholder: 'e.g., Product & Data Analyst',
    },
    {
      key: 'email',
      label: 'Email',
      placeholder: 'you@example.com',
      type: 'email',
    },
    { key: 'phone', label: 'Phone', placeholder: '+1 555 012 3456', type: 'tel' },
    {
      key: 'location',
      label: 'Location',
      placeholder: 'e.g., San Francisco, CA',
    },
    {
      key: 'linkedin',
      label: 'LinkedIn URL',
      placeholder: 'https://linkedin.com/in/...',
    },
    {
      key: 'github',
      label: 'GitHub URL',
      placeholder: 'https://github.com/...',
    },
    {
      key: 'portfolio',
      label: 'Portfolio / Website',
      placeholder: 'https://yoursite.com',
    },
  ];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const trimmed: PersonalInfo = {
          fullName: form.fullName.trim(),
          roleSubtitle: form.roleSubtitle.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          location: form.location.trim(),
          linkedin: form.linkedin.trim(),
          github: form.github.trim(),
          portfolio: form.portfolio.trim(),
        };
        onSave(trimmed);
        setDirty(false);
      }}
      className="space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Personal &amp; Contact Info
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Appears in the header of every tailored resume you generate.
          </p>
        </div>
        <button
          type="submit"
          disabled={!dirty}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#18181B] px-4 py-1.5 text-[12px] font-medium text-white hover:bg-[#27272A] disabled:bg-[#E4E4E7] disabled:text-[#A1A1AA] disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
        >
          <Check className="h-3.5 w-3.5" />
          Save contact info
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {fields.map((f) => (
          <div key={f.key} className={f.wide ? 'sm:col-span-2' : ''}>
            <label htmlFor={`personal-${f.key}`} className={labelClass}>
              {f.label}
            </label>
            <input
              id={`personal-${f.key}`}
              type={f.type ?? 'text'}
              value={form[f.key]}
              onChange={(e) => update(f.key, e.target.value)}
              placeholder={f.placeholder}
              className={inputClass}
            />
          </div>
        ))}
      </div>
    </form>
  );
}

/* ---------------- Education Section ---------------- */

function EducationSection({
  items,
  onSave,
}: {
  items: EducationItem[];
  onSave: (next: EducationItem[], message: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState<EducationItem>({
    id: '',
    degree: '',
    institution: '',
    dates: '',
    score: '',
    details: '',
  });

  const startAdd = () => {
    setDraft({
      id: createId('edu'),
      degree: '',
      institution: '',
      dates: '',
      score: '',
      details: '',
    });
    setEditingId('new');
  };

  const startEdit = (item: EducationItem) => {
    setDraft({ ...item });
    setEditingId(item.id);
  };

  const submitForm = () => {
    if (!draft.degree.trim() && !draft.institution.trim()) return;
    const cleaned: EducationItem = {
      id: draft.id || createId('edu'),
      degree: draft.degree.trim(),
      institution: draft.institution.trim(),
      dates: draft.dates.trim(),
      score: draft.score.trim(),
      details: draft.details.trim(),
    };
    if (editingId === 'new') {
      onSave([...items, cleaned], 'Added education entry');
    } else {
      onSave(
        items.map((item) => (item.id === editingId ? cleaned : item)),
        'Updated education entry',
      );
    }
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Education"
        subtitle="Degrees, coursework, GPA/scores, and relevant honors."
        addLabel="Add education"
        onAdd={startAdd}
        showAdd={editingId === null}
      />

      {editingId !== null && (
        <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="edu-degree" className={labelClass}>
                Degree / Program
              </label>
              <input
                id="edu-degree"
                type="text"
                value={draft.degree}
                onChange={(e) => setDraft({ ...draft, degree: e.target.value })}
                placeholder="e.g., B.S. in Computer Science"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="edu-institution" className={labelClass}>
                Institution
              </label>
              <input
                id="edu-institution"
                type="text"
                value={draft.institution}
                onChange={(e) =>
                  setDraft({ ...draft, institution: e.target.value })
                }
                placeholder="e.g., University of Michigan"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="edu-dates" className={labelClass}>
                Dates
              </label>
              <input
                id="edu-dates"
                type="text"
                value={draft.dates}
                onChange={(e) => setDraft({ ...draft, dates: e.target.value })}
                placeholder="e.g., 2021 – 2025"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="edu-score" className={labelClass}>
                GPA / Score
              </label>
              <input
                id="edu-score"
                type="text"
                value={draft.score}
                onChange={(e) => setDraft({ ...draft, score: e.target.value })}
                placeholder="e.g., 3.85 / 4.0"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="edu-details" className={labelClass}>
                Coursework / Details
              </label>
              <textarea
                id="edu-details"
                rows={2}
                value={draft.details}
                onChange={(e) => setDraft({ ...draft, details: e.target.value })}
                placeholder="Optional relevant coursework, thesis, or honors"
                className={inputClass}
              />
            </div>
          </div>
          <FormActions
            disabled={!draft.degree.trim() && !draft.institution.trim()}
            submitLabel={editingId === 'new' ? 'Add entry' : 'Save changes'}
            onCancel={() => setEditingId(null)}
            onSubmit={submitForm}
          />
        </div>
      )}

      {items.length === 0 && editingId === null ? (
        <EmptySectionState
          title="No education entries yet"
          description="Use Magic Import above or add your degree manually."
          buttonLabel="Add education"
          onAction={startAdd}
        />
      ) : (
        <ul className="divide-y divide-slate-200">
          {items.map((item) => (
            <li key={item.id} className="py-4 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {item.degree || item.institution}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {[item.institution, item.dates, item.score]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {item.details && (
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      {item.details}
                    </p>
                  )}
                </div>
                <ItemActions
                  onEdit={() => startEdit(item)}
                  onDelete={() =>
                    onSave(
                      items.filter((x) => x.id !== item.id),
                      'Removed education entry',
                    )
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Experience Section ---------------- */

function ExperienceSection({
  items,
  onSave,
}: {
  items: ExperienceItem[];
  onSave: (next: ExperienceItem[], message: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState<ExperienceItem>({
    id: '',
    title: '',
    organization: '',
    dates: '',
    technologies: [],
    bullets: [],
  });

  const startAdd = () => {
    setDraft({
      id: createId('exp'),
      title: '',
      organization: '',
      dates: '',
      technologies: [],
      bullets: [''],
    });
    setEditingId('new');
  };

  const startEdit = (item: ExperienceItem) => {
    setDraft({
      ...item,
      technologies: [...item.technologies],
      bullets: item.bullets.length ? [...item.bullets] : [''],
    });
    setEditingId(item.id);
  };

  const submitForm = () => {
    if (!draft.title.trim() && !draft.organization.trim()) return;
    const cleaned: ExperienceItem = {
      id: draft.id || createId('exp'),
      title: draft.title.trim(),
      organization: draft.organization.trim(),
      dates: draft.dates.trim(),
      technologies: draft.technologies,
      bullets: cleanBullets(draft.bullets),
    };
    if (editingId === 'new') {
      onSave([...items, cleaned], 'Added experience entry');
    } else {
      onSave(
        items.map((item) => (item.id === editingId ? cleaned : item)),
        'Updated experience entry',
      );
    }
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Experience"
        subtitle="Internships, full-time roles, research, and freelance work."
        addLabel="Add experience"
        onAdd={startAdd}
        showAdd={editingId === null}
      />

      {editingId !== null && (
        <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="exp-title" className={labelClass}>
                Title / Role
              </label>
              <input
                id="exp-title"
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="e.g., Product Analyst Intern"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="exp-org" className={labelClass}>
                Organization
              </label>
              <input
                id="exp-org"
                type="text"
                value={draft.organization}
                onChange={(e) =>
                  setDraft({ ...draft, organization: e.target.value })
                }
                placeholder="e.g., Stripe"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="exp-dates" className={labelClass}>
                Dates
              </label>
              <input
                id="exp-dates"
                type="text"
                value={draft.dates}
                onChange={(e) => setDraft({ ...draft, dates: e.target.value })}
                placeholder="e.g., May 2025 – Aug 2025"
                className={inputClass}
              />
            </div>
          </div>

          <TagListInput
            id="exp-tech"
            label="Technologies / Tools"
            values={draft.technologies}
            onChange={(technologies) => setDraft({ ...draft, technologies })}
            placeholder="e.g., SQL, Python, Looker (Enter to add)"
          />

          <BulletListInput
            label="Impact bullets"
            bullets={draft.bullets}
            onChange={(bullets) => setDraft({ ...draft, bullets })}
          />

          <FormActions
            disabled={!draft.title.trim() && !draft.organization.trim()}
            submitLabel={editingId === 'new' ? 'Add entry' : 'Save changes'}
            onCancel={() => setEditingId(null)}
            onSubmit={submitForm}
          />
        </div>
      )}

      {items.length === 0 && editingId === null ? (
        <EmptySectionState
          title="No experience entries yet"
          description="Drop your resume above or add your first internship or role."
          buttonLabel="Add experience"
          onAction={startAdd}
        />
      ) : (
        <ul className="divide-y divide-slate-200">
          {items.map((item) => (
            <li key={item.id} className="py-4 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {[item.organization, item.dates].filter(Boolean).join(' · ')}
                  </p>
                  {item.technologies.length > 0 && (
                    <p className="mt-1 text-xs font-mono text-slate-500">
                      {item.technologies.join(' · ')}
                    </p>
                  )}
                  {item.bullets.length > 0 && (
                    <ul className="mt-2.5 space-y-1.5 list-disc pl-4 text-xs text-slate-700 leading-relaxed">
                      {item.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <ItemActions
                  onEdit={() => startEdit(item)}
                  onDelete={() =>
                    onSave(
                      items.filter((x) => x.id !== item.id),
                      'Removed experience entry',
                    )
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Projects Section ---------------- */

function ProjectsSection({
  items,
  onSave,
}: {
  items: ProjectItem[];
  onSave: (next: ProjectItem[], message: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState<ProjectItem>({
    id: '',
    name: '',
    url: '',
    techStack: [],
    categoryTags: [],
    bullets: [],
  });

  const startAdd = () => {
    setDraft({
      id: createId('proj'),
      name: '',
      url: '',
      techStack: [],
      categoryTags: [],
      bullets: [''],
    });
    setEditingId('new');
  };

  const startEdit = (item: ProjectItem) => {
    setDraft({
      ...item,
      techStack: [...item.techStack],
      categoryTags: [...item.categoryTags],
      bullets: item.bullets.length ? [...item.bullets] : [''],
    });
    setEditingId(item.id);
  };

  const submitForm = () => {
    if (!draft.name.trim()) return;
    const cleaned: ProjectItem = {
      id: draft.id || createId('proj'),
      name: draft.name.trim(),
      url: draft.url.trim(),
      techStack: draft.techStack,
      categoryTags: draft.categoryTags,
      bullets: cleanBullets(draft.bullets),
    };
    if (editingId === 'new') {
      onSave([...items, cleaned], 'Added project');
    } else {
      onSave(
        items.map((item) => (item.id === editingId ? cleaned : item)),
        'Updated project',
      );
    }
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Projects"
        subtitle="Portfolio builds, case studies, hackathons, and technical prototypes."
        addLabel="Add project"
        onAdd={startAdd}
        showAdd={editingId === null}
      />

      {editingId !== null && (
        <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="proj-name" className={labelClass}>
                Project Name
              </label>
              <input
                id="proj-name"
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="e.g., Churn Forecast Pipeline"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="proj-url" className={labelClass}>
                URL / Repository
              </label>
              <input
                id="proj-url"
                type="text"
                value={draft.url}
                onChange={(e) => setDraft({ ...draft, url: e.target.value })}
                placeholder="https://github.com/..."
                className={inputClass}
              />
            </div>
          </div>

          <TagListInput
            id="proj-categories"
            label="Category Tags"
            values={draft.categoryTags}
            onChange={(categoryTags) => setDraft({ ...draft, categoryTags })}
            suggestions={PROJECT_CATEGORY_SUGGESTIONS}
            placeholder="Custom category (Enter to add)"
          />

          <TagListInput
            id="proj-stack"
            label="Tech Stack"
            values={draft.techStack}
            onChange={(techStack) => setDraft({ ...draft, techStack })}
            placeholder="e.g., React, FastAPI, PostgreSQL (Enter to add)"
          />

          <BulletListInput
            label="Bullets"
            bullets={draft.bullets}
            onChange={(bullets) => setDraft({ ...draft, bullets })}
          />

          <FormActions
            disabled={!draft.name.trim()}
            submitLabel={editingId === 'new' ? 'Add project' : 'Save changes'}
            onCancel={() => setEditingId(null)}
            onSubmit={submitForm}
          />
        </div>
      )}

      {items.length === 0 && editingId === null ? (
        <EmptySectionState
          title="No projects yet"
          description="Copy the Project Extractor prompt for your AI chats or add a build manually."
          buttonLabel="Add project"
          onAction={startAdd}
        />
      ) : (
        <ul className="divide-y divide-slate-200">
          {items.map((item) => {
            const safeUrl = sanitizeExternalUrl(item.url);
            return (
              <li key={item.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <p className="text-sm font-semibold text-slate-900">
                        {item.name}
                      </p>
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#71717A] hover:text-[#18181B] underline underline-offset-2"
                        >
                          Link
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    {(item.categoryTags.length > 0 ||
                      item.techStack.length > 0) && (
                      <p className="mt-1 text-xs text-slate-500">
                        {item.categoryTags.join(' · ')}
                        {item.categoryTags.length > 0 &&
                        item.techStack.length > 0
                          ? '  |  '
                          : ''}
                        <span className="font-mono">
                          {item.techStack.join(', ')}
                        </span>
                      </p>
                    )}
                    {item.bullets.length > 0 && (
                      <ul className="mt-2.5 space-y-1.5 list-disc pl-4 text-xs text-slate-700 leading-relaxed">
                        {item.bullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <ItemActions
                    onEdit={() => startEdit(item)}
                    onDelete={() =>
                      onSave(
                        items.filter((x) => x.id !== item.id),
                        'Removed project',
                      )
                    }
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Skills Section ---------------- */

function SkillsSection({
  skills,
  onSave,
}: {
  skills: Record<string, string[]>;
  onSave: (next: Record<string, string[]>, message: string) => void;
}) {
  const [newCategory, setNewCategory] = useState('');
  const [skillDrafts, setSkillDrafts] = useState<Record<string, string>>({});

  const categories = Object.keys(skills);

  const ensureCategory = (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    const exists = categories.some(
      (cat) => cat.toLowerCase() === clean.toLowerCase(),
    );
    if (exists) {
      setNewCategory('');
      return;
    }
    onSave({ ...skills, [clean]: [] }, `Added skill group "${clean}"`);
    setNewCategory('');
  };

  const addSkillsToCategory = (category: string) => {
    const raw = skillDrafts[category] ?? '';
    const tokens = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    const currentList = skills[category] ?? [];
    const seen = new Set(currentList.map((s) => s.toLowerCase()));
    const nextList = [...currentList];
    let added = 0;
    for (const token of tokens) {
      if (!seen.has(token.toLowerCase())) {
        seen.add(token.toLowerCase());
        nextList.push(token);
        added++;
      }
    }
    if (added > 0) {
      onSave(
        { ...skills, [category]: nextList },
        `Added ${added} skill${added === 1 ? '' : 's'} to ${category}`,
      );
    }
    setSkillDrafts((prev) => ({ ...prev, [category]: '' }));
  };

  const removeSkill = (category: string, index: number) => {
    const nextList = (skills[category] ?? []).filter((_, i) => i !== index);
    onSave({ ...skills, [category]: nextList }, `Removed skill from ${category}`);
  };

  const removeCategory = (category: string) => {
    const next = { ...skills };
    delete next[category];
    onSave(next, `Removed skill group "${category}"`);
  };

  const unusedSuggestions = SKILL_CATEGORY_SUGGESTIONS.filter(
    (s) => !categories.some((c) => c.toLowerCase() === s.toLowerCase()),
  );

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-slate-100">
        <h3 className="text-base font-semibold text-slate-900">Skills</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Organize tools, languages, and domain skills into ATS-friendly groups.
        </p>
      </div>

      {/* Add category control */}
      <div className="space-y-2.5">
        <div className="flex gap-2">
          <input
            type="text"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                ensureCategory(newCategory);
              }
            }}
            placeholder="New category name (e.g., Cloud & DevOps)"
            className={inputClass}
          />
          <button
            type="button"
            disabled={!newCategory.trim()}
            onClick={() => ensureCategory(newCategory)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#27272A] disabled:bg-[#E4E4E7] disabled:text-[#A1A1AA] disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Add group
          </button>
        </div>

        {unusedSuggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 mr-1">Quick add:</span>
            {unusedSuggestions.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => ensureCategory(cat)}
                className="rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-xs font-medium text-[#71717A] hover:border-[#18181B] hover:text-[#18181B] transition-colors whitespace-nowrap"
              >
                + {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {categories.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-6 py-8 text-center">
          <p className="text-sm font-medium text-slate-800">
            No skill groups yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Click a quick-add group above or import a resume to populate skills automatically.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {categories.map((category) => {
            const list = skills[category] ?? [];
            return (
              <div key={category} className="py-4 first:pt-2 last:pb-0 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <h4 className="text-sm font-semibold text-slate-900">
                      {category}
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      {list.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCategory(category)}
                    className="text-xs text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    Remove group
                  </button>
                </div>

                {list.length > 0 && (
                  <ul className="flex flex-wrap gap-x-2 gap-y-2">
                    {list.map((skill, idx) => (
                      <li
                        key={`${skill}-${idx}`}
                        className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-xs text-slate-800"
                      >
                        <span>{skill}</span>
                        <button
                          type="button"
                          onClick={() => removeSkill(category, idx)}
                          aria-label={`Remove ${skill}`}
                          className="text-slate-400 hover:text-slate-700"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={skillDrafts[category] ?? ''}
                    onChange={(e) =>
                      setSkillDrafts((prev) => ({
                        ...prev,
                        [category]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addSkillsToCategory(category);
                      }
                    }}
                    placeholder={`Add to ${category} (comma-separated allowed)`}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={() => addSkillsToCategory(category)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------------- Leadership Section ---------------- */

function LeadershipSection({
  items,
  onSave,
}: {
  items: LeadershipItem[];
  onSave: (next: LeadershipItem[], message: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState<LeadershipItem>({
    id: '',
    role: '',
    organization: '',
    dates: '',
    impact: '',
  });

  const startAdd = () => {
    setDraft({
      id: createId('lead'),
      role: '',
      organization: '',
      dates: '',
      impact: '',
    });
    setEditingId('new');
  };

  const startEdit = (item: LeadershipItem) => {
    setDraft({ ...item });
    setEditingId(item.id);
  };

  const submitForm = () => {
    if (!draft.role.trim() && !draft.organization.trim()) return;
    const cleaned: LeadershipItem = {
      id: draft.id || createId('lead'),
      role: draft.role.trim(),
      organization: draft.organization.trim(),
      dates: draft.dates.trim(),
      impact: draft.impact.trim(),
    };
    if (editingId === 'new') {
      onSave([...items, cleaned], 'Added leadership entry');
    } else {
      onSave(
        items.map((item) => (item.id === editingId ? cleaned : item)),
        'Updated leadership entry',
      );
    }
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Leadership"
        subtitle="Clubs, volunteering, mentoring, and organizing roles."
        addLabel="Add leadership"
        onAdd={startAdd}
        showAdd={editingId === null}
      />

      {editingId !== null && (
        <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="lead-role" className={labelClass}>
                Role
              </label>
              <input
                id="lead-role"
                type="text"
                value={draft.role}
                onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                placeholder="e.g., President"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="lead-org" className={labelClass}>
                Organization
              </label>
              <input
                id="lead-org"
                type="text"
                value={draft.organization}
                onChange={(e) =>
                  setDraft({ ...draft, organization: e.target.value })
                }
                placeholder="e.g., Data Science Society"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="lead-dates" className={labelClass}>
                Dates
              </label>
              <input
                id="lead-dates"
                type="text"
                value={draft.dates}
                onChange={(e) => setDraft({ ...draft, dates: e.target.value })}
                placeholder="e.g., Sep 2023 – May 2024"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="lead-impact" className={labelClass}>
                Impact Summary
              </label>
              <textarea
                id="lead-impact"
                rows={2}
                value={draft.impact}
                onChange={(e) => setDraft({ ...draft, impact: e.target.value })}
                placeholder="Concrete team size, workshops run, or measurable outcome"
                className={inputClass}
              />
            </div>
          </div>
          <FormActions
            disabled={!draft.role.trim() && !draft.organization.trim()}
            submitLabel={editingId === 'new' ? 'Add entry' : 'Save changes'}
            onCancel={() => setEditingId(null)}
            onSubmit={submitForm}
          />
        </div>
      )}

      {items.length === 0 && editingId === null ? (
        <EmptySectionState
          title="No leadership entries yet"
          description="Highlight clubs, teams led, or community work."
          buttonLabel="Add leadership"
          onAction={startAdd}
        />
      ) : (
        <ul className="divide-y divide-slate-200">
          {items.map((item) => (
            <li key={item.id} className="py-4 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {item.role}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {[item.organization, item.dates].filter(Boolean).join(' · ')}
                  </p>
                  {item.impact && (
                    <p className="mt-2 text-xs text-slate-700 leading-relaxed">
                      {item.impact}
                    </p>
                  )}
                </div>
                <ItemActions
                  onEdit={() => startEdit(item)}
                  onDelete={() =>
                    onSave(
                      items.filter((x) => x.id !== item.id),
                      'Removed leadership entry',
                    )
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Achievements Section ---------------- */

function AchievementsSection({
  items,
  onSave,
}: {
  items: AchievementItem[];
  onSave: (next: AchievementItem[], message: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState<AchievementItem>({
    id: '',
    title: '',
    context: '',
    metric: '',
  });

  const startAdd = () => {
    setDraft({
      id: createId('ach'),
      title: '',
      context: '',
      metric: '',
    });
    setEditingId('new');
  };

  const startEdit = (item: AchievementItem) => {
    setDraft({ ...item });
    setEditingId(item.id);
  };

  const submitForm = () => {
    if (!draft.title.trim()) return;
    const cleaned: AchievementItem = {
      id: draft.id || createId('ach'),
      title: draft.title.trim(),
      context: draft.context.trim(),
      metric: draft.metric.trim(),
    };
    if (editingId === 'new') {
      onSave([...items, cleaned], 'Added achievement');
    } else {
      onSave(
        items.map((item) => (item.id === editingId ? cleaned : item)),
        'Updated achievement',
      );
    }
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Achievements"
        subtitle="Awards, hackathon placements, publications, and standout results."
        addLabel="Add achievement"
        onAdd={startAdd}
        showAdd={editingId === null}
      />

      {editingId !== null && (
        <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="ach-title" className={labelClass}>
                Title
              </label>
              <input
                id="ach-title"
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="e.g., 1st Place — National Analytics Case Challenge"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="ach-context" className={labelClass}>
                Context
              </label>
              <input
                id="ach-context"
                type="text"
                value={draft.context}
                onChange={(e) => setDraft({ ...draft, context: e.target.value })}
                placeholder="e.g., 180 competing university teams"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="ach-metric" className={labelClass}>
                Metric / Recognition
              </label>
              <input
                id="ach-metric"
                type="text"
                value={draft.metric}
                onChange={(e) => setDraft({ ...draft, metric: e.target.value })}
                placeholder="e.g., Top 1% · $5,000 prize"
                className={inputClass}
              />
            </div>
          </div>
          <FormActions
            disabled={!draft.title.trim()}
            submitLabel={editingId === 'new' ? 'Add achievement' : 'Save changes'}
            onCancel={() => setEditingId(null)}
            onSubmit={submitForm}
          />
        </div>
      )}

      {items.length === 0 && editingId === null ? (
        <EmptySectionState
          title="No achievements yet"
          description="Record competition wins, honors, scholarships, or standout metrics."
          buttonLabel="Add achievement"
          onAction={startAdd}
        />
      ) : (
        <ul className="divide-y divide-slate-200">
          {items.map((item) => (
            <li key={item.id} className="py-4 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {item.title}
                  </p>
                  {(item.context || item.metric) && (
                    <p className="mt-0.5 text-xs text-slate-600">
                      {[item.context, item.metric].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
                <ItemActions
                  onEdit={() => startEdit(item)}
                  onDelete={() =>
                    onSave(
                      items.filter((x) => x.id !== item.id),
                      'Removed achievement',
                    )
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Shared Helpers ---------------- */

function SectionHeader({
  title,
  subtitle,
  addLabel,
  onAdd,
  showAdd,
}: {
  title: string;
  subtitle: string;
  addLabel: string;
  onAdd: () => void;
  showAdd: boolean;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-[#E4E4E7]">
      <div>
        <h3 className="text-[14px] font-semibold text-[#18181B]">{title}</h3>
        <p className="text-[12px] text-[#71717A] mt-0.5">{subtitle}</p>
      </div>
      {showAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#18181B] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#27272A] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          {addLabel}
        </button>
      )}
    </div>
  );
}

function EmptySectionState({
  title,
  description,
  buttonLabel,
  onAction,
}: {
  title: string;
  description: string;
  buttonLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[#E4E4E7] bg-[#FAFAFA] px-6 py-9 text-center">
      <p className="text-[13px] font-medium text-[#18181B]">{title}</p>
      <p className="mt-1 text-[12px] text-[#71717A]">{description}</p>
      <button
        type="button"
        onClick={onAction}
        className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
      >
        <Plus className="h-3.5 w-3.5" />
        {buttonLabel}
      </button>
    </div>
  );
}

function ItemActions({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={onEdit}
        aria-label="Edit entry"
        className="rounded-full p-1.5 text-[#A1A1AA] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
      >
        <Pencil className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label="Delete entry"
        className="rounded-full p-1.5 text-[#A1A1AA] hover:bg-[#F4F4F5] hover:text-red-600 transition-colors"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function FormActions({
  disabled,
  submitLabel,
  onCancel,
  onSubmit,
}: {
  disabled: boolean;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  return (
    <div className="flex items-center justify-end gap-2 pt-2">
      <button
        type="button"
        onClick={onCancel}
        className="rounded-full border border-[#E4E4E7] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
      >
        Cancel
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onSubmit}
        className="rounded-full bg-[#18181B] px-4 py-1.5 text-[12px] font-medium text-white hover:bg-[#27272A] disabled:bg-[#E4E4E7] disabled:text-[#A1A1AA] disabled:cursor-not-allowed transition-colors"
      >
        {submitLabel}
      </button>
    </div>
  );
}

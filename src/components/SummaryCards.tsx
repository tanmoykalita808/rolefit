import {
  type MasterProfile,
  type ProfileSectionKey,
  countTotalSkills,
} from '../types/profile';

interface SummaryCardsProps {
  profile: MasterProfile;
  activeSection: ProfileSectionKey;
  onSelectSection: (section: ProfileSectionKey) => void;
}

export function SummaryCards({
  profile,
  activeSection,
  onSelectSection,
}: SummaryCardsProps) {
  const cards: Array<{
    key: ProfileSectionKey;
    label: string;
    count: number;
  }> = [
    { key: 'projects', label: 'Projects', count: profile.projects.length },
    { key: 'experience', label: 'Experience', count: profile.experience.length },
    { key: 'skills', label: 'Skills', count: countTotalSkills(profile.skills) },
    { key: 'leadership', label: 'Leadership', count: profile.leadership.length },
    {
      key: 'achievements',
      label: 'Awards',
      count: profile.achievements.length,
    },
  ];

  return (
    <section
      aria-label="Profile summary"
      className="grid grid-cols-5 divide-x divide-[#E4E4E7] rounded-2xl border border-[#E4E4E7] bg-white overflow-hidden"
    >
      {cards.map((card) => {
        const isActive = activeSection === card.key;
        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onSelectSection(card.key)}
            className={`flex flex-col items-start px-3.5 sm:px-4 py-3.5 text-left transition-colors ${
              isActive ? 'bg-[#FAFAFA]' : 'bg-white hover:bg-[#FAFAFA]/60'
            }`}
          >
            <span className="text-[18px] font-mono font-semibold tabular-nums tracking-tight text-[#18181B]">
              {card.count}
            </span>
            <span
              className={`mt-0.5 text-[11px] whitespace-nowrap ${
                isActive ? 'font-medium text-[#18181B]' : 'text-[#71717A]'
              }`}
            >
              {card.label}
            </span>
          </button>
        );
      })}
    </section>
  );
}

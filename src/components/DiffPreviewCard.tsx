import { Check, CheckSquare, Square, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { DiffItem } from '../lib/diffEngine';
import type { ProfileSectionKey } from '../types/profile';

interface DiffPreviewCardProps {
  title?: string;
  sources: string[];
  diffs: DiffItem[];
  onConfirm: (selectedIds: Set<string>) => void;
  onDiscard: () => void;
}

const SECTION_ORDER: ProfileSectionKey[] = [
  'personal',
  'education',
  'experience',
  'projects',
  'skills',
  'leadership',
  'achievements',
];

const SECTION_LABELS: Record<ProfileSectionKey, string> = {
  personal: 'Personal & Contact',
  education: 'Education',
  experience: 'Experience',
  projects: 'Projects',
  skills: 'Skills',
  leadership: 'Leadership',
  achievements: 'Achievements',
};

export function DiffPreviewCard({
  title = 'Preview Diff — New & Missing Items',
  sources,
  diffs,
  onConfirm,
  onDiscard,
}: DiffPreviewCardProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(diffs.map((d) => d.id)),
  );

  const grouped = useMemo(() => {
    const map = new Map<ProfileSectionKey, DiffItem[]>();
    for (const section of SECTION_ORDER) {
      map.set(section, []);
    }
    for (const item of diffs) {
      map.get(item.section)?.push(item);
    }
    return SECTION_ORDER.map((section) => ({
      section,
      label: SECTION_LABELS[section],
      items: map.get(section) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [diffs]);

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(diffs.map((d) => d.id)));
  const deselectAll = () => setSelectedIds(new Set());

  const allSelected = diffs.length > 0 && selectedIds.size === diffs.length;

  return (
    <section
      aria-label="Preview Diff"
      className="rounded-2xl border border-[#18181B] bg-white overflow-hidden"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-[#FAFAFA] border-b border-[#E4E4E7] px-5 py-4">
        <div>
          <h2 className="text-[14px] font-semibold text-[#18181B]">{title}</h2>
          <p className="text-[12px] text-[#71717A] mt-0.5">
            {sources.length > 0 ? (
              <>
                Extracted from {sources.join(' · ')}. Only genuinely new or missing details are listed below.
              </>
            ) : (
              'Only genuinely new or missing details compared with your current profile are listed below.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {diffs.length > 0 && (
            <button
              type="button"
              onClick={allSelected ? deselectAll : selectAll}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#18181B] hover:opacity-75 whitespace-nowrap"
            >
              {allSelected ? (
                <>
                  <Square className="h-3.5 w-3.5" />
                  Deselect all
                </>
              ) : (
                <>
                  <CheckSquare className="h-3.5 w-3.5" />
                  Select all
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onDiscard}
            aria-label="Discard preview"
            className="rounded-md p-1.5 text-slate-500 hover:bg-white hover:text-slate-800 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {diffs.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            Everything in this import already exists in your profile.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            No duplicate entries or bullets were added.
          </p>
          <button
            type="button"
            onClick={onDiscard}
            className="mt-4 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Close preview
          </button>
        </div>
      ) : (
        <>
          <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-200">
            {grouped.map((group) => (
              <div key={group.section} className="px-6 py-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold text-slate-800">
                    {group.label}
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {group.items.filter((i) => selectedIds.has(i.id)).length}/{group.items.length} selected
                  </span>
                </div>
                <ul className="divide-y divide-slate-100">
                  {group.items.map((item) => {
                    const checked = selectedIds.has(item.id);
                    return (
                      <li key={item.id}>
                        <label className="flex items-start gap-3 py-2.5 cursor-pointer group">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleItem(item.id)}
                            className="mt-0.5 h-4 w-4 rounded border-[#D4D4D8] accent-[#18181B] cursor-pointer shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span
                                className={`text-sm font-medium ${
                                  checked ? 'text-slate-900' : 'text-slate-400 line-through'
                                }`}
                              >
                                {item.label}
                              </span>
                              {item.meta && (
                                <span className="text-xs text-slate-500">
                                  · {item.meta}
                                </span>
                              )}
                            </div>
                            {item.detail && (
                              <p
                                className={`mt-0.5 text-xs leading-relaxed ${
                                  checked ? 'text-slate-600' : 'text-slate-400'
                                }`}
                              >
                                {item.detail}
                              </p>
                            )}
                          </div>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#E4E4E7] bg-[#FAFAFA] px-5 py-3.5">
            <span className="text-[12px] font-mono tabular-nums text-[#71717A]">
              {selectedIds.size} of {diffs.length} selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onDiscard}
                className="rounded-full border border-[#E4E4E7] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors whitespace-nowrap"
              >
                Discard
              </button>
              <button
                type="button"
                disabled={selectedIds.size === 0}
                onClick={() => onConfirm(selectedIds)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#18181B] px-4 py-1.5 text-[12px] font-medium text-white hover:bg-[#27272A] disabled:bg-[#E4E4E7] disabled:text-[#A1A1AA] disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5" />
                Merge selected
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

import { GitMerge, RefreshCw, X } from 'lucide-react';
import { type BackupPayload, countTotalSkills } from '../types/profile';

interface ImportBackupModalProps {
  filename: string;
  payload: BackupPayload;
  diffCount: number;
  onMerge: () => void;
  onReplace: () => void;
  onCancel: () => void;
}

export function ImportBackupModal({
  filename,
  payload,
  diffCount,
  onMerge,
  onReplace,
  onCancel,
}: ImportBackupModalProps) {
  const { profile, applications } = payload;
  const skillCount = countTotalSkills(profile.skills);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-backup-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/25 backdrop-blur-[2px] p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_16px_48px_rgba(0,0,0,0.12)] overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#E4E4E7]">
          <div className="min-w-0">
            <h2
              id="import-backup-title"
              className="text-[14px] font-semibold text-[#18181B]"
            >
              Import backup
            </h2>
            <p className="text-[12px] text-[#71717A] mt-0.5 truncate">
              {filename}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="rounded-lg p-1 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-[12px] text-[#71717A] font-mono tabular-nums">
            {profile.projects.length} projects · {profile.experience.length} exp ·{' '}
            {skillCount} skills
            {applications.length > 0 ? ` · ${applications.length} history` : ''}
          </p>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onMerge}
              className="flex w-full items-start gap-3 rounded-xl border border-[#18181B] bg-[#FAFAFA] p-3.5 text-left hover:bg-[#F4F4F5] transition-colors"
            >
              <GitMerge className="h-4 w-4 text-[#18181B] shrink-0 mt-0.5" />
              <div>
                <p className="text-[13px] font-medium text-[#18181B]">
                  Merge new items
                </p>
                <p className="mt-0.5 text-[12px] text-[#71717A]">
                  Review {diffCount} new or missing item{diffCount === 1 ? '' : 's'} without overwriting existing data.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onReplace}
              className="flex w-full items-start gap-3 rounded-xl border border-[#E4E4E7] bg-white p-3.5 text-left hover:bg-[#FAFAFA] transition-colors"
            >
              <RefreshCw className="h-4 w-4 text-[#71717A] shrink-0 mt-0.5" />
              <div>
                <p className="text-[13px] font-medium text-[#18181B]">
                  Replace entire profile
                </p>
                <p className="mt-0.5 text-[12px] text-[#71717A]">
                  Overwrite current browser data with this backup file.
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ClearDataModalProps {
  onConfirm: () => void;
  onCancel: () => void;
}

export function ClearDataModal({ onConfirm, onCancel }: ClearDataModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-data-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/25 backdrop-blur-[2px] p-4"
    >
      <div className="w-full max-w-sm rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_16px_48px_rgba(0,0,0,0.12)] overflow-hidden">
        <div className="p-5 space-y-2">
          <h2
            id="clear-data-title"
            className="text-[15px] font-semibold text-[#18181B]"
          >
            Clear all data?
          </h2>
          <p className="text-[13px] text-[#71717A] leading-relaxed">
            This removes your saved profile and application history from this browser. Export a JSON backup first if you need a copy.
          </p>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-[#E4E4E7] bg-[#FAFAFA] px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-[#E4E4E7] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-full bg-[#18181B] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-red-600 transition-colors"
          >
            Clear everything
          </button>
        </div>
      </div>
    </div>
  );
}

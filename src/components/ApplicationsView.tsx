import { ArrowRight, ExternalLink, Trash2 } from 'lucide-react';
import {
  APPLICATION_STATUSES,
  type ApplicationRecord,
  type ApplicationStatus,
  sanitizeExternalUrl,
} from '../types/profile';

interface ApplicationsViewProps {
  applications: ApplicationRecord[];
  onUpdateApplication: (id: string, patch: Partial<ApplicationRecord>) => void;
  onDeleteApplication: (id: string) => void;
  onGoToWorkspace: () => void;
}

function formatDateShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso || '—';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function ApplicationsView({
  applications,
  onUpdateApplication,
  onDeleteApplication,
  onGoToWorkspace,
}: ApplicationsViewProps) {
  const total = applications.length;
  const sentCount = applications.filter((a) => a.status !== 'Drafted').length;
  const repliesReceived = applications.filter(
    (a) => a.status === 'Replied' || a.status === 'Interview',
  ).length;
  const replyRatePct =
    sentCount > 0 ? Math.round((repliesReceived / sentCount) * 100) : 0;
  const avgAtsPct =
    total > 0
      ? Math.round(
          applications.reduce((sum, a) => sum + (a.atsScorePct || 0), 0) / total,
        )
      : 0;

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-10 space-y-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#18181B]">
            History
          </h1>
          <p className="mt-1 text-[13px] text-[#71717A]">
            Tailored resumes and outreach drafts saved from your browser.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToWorkspace}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#27272A] transition-colors whitespace-nowrap shrink-0"
        >
          New draft
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>

      {/* Quiet hairline summary strip */}
      <div className="grid grid-cols-4 divide-x divide-[#E4E4E7] rounded-2xl border border-[#E4E4E7] bg-white py-4">
        <div className="px-4">
          <p className="text-[11px] text-[#71717A]">Saved</p>
          <p className="mt-0.5 text-[18px] font-semibold font-mono tabular-nums text-[#18181B]">
            {total}
          </p>
        </div>
        <div className="px-4">
          <p className="text-[11px] text-[#71717A]">Sent</p>
          <p className="mt-0.5 text-[18px] font-semibold font-mono tabular-nums text-[#18181B]">
            {sentCount}
          </p>
        </div>
        <div className="px-4">
          <p className="text-[11px] text-[#71717A]">Reply rate</p>
          <p className="mt-0.5 text-[18px] font-semibold font-mono tabular-nums text-[#18181B]">
            {sentCount > 0 ? `${replyRatePct}%` : '—'}
          </p>
        </div>
        <div className="px-4">
          <p className="text-[11px] text-[#71717A]">Avg match</p>
          <p className="mt-0.5 text-[18px] font-semibold font-mono tabular-nums text-[#18181B]">
            {total > 0 ? `${avgAtsPct}%` : '—'}
          </p>
        </div>
      </div>

      {applications.length === 0 ? (
        <div className="rounded-2xl border border-[#E4E4E7] bg-white px-6 py-14 text-center">
          <p className="text-[14px] font-medium text-[#18181B]">
            Nothing saved yet
          </p>
          <p className="mt-1.5 text-[13px] text-[#71717A]">
            Tailor a resume and click the bookmark icon in the bottom dock.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E4E4E7] bg-white divide-y divide-[#E4E4E7] overflow-hidden">
          {applications.map((app) => {
            const safeUrl = sanitizeExternalUrl(app.companyUrl);
            const isPositive =
              app.status === 'Replied' || app.status === 'Interview';
            return (
              <div
                key={app.id}
                className="p-4 sm:px-5 space-y-2.5 hover:bg-[#FAFAFA]/70 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[14px] font-medium text-[#18181B] truncate">
                        {app.companyName}
                      </span>
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${app.companyName}`}
                          className="text-[#A1A1AA] hover:text-[#18181B]"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <p className="mt-0.5 text-[12px] text-[#71717A] tabular-nums">
                      <span>{app.roleTitle || '—'}</span>
                      <span aria-hidden="true" className="mx-1.5 text-[#D4D4D8]">
                        ·
                      </span>
                      <span className="font-mono">{app.atsScorePct}%</span>
                      <span aria-hidden="true" className="mx-1.5 text-[#D4D4D8]">
                        ·
                      </span>
                      <span>{formatDateShort(app.createdAt)}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="relative inline-flex items-center">
                      {isPositive && (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-[#10B981] mr-1.5 shrink-0"
                        />
                      )}
                      <select
                        aria-label={`Status for ${app.companyName}`}
                        value={app.status}
                        onChange={(e) =>
                          onUpdateApplication(app.id, {
                            status: e.target.value as ApplicationStatus,
                          })
                        }
                        className="rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[12px] text-[#18181B] focus:border-[#18181B] focus:outline-none cursor-pointer"
                      >
                        {APPLICATION_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteApplication(app.id)}
                      aria-label={`Delete ${app.companyName}`}
                      className="rounded-full p-1.5 text-[#A1A1AA] hover:bg-[#F4F4F5] hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  aria-label={`Notes for ${app.companyName}`}
                  value={app.notes}
                  onChange={(e) =>
                    onUpdateApplication(app.id, { notes: e.target.value })
                  }
                  placeholder="Add note or follow-up…"
                  className="w-full bg-transparent text-[12px] text-[#71717A] placeholder:text-[#A1A1AA] focus:text-[#18181B] focus:outline-none border-b border-transparent focus:border-[#E4E4E7] pb-0.5 transition-colors"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

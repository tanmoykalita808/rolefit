import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  type DraftApplicationResult,
  MAX_RECIPIENTS_PER_SEND,
  type RecipientEntry,
  type StoredResume,
  formatFileSize,
} from '../types/v3';
import { GoogleSignInButton } from './GmailConnectButton';

interface V3ReviewViewProps {
  draft: DraftApplicationResult;
  resumes: StoredResume[];
  selectedResumeId: string;
  recipients: RecipientEntry[];
  subject: string;
  body: string;
  sendingGmail: boolean;
  sendProgress: string | null;
  regenerating: boolean;
  gmailConnected: boolean;
  connectingGmail: boolean;
  sampleMode?: boolean;
  onFinishSample?: () => void;
  onBack: () => void;
  onSelectedResumeChange: (id: string) => void;
  onRecipientsChange: (next: RecipientEntry[]) => void;
  onSubjectChange: (value: string) => void;
  onBodyChange: (value: string) => void;
  onReplaceResumeFile: (file: File, replaceId?: string) => void;
  onOpenProModal: () => void;
  onSendViaGmail: () => Promise<void>;
  onOpenInGmail: () => void;
  onCopyDm: () => void;
  onRegenerate: (tweakInstruction: string) => Promise<void>;
  onConnectGmail: () => Promise<boolean>;
}

const QUICK_TWEAKS = ['Shorter', 'More casual', 'More technical'];

function makeRecipientId(): string {
  return `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function V3ReviewView({
  draft,
  resumes,
  selectedResumeId,
  recipients,
  subject,
  body,
  sendingGmail,
  sendProgress,
  regenerating,
  gmailConnected,
  connectingGmail,
  sampleMode = false,
  onFinishSample,
  onBack,
  onSelectedResumeChange,
  onRecipientsChange,
  onSubjectChange,
  onBodyChange,
  onReplaceResumeFile,
  onOpenProModal,
  onSendViaGmail,
  onOpenInGmail,
  onCopyDm,
  onRegenerate,
  onConnectGmail,
}: V3ReviewViewProps) {
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [regenOpen, setRegenOpen] = useState(false);
  const [customTweak, setCustomTweak] = useState('');
  const [dmCopied, setDmCopied] = useState(false);
  const [insightsDmCopied, setInsightsDmCopied] = useState(false);
  const [confirmUnverified, setConfirmUnverified] = useState(false);
  const [showConnectPrompt, setShowConnectPrompt] = useState(false);

  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const insightsRef = useRef<HTMLDivElement | null>(null);
  const regenRef = useRef<HTMLDivElement | null>(null);

  const activeResume =
    resumes.find((r) => r.id === selectedResumeId) ?? resumes[0] ?? null;

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(200, el.scrollHeight)}px`;
  }, [body]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (
        insightsRef.current &&
        !insightsRef.current.contains(event.target as Node)
      ) {
        setInsightsOpen(false);
      }
      if (
        regenRef.current &&
        !regenRef.current.contains(event.target as Node)
      ) {
        setRegenOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const validRecipients = recipients.filter((r) => r.email.trim());
  const unverifiedEmails = validRecipients
    .filter((r) => {
      const candidate = draft.recipientEmails.find(
        (c) => c.email.toLowerCase() === r.email.trim().toLowerCase(),
      );
      return (
        candidate?.sourceTag === 'Unverified guess — check before sending' ||
        r.sourceTag === 'Unverified guess — check before sending'
      );
    })
    .map((r) => r.email.trim());

  const handleUpdateRecipient = (
    id: string,
    patch: Partial<RecipientEntry>,
  ) => {
    setConfirmUnverified(false);
    onRecipientsChange(
      recipients.map((item) => {
        if (item.id !== id) return item;
        const nextEmail = patch.email !== undefined ? patch.email : item.email;
        const matched = draft.recipientEmails.find(
          (c) => c.email.toLowerCase() === nextEmail.trim().toLowerCase(),
        );
        return {
          ...item,
          ...patch,
          sourceTag: matched?.sourceTag,
        };
      }),
    );
  };

  const handleAddRecipient = () => {
    if (recipients.length >= MAX_RECIPIENTS_PER_SEND) return;
    onRecipientsChange([
      ...recipients,
      { id: makeRecipientId(), email: '', firstName: '' },
    ]);
  };

  const handleRemoveRecipient = (id: string) => {
    if (recipients.length <= 1) return;
    setConfirmUnverified(false);
    onRecipientsChange(recipients.filter((item) => item.id !== id));
  };

  const handlePrimarySendClick = async () => {
    if (validRecipients.length === 0) return;
    if (!gmailConnected) {
      setShowConnectPrompt(true);
      return;
    }
    if (unverifiedEmails.length > 0 && !confirmUnverified) {
      setConfirmUnverified(true);
      return;
    }
    setConfirmUnverified(false);
    await onSendViaGmail();
  };

  const handleConnectAndClose = async () => {
    const ok = await onConnectGmail();
    if (ok) {
      setShowConnectPrompt(false);
    }
  };

  const handleCopyDmClick = () => {
    onCopyDm();
    setDmCopied(true);
    setTimeout(() => setDmCopied(false), 1800);
  };

  const handleInsightsDmCopy = () => {
    onCopyDm();
    setInsightsDmCopied(true);
    setTimeout(() => setInsightsDmCopied(false), 1800);
  };

  const handleApplyTweak = async (instruction: string) => {
    setRegenOpen(false);
    setCustomTweak('');
    await onRegenerate(instruction);
  };

  const isRecommendedPick =
    Boolean(draft.recommendedResumeId) &&
    activeResume?.id === draft.recommendedResumeId;

  return (
    <div className="mx-auto w-full max-w-2xl flex-1 px-4 pb-28 pt-4">
      <input
        ref={replaceInputRef}
        type="file"
        accept=".pdf,.docx,.txt,.md,application/pdf"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onReplaceResumeFile(file, activeResume?.id);
          event.target.value = '';
        }}
      />

      {/* Compact Top Row */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-medium text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>New</span>
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="hidden sm:inline truncate text-[12.5px] text-[#71717A]">
            {draft.companyName} · {draft.targetRole}
          </span>

          <div ref={insightsRef} className="relative">
            <button
              type="button"
              onClick={() => setInsightsOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3 py-1 text-[12.5px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
            >
              <Sparkles className="h-3 w-3 text-[#71717A]" />
              <span>Fit Insights</span>
            </button>

            {insightsOpen && (
              <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E4E4E7] bg-white p-4 shadow-[0_14px_40px_rgba(0,0,0,0.09)] z-30 space-y-3.5">
                <div className="space-y-1">
                  <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                    Company context
                  </p>
                  <p className="text-[12.5px] text-[#18181B] leading-relaxed">
                    {draft.companySummary || `${draft.companyName} — ${draft.targetRole}`}
                  </p>
                </div>

                {draft.topMatches.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                      Top matches
                    </p>
                    <ul className="space-y-1.5">
                      {draft.topMatches.map((match, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 text-[12px] text-[#52525B] leading-snug"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#10B981] shrink-0"
                          />
                          <span>{match}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {draft.linkedinDm && (
                  <div className="space-y-1.5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-medium text-[#71717A]">
                        LinkedIn DM
                      </p>
                      <button
                        type="button"
                        onClick={handleInsightsDmCopy}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#18181B] hover:text-[#52525B]"
                      >
                        {insightsDmCopied ? (
                          <>
                            <Check className="h-3 w-3 text-[#10B981]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-[12px] text-[#3F3F46] leading-relaxed">
                      {draft.linkedinDm}
                    </p>
                  </div>
                )}

                <a
                  href={draft.linkedinSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#18181B] underline decoration-[#D4D4D8] underline-offset-2 hover:decoration-[#18181B]"
                >
                  <span>Find recruiters at {draft.companyName}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {draft.urlWarning && (
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[12.5px] text-amber-800">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
          <span>{draft.urlWarning}</span>
        </div>
      )}

      {sampleMode && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#27272A] bg-[#18181B] px-4 py-2.5 text-white">
          <div className="flex items-center gap-2 text-[12.5px]">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[#10B981] shrink-0"
            />
            <span className="font-medium">Sample Mode — won&apos;t send</span>
            <span className="hidden sm:inline text-[#A1A1AA]">
              · Not saved to History
            </span>
          </div>
          {onFinishSample && (
            <button
              type="button"
              onClick={onFinishSample}
              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-[#18181B] hover:bg-[#E4E4E7] transition-colors shrink-0"
            >
              <span>Finish trial &amp; use my resume →</span>
            </button>
          )}
        </div>
      )}

      {/* Editable Email Card */}
      <div className="rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_6px_26px_rgba(0,0,0,0.035)] overflow-hidden">
        {/* To Rows (1 default, max 5 individual sends) */}
        <div
          data-tour="review-tip-target"
          className="border-b border-[#F4F4F5] px-5 py-3 space-y-2"
        >
          {recipients.map((entry, idx) => {
            const matchedCandidate = draft.recipientEmails.find(
              (c) => c.email.toLowerCase() === entry.email.trim().toLowerCase(),
            );
            const tag = matchedCandidate?.sourceTag ?? entry.sourceTag;
            const isFoundInPost = tag === 'Found in post';
            const isUnverified =
              tag === 'Unverified guess — check before sending';

            return (
              <div key={entry.id} className="flex flex-wrap items-center gap-2">
                <span className="w-14 shrink-0 text-[12.5px] text-[#71717A]">
                  {idx === 0 ? 'To' : ''}
                </span>
                <input
                  type="email"
                  value={entry.email}
                  onChange={(event) =>
                    handleUpdateRecipient(entry.id, { email: event.target.value })
                  }
                  placeholder="recruiter@company.com"
                  aria-label={`Recipient email ${idx + 1}`}
                  className="min-w-[170px] flex-1 border-0 bg-transparent text-[13.5px] font-medium text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none"
                />
                {recipients.length > 1 && (
                  <input
                    type="text"
                    value={entry.firstName}
                    onChange={(event) =>
                      handleUpdateRecipient(entry.id, {
                        firstName: event.target.value,
                      })
                    }
                    placeholder="First name"
                    aria-label={`First name for recipient ${idx + 1}`}
                    className="w-24 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 text-[12px] text-[#18181B] placeholder:text-[#A1A1AA] focus:bg-white focus:border-[#18181B] focus:outline-none"
                  />
                )}

                {isFoundInPost && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/10 px-2 py-0.5 text-[11px] font-medium text-[#047857]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                    Found in post
                  </span>
                )}
                {isUnverified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                    Unverified guess
                  </span>
                )}

                {recipients.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveRecipient(entry.id)}
                    aria-label={`Remove recipient ${idx + 1}`}
                    className="rounded-full p-0.5 text-[#A1A1AA] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-2 pl-16">
            <div className="flex flex-wrap items-center gap-1.5">
              {draft.recipientEmails.length > 1 &&
                draft.recipientEmails.map((candidate) => {
                  const firstId = recipients[0]?.id;
                  const active =
                    recipients[0]?.email.toLowerCase() ===
                    candidate.email.toLowerCase();
                  return (
                    <button
                      key={candidate.email}
                      type="button"
                      onClick={() => {
                        if (firstId) {
                          handleUpdateRecipient(firstId, {
                            email: candidate.email,
                          });
                        }
                      }}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-colors ${
                        active
                          ? 'border-[#18181B] bg-[#18181B] text-white'
                          : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B] hover:border-[#D4D4D8] hover:text-[#18181B]'
                      }`}
                    >
                      {candidate.email}
                    </button>
                  );
                })}
            </div>

            {recipients.length < MAX_RECIPIENTS_PER_SEND && (
              <button
                type="button"
                onClick={handleAddRecipient}
                className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#71717A] hover:text-[#18181B] transition-colors shrink-0"
              >
                <Plus className="h-3 w-3" />
                <span>Add recipient (max {MAX_RECIPIENTS_PER_SEND})</span>
              </button>
            )}
          </div>

          {validRecipients.length > 1 && (
            <p className="pl-16 text-[11px] text-[#71717A]">
              Sent as {validRecipients.length} separate emails (never CC&apos;d
              together), spaced ~2s apart.
            </p>
          )}
        </div>

        {/* Subject Row */}
        <div className="flex items-center gap-2 border-b border-[#F4F4F5] px-5 py-3">
          <label
            htmlFor="review-subject"
            className="w-14 shrink-0 text-[12.5px] text-[#71717A]"
          >
            Subject
          </label>
          <input
            id="review-subject"
            type="text"
            value={subject}
            onChange={(event) => onSubjectChange(event.target.value)}
            placeholder="Application subject line"
            className="flex-1 border-0 bg-transparent text-[13.5px] font-medium text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none"
          />
        </div>

        {/* Body */}
        <div className="px-5 py-4">
          <textarea
            ref={bodyRef}
            value={body}
            onChange={(event) => onBodyChange(event.target.value)}
            aria-label="Email body"
            className="w-full resize-none border-0 bg-transparent text-[14px] leading-[1.7] text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none"
          />
        </div>

        {/* Attachment Row (Track Swap Dropdown + Fake-Door Pro Chip) */}
        <div className="border-t border-[#F4F4F5] bg-[#FAFAFA]/70 px-5 py-3 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {resumes.length > 1 ? (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white pl-3 pr-2 py-1 text-[12px] font-medium text-[#18181B] max-w-full">
                <FileText className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
                <select
                  aria-label="Select resume track PDF"
                  value={activeResume?.id || ''}
                  onChange={(event) => onSelectedResumeChange(event.target.value)}
                  className="max-w-[210px] truncate bg-transparent text-[12px] font-medium text-[#18181B] focus:outline-none cursor-pointer"
                >
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.trackLabel} — {r.filename}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => replaceInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-full border border-[#E4E4E7] bg-white px-3 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors max-w-full"
                title="Click to replace attached resume PDF"
              >
                <FileText className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
                <span className="truncate max-w-[190px]">
                  {activeResume?.filename || 'No PDF attached'}
                </span>
                {activeResume && (
                  <span className="text-[#A1A1AA] font-normal shrink-0">
                    {formatFileSize(activeResume.size)}
                  </span>
                )}
                <span className="text-[#71717A] font-normal underline decoration-[#D4D4D8] underline-offset-2 shrink-0">
                  Replace
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenProModal}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3 py-1.5 text-[12px] font-medium text-[#18181B] hover:border-[#18181B] hover:bg-[#FAFAFA] transition-colors"
            >
              <Sparkles className="h-3 w-3 text-[#18181B]" />
              <span>Tailor for this JD · Pro</span>
            </button>
          </div>

          {isRecommendedPick && draft.resumePickReason && (
            <p className="flex items-center gap-1.5 text-[11.5px] text-[#71717A] pl-1">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#10B981] shrink-0"
              />
              <span>Auto-picked track: {draft.resumePickReason}</span>
            </p>
          )}
        </div>

        {/* Inline Unverified Recipient Confirmation */}
        {confirmUnverified && unverifiedEmails.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 bg-amber-50/80 px-5 py-2.5 text-[12.5px] text-amber-900">
            <span>
              Verify{' '}
              <span className="font-mono font-medium">
                {unverifiedEmails.join(', ')}
              </span>{' '}
              before sending — guessed from domain.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmUnverified(false)}
                className="rounded-full px-2.5 py-1 text-[12px] font-medium text-amber-800 hover:bg-amber-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sendingGmail}
                onClick={async () => {
                  setConfirmUnverified(false);
                  await onSendViaGmail();
                }}
                className="rounded-full bg-[#18181B] px-3 py-1 text-[12px] font-medium text-white hover:bg-[#27272A] disabled:opacity-50 transition-colors"
              >
                Yes, send
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Slim Floating Bottom Dock (centered inside left pane) */}
      <div className="sticky bottom-5 z-20 mt-6 flex justify-center pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white/90 p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.1)] backdrop-blur-md">
          <button
            type="button"
            onClick={handlePrimarySendClick}
            disabled={sampleMode || sendingGmail || validRecipients.length === 0}
            title={sampleMode ? 'Disabled during Sample Mode' : undefined}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#27272A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            {sendingGmail ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{sendProgress || 'Sending…'}</span>
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                <span>
                  {validRecipients.length > 1
                    ? `Send ${validRecipients.length} via Gmail`
                    : 'Send via Gmail'}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenInGmail}
            disabled={sampleMode}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[12.5px] font-medium text-[#18181B] hover:bg-[#F4F4F5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            title={
              sampleMode
                ? 'Disabled during Sample Mode'
                : 'Opens a pre-filled Gmail compose window (attach your PDF there)'
            }
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#71717A]" />
            <span className="hidden sm:inline">Open in Gmail</span>
          </button>

          <button
            type="button"
            onClick={handleCopyDmClick}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[12.5px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors whitespace-nowrap"
          >
            {dmCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#10B981]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#71717A]" />
                <span>Copy DM</span>
              </>
            )}
          </button>

          <div ref={regenRef} className="relative">
            <button
              type="button"
              disabled={regenerating}
              onClick={() => setRegenOpen((prev) => !prev)}
              aria-label="Regenerate or tweak email"
              title="Regenerate or tweak tone"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] disabled:opacity-50 transition-colors"
            >
              {regenerating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
            </button>

            {regenOpen && (
              <div className="absolute bottom-12 right-0 w-64 rounded-2xl border border-[#E4E4E7] bg-white p-3 shadow-[0_14px_38px_rgba(0,0,0,0.12)] space-y-2.5">
                <p className="text-[11.5px] font-medium text-[#71717A]">
                  Tweak &amp; regenerate
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_TWEAKS.map((tweak) => (
                    <button
                      key={tweak}
                      type="button"
                      onClick={() =>
                        handleApplyTweak(`Make it ${tweak.toLowerCase()}.`)
                      }
                      className="rounded-full border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 text-[11.5px] font-medium text-[#18181B] hover:border-[#18181B] hover:bg-white transition-colors"
                    >
                      {tweak}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!customTweak.trim()) return;
                    handleApplyTweak(customTweak.trim());
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={customTweak}
                    onChange={(event) => setCustomTweak(event.target.value)}
                    placeholder="e.g., highlight SQL…"
                    className="flex-1 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 text-[12px] text-[#18181B] placeholder:text-[#A1A1AA] focus:bg-white focus:border-[#18181B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!customTweak.trim()}
                    className="rounded-lg bg-[#18181B] px-2.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#27272A] disabled:opacity-40"
                  >
                    Go
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sleek Connect Gmail Prompt Modal */}
      {showConnectPrompt && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(event) => {
            if (event.target === event.currentTarget)
              setShowConnectPrompt(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/25 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#E4E4E7] bg-white p-6 shadow-[0_20px_50px_rgba(0,0,0,0.12)] space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#18181B]">
                  Send directly from Gmail
                </h2>
                <p className="text-[13px] text-[#71717A] leading-relaxed">
                  Send-only access — RoleFit cannot read your inbox. Your PDF
                  attaches automatically to each individual email.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowConnectPrompt(false)}
                aria-label="Close"
                className="rounded-lg p-1 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 pt-1">
              <GoogleSignInButton
                onClick={handleConnectAndClose}
                loading={connectingGmail}
                label="Connect Google (send-only)"
                fullWidth
              />
              <button
                type="button"
                onClick={() => {
                  setShowConnectPrompt(false);
                  onOpenInGmail();
                }}
                className="w-full rounded-full border border-[#E4E4E7] bg-[#FAFAFA] py-2 text-[12.5px] font-medium text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
              >
                Use Open in Gmail instead
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import {
  ArrowLeft,
  ArrowRight,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  APPLICATION_V3_STATUSES,
  type ApplicationV3Status,
  type FakeDoorEvent,
  type SentHistoryRecord,
  type StoredResume,
  buildV3GmailComposeUrl,
  personalizeEmailGreeting,
} from '../types/v3';
import { GoogleSignInButton } from './GmailConnectButton';

interface V3HistoryViewProps {
  history: SentHistoryRecord[];
  fakeDoorEvents: FakeDoorEvent[];
  resumes: StoredResume[];
  gmailConnected: boolean;
  connectingGmail: boolean;
  onConnectGmail: () => Promise<boolean>;
  onBack: () => void;
  onUpdateStatus: (id: string, status: ApplicationV3Status) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onDeleteRecord: (id: string) => void;
  onResendToEmail: (params: {
    record: SentHistoryRecord;
    email: string;
    firstName: string;
    subject: string;
    body: string;
    resume: StoredResume | null;
    method: 'gmail_api' | 'gmail_compose';
  }) => Promise<boolean>;
  onExportCsv: () => void;
}

export function V3HistoryView({
  history,
  fakeDoorEvents,
  resumes,
  gmailConnected,
  connectingGmail,
  onConnectGmail,
  onBack,
  onUpdateStatus,
  onUpdateNotes,
  onDeleteRecord,
  onResendToEmail,
  onExportCsv,
}: V3HistoryViewProps) {
  const [resendTarget, setResendTarget] = useState<SentHistoryRecord | null>(
    null,
  );
  const [newEmail, setNewEmail] = useState('');
  const [newFirstName, setNewFirstName] = useState('');
  const [resendSubject, setResendSubject] = useState('');
  const [resendBody, setResendBody] = useState('');
  const [resendResumeId, setResendResumeId] = useState('');
  const [sendingResend, setSendingResend] = useState(false);

  const openResendModal = (record: SentHistoryRecord) => {
    setResendTarget(record);
    setNewEmail('');
    setNewFirstName('');
    setResendSubject(record.emailSubject);
    setResendBody(record.emailBody || '');
    const matched = resumes.find((r) => r.id === record.resumeId);
    setResendResumeId(matched?.id || resumes[0]?.id || '');
  };

  const closeResendModal = () => {
    setResendTarget(null);
    setSendingResend(false);
  };

  const handleSendResend = async () => {
    if (!resendTarget || !newEmail.trim()) return;
    setSendingResend(true);
    try {
      const selectedResume =
        resumes.find((r) => r.id === resendResumeId) ?? null;
      const ok = await onResendToEmail({
        record: resendTarget,
        email: newEmail.trim(),
        firstName: newFirstName.trim(),
        subject: resendSubject.trim(),
        body: resendBody.trim(),
        resume: selectedResume,
        method: 'gmail_api',
      });
      if (ok) {
        closeResendModal();
      }
    } finally {
      setSendingResend(false);
    }
  };

  const handleOpenInGmailResend = async () => {
    if (!resendTarget || !newEmail.trim()) return;
    const personalizedBody = personalizeEmailGreeting(
      resendBody.trim(),
      newFirstName.trim(),
    );
    const url = buildV3GmailComposeUrl({
      to: newEmail.trim(),
      subject: resendSubject.trim(),
      body: personalizedBody,
    });
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    const selectedResume =
      resumes.find((r) => r.id === resendResumeId) ?? null;
    await onResendToEmail({
      record: resendTarget,
      email: newEmail.trim(),
      firstName: newFirstName.trim(),
      subject: resendSubject.trim(),
      body: personalizedBody,
      resume: selectedResume,
      method: 'gmail_compose',
    });
    closeResendModal();
  };

  const sentCount = history.filter(
    (r) =>
      r.status === 'Sent' ||
      r.status === 'Replied' ||
      r.status === 'Interview' ||
      r.status === 'Rejected',
  ).length;
  const replyCount = history.filter(
    (r) => r.status === 'Replied' || r.status === 'Interview',
  ).length;
  const replyRate =
    sentCount > 0 ? Math.round((replyCount / sentCount) * 100) : 0;

  const openedCount = fakeDoorEvents.filter(
    (e) => e.type === 'fake_door_opened',
  ).length;
  const submittedEvents = fakeDoorEvents.filter(
    (e) => e.type === 'fake_door_submitted',
  );
  const paidInterestCount = submittedEvents.filter(
    (e) => e.priceChoice === 'Yes — ₹99' || e.priceChoice === 'Maybe — ₹49',
  ).length;
  const paidInterestPct =
    submittedEvents.length > 0
      ? Math.round((paidInterestCount / submittedEvents.length) * 100)
      : 0;

  const getSentList = (record: SentHistoryRecord): string[] => {
    if (record.recipientsSent && record.recipientsSent.length > 0) {
      return record.recipientsSent.map((item) => item.email);
    }
    return record.recipientEmail ? [record.recipientEmail] : [];
  };

  return (
    <div className="mx-auto w-full max-w-2xl flex-1 px-4 pb-16 pt-6 space-y-6">
      {/* Header */}
      <div
        data-tour="history-tip-target"
        className="flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[13px] font-medium text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
          <h1 className="text-[18px] font-semibold tracking-[-0.02em] text-[#18181B]">
            History
          </h1>
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          disabled={history.length === 0}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Download className="h-3.5 w-3.5 text-[#71717A]" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* 4 Quiet KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-4">
          <p className="text-[12px] text-[#71717A]">Sent</p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#18181B]">
            {sentCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-4">
          <p className="text-[12px] text-[#71717A]">Replies</p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#18181B]">
            {replyCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-4">
          <p className="text-[12px] text-[#71717A]">Reply Rate</p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#18181B]">
            {replyRate}%
          </p>
        </div>
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-4">
          <p className="text-[12px] text-[#71717A]">Pro Interest</p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#18181B]">
            {openedCount}
            <span className="ml-1.5 text-[11.5px] font-normal text-[#71717A]">
              {submittedEvents.length > 0
                ? `${paidInterestPct}% ₹49/99`
                : 'clicks'}
            </span>
          </p>
        </div>
      </div>

      {/* Applications List */}
      {history.length === 0 ? (
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-10 text-center space-y-2">
          <p className="text-[14px] font-medium text-[#18181B]">
            No emails tracked yet
          </p>
          <p className="text-[13px] text-[#71717A]">
            Applications you send or open in Gmail will show up here so you can
            track replies or forward to another recruiter email.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E4E4E7] bg-white overflow-hidden divide-y divide-[#F4F4F5]">
          {history.map((record) => {
            const dateLabel = new Date(record.createdAt).toLocaleDateString(
              undefined,
              { month: 'short', day: 'numeric' },
            );
            const sentList = getSentList(record);
            return (
              <div key={record.id} className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="text-[13.5px] font-semibold text-[#18181B] truncate">
                        {record.companyName}
                      </p>
                      <span className="text-[11.5px] text-[#A1A1AA] shrink-0">
                        {dateLabel}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[#52525B] truncate">
                      {record.roleTitle}
                      {record.resumeFilename
                        ? ` · ${record.resumeFilename}`
                        : ''}
                    </p>
                    {sentList.length > 0 && (
                      <p className="text-[11.5px] text-[#71717A] truncate">
                        Sent to: {sentList.join(', ')}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label={`Status for ${record.companyName}`}
                      value={record.status}
                      onChange={(event) =>
                        onUpdateStatus(
                          record.id,
                          event.target.value as ApplicationV3Status,
                        )
                      }
                      className="rounded-full border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 text-[12px] font-medium text-[#18181B] focus:border-[#18181B] focus:outline-none"
                    >
                      {APPLICATION_V3_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onDeleteRecord(record.id)}
                      aria-label={`Delete ${record.companyName} entry`}
                      className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#F4F4F5] hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={record.notes}
                    onChange={(event) =>
                      onUpdateNotes(record.id, event.target.value)
                    }
                    placeholder="Add a short follow-up note…"
                    aria-label={`Note for ${record.companyName}`}
                    className="min-w-[180px] flex-1 rounded-lg border border-transparent bg-[#FAFAFA] px-2.5 py-1.5 text-[12.5px] text-[#3F3F46] placeholder:text-[#A1A1AA] focus:border-[#E4E4E7] focus:bg-white focus:outline-none transition-colors"
                  />

                  <button
                    type="button"
                    onClick={() => openResendModal(record)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white px-3 py-1 text-[11.5px] font-medium text-[#18181B] hover:border-[#18181B] hover:bg-[#FAFAFA] transition-colors shrink-0"
                  >
                    <span>Send to another email</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Re-Send From History Modal */}
      {resendTarget && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeResendModal();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/25 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white p-5 shadow-[0_20px_54px_rgba(0,0,0,0.12)] space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[#18181B]">
                  Send to another email · {resendTarget.companyName}
                </h2>
                <p className="text-[12px] text-[#71717A]">
                  Already sent to:{' '}
                  {getSentList(resendTarget).join(', ') || 'none yet'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeResendModal}
                aria-label="Close re-send modal"
                className="rounded-lg p-1 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap sm:flex-nowrap gap-2">
                <input
                  type="email"
                  value={newEmail}
                  onChange={(event) => setNewEmail(event.target.value)}
                  placeholder="new.recruiter@company.com"
                  aria-label="New recipient email"
                  className="flex-1 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-[13px] text-[#18181B] placeholder:text-[#A1A1AA] focus:bg-white focus:border-[#18181B] focus:outline-none"
                />
                <input
                  type="text"
                  value={newFirstName}
                  onChange={(event) => setNewFirstName(event.target.value)}
                  placeholder="First name (opt.)"
                  aria-label="Recipient first name"
                  className="w-full sm:w-36 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-[13px] text-[#18181B] placeholder:text-[#A1A1AA] focus:bg-white focus:border-[#18181B] focus:outline-none"
                />
              </div>

              <input
                type="text"
                value={resendSubject}
                onChange={(event) => setResendSubject(event.target.value)}
                placeholder="Subject line"
                aria-label="Email subject"
                className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-[13px] font-medium text-[#18181B] focus:bg-white focus:border-[#18181B] focus:outline-none"
              />

              <textarea
                rows={6}
                value={resendBody}
                onChange={(event) => setResendBody(event.target.value)}
                placeholder="Email body"
                aria-label="Email body"
                className="w-full resize-none rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-[13px] leading-relaxed text-[#18181B] focus:bg-white focus:border-[#18181B] focus:outline-none"
              />

              {resumes.length > 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2">
                  <FileText className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
                  <select
                    aria-label="Attached resume track"
                    value={resendResumeId}
                    onChange={(event) => setResendResumeId(event.target.value)}
                    className="flex-1 bg-transparent text-[12.5px] font-medium text-[#18181B] focus:outline-none"
                  >
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.trackLabel} — {r.filename}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {!gmailConnected ? (
              <div className="space-y-2 pt-1">
                <GoogleSignInButton
                  onClick={onConnectGmail}
                  loading={connectingGmail}
                  label="Connect Google (send-only)"
                  fullWidth
                />
                <button
                  type="button"
                  disabled={!newEmail.trim()}
                  onClick={handleOpenInGmailResend}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white py-2 text-[12.5px] font-medium text-[#18181B] hover:bg-[#F4F4F5] disabled:opacity-40"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[#71717A]" />
                  <span>Open in Gmail instead</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={!newEmail.trim() || sendingResend}
                  onClick={handleOpenInGmailResend}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#18181B] hover:bg-[#F4F4F5] disabled:opacity-40"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[#71717A]" />
                  <span>Open in Gmail</span>
                </button>
                <button
                  type="button"
                  disabled={!newEmail.trim() || sendingResend}
                  onClick={handleSendResend}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] px-4 py-2 text-[12.5px] font-medium text-white hover:bg-[#27272A] disabled:opacity-40"
                >
                  {sendingResend ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Sending…</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      <span>Send via Gmail</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

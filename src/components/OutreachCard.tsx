import { BookmarkPlus, Check, Copy, Printer } from 'lucide-react';
import { useState } from 'react';

interface OutreachCardProps {
  companyName: string;
  outreachHook: string;
  emailSubject: string;
  emailBody: string;
  linkedinDm: string;
  alreadyLogged?: boolean;
  onPrintPdf: () => void;
  onLogApplication: () => void;
  onNotify: (message: string) => void;
}

export function OutreachCard({
  companyName,
  outreachHook,
  emailSubject,
  emailBody,
  linkedinDm,
  alreadyLogged = false,
  onPrintPdf,
  onLogApplication,
  onNotify,
}: OutreachCardProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = async (key: string, label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedKey(key);
    onNotify(`Copied ${label}`);
    window.setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 2000);
  };

  const dmLength = linkedinDm.length;

  return (
    <section
      aria-label="Outreach Drafts"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 px-6 py-4 border-b border-slate-200">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">
            Outreach Drafts for {companyName}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Draft-only (review &amp; send yourself). Hook:{' '}
            <span className="text-slate-700">{outreachHook}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onPrintPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5 text-slate-500" />
            Download / Print 1-Page PDF
          </button>

          <button
            type="button"
            onClick={onLogApplication}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              alreadyLogged
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'bg-indigo-600 text-white hover:bg-indigo-700'
            }`}
          >
            {alreadyLogged ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Logged (Log Another)
              </>
            ) : (
              <>
                <BookmarkPlus className="h-3.5 w-3.5" />
                Log to Applications
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {/* Cold Email */}
        <div className="lg:col-span-3 p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-900">Cold Email</h3>
            <button
              type="button"
              onClick={() =>
                copyText(
                  'email',
                  'subject + email body',
                  `Subject: ${emailSubject}\n\n${emailBody}`,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              {copiedKey === 'email' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Subject + Body
                </>
              )}
            </button>
          </div>

          <div className="space-y-3 text-sm">
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2">
              <span className="text-xs text-slate-500 mr-2">Subject:</span>
              <span className="font-medium text-slate-900">{emailSubject}</span>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-slate-800 whitespace-pre-wrap leading-relaxed text-[13px]">
              {emailBody}
            </div>
          </div>
        </div>

        {/* LinkedIn DM */}
        <div className="lg:col-span-2 p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                LinkedIn DM
              </h3>
              <p
                className={`text-xs font-mono tabular-nums mt-0.5 ${
                  dmLength > 300 ? 'text-rose-600' : 'text-slate-500'
                }`}
              >
                {dmLength}/300 chars
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText('dm', 'LinkedIn DM', linkedinDm)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              {copiedKey === 'dm' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy LinkedIn DM
                </>
              )}
            </button>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-slate-800 whitespace-pre-wrap leading-relaxed text-[13px]">
            {linkedinDm}
          </div>
        </div>
      </div>
    </section>
  );
}

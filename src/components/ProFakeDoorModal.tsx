import { Check, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FakeDoorPriceChoice } from '../types/v3';

interface ProFakeDoorModalProps {
  companyName: string;
  targetRole: string;
  topMatches: string[];
  onSubmit: (priceChoice: FakeDoorPriceChoice, contact: string) => void;
  onClose: () => void;
}

const PRICE_OPTIONS: FakeDoorPriceChoice[] = [
  'Yes — ₹99',
  'Maybe — ₹49',
  'Only want free',
];

export function ProFakeDoorModal({
  companyName,
  targetRole,
  topMatches,
  onSubmit,
  onClose,
}: ProFakeDoorModalProps) {
  const [selectedChoice, setSelectedChoice] =
    useState<FakeDoorPriceChoice | null>(null);
  const [contact, setContact] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const previewBullets =
    topMatches.length > 0
      ? topMatches.slice(0, 3)
      : [
          `Reorder projects to highlight work closest to ${targetRole}`,
          `Align summary & skills section with ${companyName}'s stack`,
          'Tighten wording into a clean, print-ready 1-page ATS PDF',
        ];

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedChoice) return;
    onSubmit(selectedChoice, contact.trim());
    setSubmitted(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/25 backdrop-blur-[2px] p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_20px_50px_rgba(0,0,0,0.12)] overflow-hidden">
        <div className="flex items-start justify-between px-6 pt-5 pb-3">
          <div className="space-y-1 pr-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#71717A]">
              <Sparkles className="h-3 w-3 text-[#18181B]" />
              Pro preview
            </span>
            <h2
              id="pro-modal-title"
              className="text-[17px] font-semibold tracking-[-0.02em] text-[#18181B]"
            >
              Tailor your resume to this JD (Coming Soon)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="px-6 pb-6 pt-3 space-y-4 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#10B981]/10 text-[#10B981]">
              <Check className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-[15px] font-semibold text-[#18181B]">
                Got it — you&apos;re on the early list
              </p>
              <p className="text-[13px] text-[#71717A] leading-relaxed">
                Thanks for sharing. Keep sending fast emails with your original
                PDF for free in the meantime.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-full bg-[#18181B] px-5 py-2 text-[13px] font-medium text-white hover:bg-[#27272A] transition-colors"
            >
              Back to email
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="px-6 pb-6 space-y-5">
            <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 space-y-2">
              <p className="text-[12px] font-medium text-[#18181B]">
                What we&apos;d tune for {companyName} · {targetRole}:
              </p>
              <ul className="space-y-1.5">
                {previewBullets.map((bullet, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-[12.5px] text-[#52525B] leading-snug"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1 w-1 rounded-full bg-[#18181B] shrink-0"
                    />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="text-[13px] font-medium text-[#18181B] leading-snug">
                Would you grab a one-time placement sprint pass (15 tailored
                resumes)?
              </p>
              <div className="grid grid-cols-3 gap-2">
                {PRICE_OPTIONS.map((option) => {
                  const active = selectedChoice === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setSelectedChoice(option)}
                      className={`rounded-full border px-2.5 py-2 text-[12px] font-medium transition-colors ${
                        active
                          ? 'border-[#18181B] bg-[#18181B] text-white'
                          : 'border-[#E4E4E7] bg-white text-[#18181B] hover:bg-[#F4F4F5]'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="fake-door-contact"
                className="block text-[12px] text-[#71717A]"
              >
                Ping me when it launches (optional email or WhatsApp)
              </label>
              <input
                id="fake-door-contact"
                type="text"
                value={contact}
                onChange={(event) => setContact(event.target.value)}
                placeholder="you@example.com or +91 ..."
                className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-[13px] text-[#18181B] placeholder:text-[#A1A1AA] focus:bg-white focus:border-[#18181B] focus:outline-none transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={!selectedChoice}
              className="w-full rounded-full bg-[#18181B] py-2.5 text-[13px] font-medium text-white hover:bg-[#27272A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Submit
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

import {
  ArrowRight,
  ChevronDown,
  ImagePlus,
  Loader2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { DraftTonePreset, StoredResume } from '../types/v3';
import { ResumeLibraryChip } from './ResumeLibraryChip';

export interface ComposerScreenshot {
  base64: string;
  mimeType: string;
  previewUrl: string;
  name: string;
}

interface V3ComposerViewProps {
  resumes: StoredResume[];
  parsingResume: boolean;
  drafting: boolean;
  errorMessage: string | null;
  jobInput: string;
  manualEmail: string;
  tonePreset: DraftTonePreset;
  screenshot: ComposerScreenshot | null;
  focusTrigger?: number;
  sampleMode?: boolean;
  onExitSampleMode?: () => void;
  onComposerInteract?: () => void;
  onJobInputChange: (value: string) => void;
  onManualEmailChange: (value: string) => void;
  onTonePresetChange: (preset: DraftTonePreset) => void;
  onUploadResume: (file: File, replaceId?: string) => Promise<void>;
  onRenameTrack: (id: string, label: string) => Promise<void>;
  onAutoLabelTrack: (resume: StoredResume) => Promise<void>;
  onDeleteTrack: (id: string) => Promise<void>;
  onSelectScreenshotFile: (file: File) => void;
  onClearScreenshot: () => void;
  onDraft: () => void;
}

export function V3ComposerView({
  resumes,
  parsingResume,
  drafting,
  errorMessage,
  jobInput,
  manualEmail,
  tonePreset,
  screenshot,
  focusTrigger = 0,
  sampleMode = false,
  onExitSampleMode,
  onComposerInteract,
  onJobInputChange,
  onManualEmailChange,
  onTonePresetChange,
  onUploadResume,
  onRenameTrack,
  onAutoLabelTrack,
  onDeleteTrack,
  onSelectScreenshotFile,
  onClearScreenshot,
  onDraft,
}: V3ComposerViewProps) {
  const [showManualEmail, setShowManualEmail] = useState(
    Boolean(manualEmail.trim()),
  );
  const [draggingPdf, setDraggingPdf] = useState(false);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (focusTrigger > 0) {
      textareaRef.current?.focus();
    }
  }, [focusTrigger]);

  const canDraft =
    (resumes.length > 0 || sampleMode) &&
    (Boolean(jobInput.trim()) || Boolean(screenshot)) &&
    !drafting &&
    !parsingResume;

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          onSelectScreenshotFile(file);
          return;
        }
      }
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDraggingPdf(false);
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    if (file.type.startsWith('image/')) {
      onSelectScreenshotFile(file);
      return;
    }
    onUploadResume(file);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && canDraft) {
      event.preventDefault();
      onDraft();
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 pb-16 pt-8">
      <div className="mb-8 text-center space-y-2">
        <h1 className="text-[30px] sm:text-[34px] font-semibold tracking-[-0.03em] text-[#18181B] leading-tight">
          Send job emails in seconds.
        </h1>
        <p className="text-[14px] text-[#71717A] leading-relaxed">
          Drop your resume tracks once. Paste any job link, post, or screenshot.
        </p>
      </div>

      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onSelectScreenshotFile(file);
          event.target.value = '';
        }}
      />

      {/* Single Floating Composer Card */}
      <div
        data-tour="composer-card"
        onMouseDown={() => onComposerInteract?.()}
        onDragOver={(event) => {
          event.preventDefault();
          if (!draggingPdf) setDraggingPdf(true);
        }}
        onDragLeave={() => setDraggingPdf(false)}
        onDrop={handleDrop}
        className={`w-full rounded-2xl border bg-white shadow-[0_8px_30px_rgba(0,0,0,0.045)] transition-all ${
          draggingPdf
            ? 'border-[#18181B] ring-2 ring-[#18181B]/10'
            : 'border-[#E4E4E7]'
        }`}
      >
        <div className="px-5 pt-4 pb-3">
          {(sampleMode || tonePreset === 'academic') && (
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              {sampleMode && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#18181B]/15 bg-[#18181B] px-2.5 py-0.5 text-[11.5px] font-medium text-white">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
                  />
                  <span>Sample trial</span>
                  {onExitSampleMode && (
                    <button
                      type="button"
                      onClick={onExitSampleMode}
                      aria-label="Exit sample trial"
                      className="rounded-full p-0.5 text-[#A1A1AA] hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}

              {tonePreset === 'academic' && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-0.5 text-[11.5px] font-medium text-[#18181B]">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
                  />
                  <span>Academic / Research tone</span>
                  <button
                    type="button"
                    onClick={() => onTonePresetChange('standard')}
                    aria-label="Switch back to standard tone"
                    className="rounded-full p-0.5 text-[#71717A] hover:text-[#18181B]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={jobInput}
            onChange={(event) => {
              onComposerInteract?.();
              onJobInputChange(event.target.value);
            }}
            onPaste={handlePaste}
            onKeyDown={handleKeyDown}
            rows={4}
            placeholder="Paste a job URL, LinkedIn/WhatsApp post, or press Ctrl+V with a screenshot…"
            aria-label="Job link, post text, or screenshot"
            className="w-full resize-none border-0 bg-transparent text-[14px] leading-relaxed text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none"
          />

          {screenshot && (
            <div className="mt-2 inline-flex items-center gap-2 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-1.5 pr-2.5">
              <img
                src={screenshot.previewUrl}
                alt="Attached job screenshot"
                className="h-10 w-10 rounded-lg object-cover border border-[#E4E4E7]"
              />
              <span className="max-w-[180px] truncate text-[12px] text-[#52525B]">
                {screenshot.name}
              </span>
              <button
                type="button"
                onClick={onClearScreenshot}
                aria-label="Remove screenshot"
                className="rounded-full p-0.5 text-[#71717A] hover:bg-[#E4E4E7] hover:text-[#18181B] transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Optional tiny recruiter email toggle */}
          <div className="mt-2">
            {!showManualEmail ? (
              <button
                type="button"
                onClick={() => setShowManualEmail(true)}
                className="inline-flex items-center gap-1 text-[12px] text-[#71717A] hover:text-[#18181B] transition-colors"
              >
                <span>Add recruiter email manually</span>
                <ChevronDown className="h-3 w-3" />
              </button>
            ) : (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="email"
                  value={manualEmail}
                  onChange={(event) => onManualEmailChange(event.target.value)}
                  placeholder="recruiter@company.com (optional)"
                  aria-label="Recruiter email"
                  className="flex-1 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 text-[12.5px] text-[#18181B] placeholder:text-[#A1A1AA] focus:bg-white focus:border-[#18181B] focus:outline-none transition-colors"
                />
                {!manualEmail.trim() && (
                  <button
                    type="button"
                    onClick={() => setShowManualEmail(false)}
                    aria-label="Hide manual email"
                    className="rounded-lg p-1 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Composer Toolbar */}
        <div className="flex items-center justify-between gap-2 border-t border-[#F4F4F5] px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <ResumeLibraryChip
              resumes={resumes}
              parsing={parsingResume}
              onUploadResume={onUploadResume}
              onRenameTrack={onRenameTrack}
              onAutoLabelTrack={onAutoLabelTrack}
              onDeleteTrack={onDeleteTrack}
            />

            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              title="Attach screenshot"
              aria-label="Attach job screenshot"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors shrink-0"
            >
              <ImagePlus className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onDraft}
            disabled={!canDraft}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] px-4 py-1.5 text-[13px] font-medium text-white hover:bg-[#27272A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
          >
            {drafting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Drafting…</span>
              </>
            ) : (
              <>
                <span>Draft email</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {errorMessage && (
        <p className="mt-3 text-center text-[12.5px] text-red-600 max-w-md leading-snug">
          {errorMessage}
        </p>
      )}

      <p className="mt-5 text-center text-[11.5px] text-[#A1A1AA] max-w-md leading-relaxed">
        Send-only access — RoleFit cannot read your inbox. Your PDFs stay in
        your browser until you send; free-tier Gemini requests may improve
        Google models.
      </p>
    </div>
  );
}

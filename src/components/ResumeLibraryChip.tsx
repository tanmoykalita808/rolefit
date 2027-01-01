import {
  Check,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  MAX_TRACK_RESUMES,
  type StoredResume,
  formatFileSize,
} from '../types/v3';

interface ResumeLibraryChipProps {
  resumes: StoredResume[];
  parsing: boolean;
  onUploadResume: (file: File, replaceId?: string) => Promise<void>;
  onRenameTrack: (id: string, label: string) => Promise<void>;
  onAutoLabelTrack: (resume: StoredResume) => Promise<void>;
  onDeleteTrack: (id: string) => Promise<void>;
}

export function ResumeLibraryChip({
  resumes,
  parsing,
  onUploadResume,
  onRenameTrack,
  onAutoLabelTrack,
  onDeleteTrack,
}: ResumeLibraryChipProps) {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftLabel, setDraftLabel] = useState('');
  const [labelingId, setLabelingId] = useState<string | null>(null);
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setEditingId(null);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setEditingId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleTriggerUpload = (replaceId?: string) => {
    setReplaceTargetId(replaceId ?? null);
    uploadInputRef.current?.click();
  };

  const handleSaveRename = async (id: string) => {
    const clean = draftLabel.trim();
    if (clean) {
      await onRenameTrack(id, clean);
    }
    setEditingId(null);
    setDraftLabel('');
  };

  const handleAutoLabel = async (resume: StoredResume) => {
    setLabelingId(resume.id);
    try {
      await onAutoLabelTrack(resume);
    } finally {
      setLabelingId(null);
    }
  };

  const count = resumes.length;

  return (
    <div ref={containerRef} className="relative">
      <input
        ref={uploadInputRef}
        type="file"
        accept=".pdf,.docx,.txt,.md,application/pdf"
        className="hidden"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          const target = replaceTargetId ?? undefined;
          setReplaceTargetId(null);
          event.target.value = '';
          if (file) {
            await onUploadResume(file, target);
          }
        }}
      />

      <button
        type="button"
        data-tour="resumes-chip"
        onClick={() => {
          if (count === 0 && !parsing) {
            handleTriggerUpload();
            return;
          }
          setOpen((prev) => !prev);
        }}
        disabled={parsing}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
          count > 0
            ? 'border-[#E4E4E7] bg-[#FAFAFA] text-[#18181B] hover:bg-[#F4F4F5]'
            : 'border-dashed border-[#D4D4D8] bg-white text-[#18181B] hover:border-[#18181B] hover:bg-[#FAFAFA]'
        }`}
        title={
          count > 0
            ? 'Manage saved resume tracks (up to 4 PDFs)'
            : 'Upload your first resume PDF'
        }
      >
        {parsing ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#71717A] shrink-0" />
            <span>Reading PDF…</span>
          </>
        ) : count > 0 ? (
          <>
            <Paperclip className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
            <span>Resumes ({count})</span>
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[#10B981] shrink-0"
            />
          </>
        ) : (
          <>
            <Paperclip className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
            <span>Drop resume PDF</span>
          </>
        )}
      </button>

      {open && (
        <div className="absolute bottom-11 left-0 z-40 w-[330px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E4E4E7] bg-white p-3 shadow-[0_16px_44px_rgba(0,0,0,0.12)] space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <div>
              <p className="text-[12.5px] font-semibold text-[#18181B]">
                Track Resume Library
              </p>
              <p className="text-[11px] text-[#71717A]">
                Stored locally · Auto-picked per JD ({count}/{MAX_TRACK_RESUMES})
              </p>
            </div>
            {count < MAX_TRACK_RESUMES && (
              <button
                type="button"
                disabled={parsing}
                onClick={() => handleTriggerUpload()}
                className="inline-flex items-center gap-1 rounded-full bg-[#18181B] px-2.5 py-1 text-[11.5px] font-medium text-white hover:bg-[#27272A] disabled:opacity-50 transition-colors shrink-0"
              >
                <Plus className="h-3 w-3" />
                <span>Add PDF</span>
              </button>
            )}
          </div>

          <ul className="space-y-1.5 max-h-[260px] overflow-y-auto">
            {resumes.map((resume) => {
              const isEditing = editingId === resume.id;
              const isLabeling = labelingId === resume.id;
              return (
                <li
                  key={resume.id}
                  className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-2.5 space-y-1.5"
                >
                  {isEditing ? (
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        handleSaveRename(resume.id);
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={draftLabel}
                        onChange={(event) => setDraftLabel(event.target.value)}
                        placeholder="e.g. Data Analytics"
                        className="flex-1 rounded-lg border border-[#D4D4D8] bg-white px-2 py-1 text-[12px] text-[#18181B] focus:border-[#18181B] focus:outline-none"
                      />
                      <button
                        type="submit"
                        aria-label="Save track label"
                        className="rounded-lg bg-[#18181B] p-1 text-white hover:bg-[#27272A]"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[12.5px] font-semibold text-[#18181B]">
                        {resume.trackLabel}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={isLabeling}
                          onClick={() => handleAutoLabel(resume)}
                          title="Auto-label track with AI"
                          aria-label={`Auto-label ${resume.filename}`}
                          className="rounded-md p-1 text-[#71717A] hover:bg-white hover:text-[#18181B] disabled:opacity-50 transition-colors"
                        >
                          {isLabeling ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Sparkles className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(resume.id);
                            setDraftLabel(resume.trackLabel);
                          }}
                          title="Rename track"
                          aria-label={`Rename ${resume.trackLabel}`}
                          className="rounded-md p-1 text-[#71717A] hover:bg-white hover:text-[#18181B] transition-colors"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTriggerUpload(resume.id)}
                          title="Replace PDF"
                          aria-label={`Replace ${resume.filename}`}
                          className="rounded-md p-1 text-[#71717A] hover:bg-white hover:text-[#18181B] transition-colors"
                        >
                          <Upload className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTrack(resume.id)}
                          title="Delete resume"
                          aria-label={`Delete ${resume.filename}`}
                          className="rounded-md p-1 text-[#A1A1AA] hover:bg-white hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  )}

                  <p className="truncate text-[11px] text-[#71717A]">
                    {resume.filename} · {formatFileSize(resume.size)}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

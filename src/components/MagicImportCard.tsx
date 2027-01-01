import { AlertCircle, FileText, Loader2, Upload, X } from 'lucide-react';
import { type ChangeEvent, type DragEvent, useRef, useState } from 'react';
import { getGeminiRequestHeaders } from '../lib/byok';
import { normalizeIncomingProfile } from '../lib/storage';
import type { MasterProfile } from '../types/profile';

const MAX_FILES = 5;
const MAX_TOTAL_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md'];

interface MagicImportCardProps {
  onExtracted: (profile: MasterProfile, sources: string[]) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

export function MagicImportCard({ onExtracted }: MagicImportCardProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [pastedText, setPastedText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);

  const addFiles = (incomingList: FileList | File[]) => {
    setError(null);
    const incoming = Array.from(incomingList);
    if (incoming.length === 0) return;

    const next = [...files];
    let runningBytes = totalBytes;
    const errors: string[] = [];

    for (const file of incoming) {
      const ext = getExt(file.name);
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        errors.push(`"${file.name}" isn't supported. Use .pdf, .docx, .txt, or .md.`);
        continue;
      }
      const isDuplicate = next.some(
        (existing) =>
          existing.name === file.name &&
          existing.size === file.size &&
          existing.lastModified === file.lastModified,
      );
      if (isDuplicate) continue;

      if (next.length >= MAX_FILES) {
        errors.push(`Maximum of ${MAX_FILES} files per import reached.`);
        break;
      }
      if (runningBytes + file.size > MAX_TOTAL_BYTES) {
        errors.push(`Adding "${file.name}" exceeds the 10 MB total limit.`);
        continue;
      }

      next.push(file);
      runningBytes += file.size;
    }

    setFiles(next);
    if (errors.length > 0) {
      setError(errors.join(' '));
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      addFiles(event.target.files);
    }
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (isExtracting) return;
    if (event.dataTransfer.files) {
      addFiles(event.dataTransfer.files);
    }
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setError(null);
  };

  const handleExtract = async () => {
    if (isExtracting) return;
    if (files.length === 0 && !pastedText.trim()) {
      setError('Drop at least one file or paste career notes before extracting.');
      return;
    }

    setIsExtracting(true);
    setError(null);

    try {
      const formData = new FormData();
      for (const file of files) {
        formData.append('files', file, file.name);
      }
      formData.append('pastedText', pastedText.trim());

      const response = await fetch('/api/import/extract', {
        method: 'POST',
        headers: getGeminiRequestHeaders(),
        body: formData,
      });

      const data = (await response.json().catch(() => null)) as
        | { profile?: unknown; sources?: string[]; error?: string }
        | null;

      if (!response.ok) {
        setError(
          data?.error ||
            'Could not extract career data right now. Please check your input and try again.',
        );
        return;
      }

      const normalized = normalizeIncomingProfile(data?.profile);
      const sources = Array.isArray(data?.sources) ? data.sources : [];
      onExtracted(normalized, sources);
      setFiles([]);
      setPastedText('');
    } catch {
      setError('Network error while connecting to the server. Please try again.');
    } finally {
      setIsExtracting(false);
    }
  };

  const canSubmit = !isExtracting && (files.length > 0 || pastedText.trim().length > 0);

  return (
    <section className="rounded-2xl border border-[#E4E4E7] bg-white overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-5 py-4 border-b border-[#E4E4E7]">
        <div>
          <h2 className="text-[14px] font-semibold text-[#18181B]">
            Import files or notes
          </h2>
          <p className="text-[12px] text-[#71717A] mt-0.5">
            Upload PDFs, DOCX, or paste notes. Review new items before merging.
          </p>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-[#71717A] whitespace-nowrap shrink-0">
          {files.length}/{MAX_FILES} · {formatBytes(totalBytes)}
        </span>
      </div>

      <div className="p-6 space-y-5">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!isExtracting) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => {
            if (!isExtracting) inputRef.current?.click();
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !isExtracting) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          aria-label="Upload career files"
          className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-5 py-6 text-center transition-colors cursor-pointer ${
            isDragging
              ? 'border-[#18181B] bg-[#F4F4F5]'
              : 'border-[#E4E4E7] bg-[#FAFAFA] hover:border-[#D4D4D8]'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
            onChange={handleFileChange}
            className="hidden"
          />
          <Upload className="h-4 w-4 text-[#71717A] mb-2" />
          <p className="text-[13px] font-medium text-[#18181B]">
            Drop files here or click to browse
          </p>
          <p className="mt-0.5 text-[11px] text-[#71717A]">
            PDF, DOCX, TXT, or MD · up to 5 files / 10 MB
          </p>
        </div>

        {files.length > 0 && (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/40">
            {files.map((file, idx) => (
              <li
                key={`${file.name}-${file.size}-${file.lastModified}`}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="truncate font-medium text-slate-800">
                    {file.name}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                    {formatBytes(file.size)}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={isExtracting}
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFile(idx);
                  }}
                  aria-label={`Remove ${file.name}`}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition-colors disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div>
          <label
            htmlFor="magic-import-paste"
            className="block text-xs font-medium text-slate-700 mb-2"
          >
            Or paste unstructured notes, LinkedIn text, or AI-chat output
          </label>
          <textarea
            id="magic-import-paste"
            rows={5}
            disabled={isExtracting}
            value={pastedText}
            onChange={(e) => {
              setPastedText(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Paste project descriptions, internship bullets, skills lists, or outputs from the prompts above..."
            className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2.5 text-[13px] text-[#18181B] placeholder:text-[#A1A1AA] focus:bg-white focus:border-[#18181B] focus:outline-none disabled:opacity-60 resize-y"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <p className="leading-snug">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="text-rose-500 hover:text-rose-800 shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="button"
            disabled={!canSubmit}
            onClick={handleExtract}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#18181B] px-4 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-[#27272A] disabled:bg-[#E4E4E7] disabled:text-[#A1A1AA] disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            {isExtracting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Extracting…
              </>
            ) : (
              'Extract & preview diff'
            )}
          </button>
        </div>
      </div>
    </section>
  );
}

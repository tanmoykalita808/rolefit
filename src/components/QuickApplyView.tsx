import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Columns2,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  LayoutList,
  Loader2,
  Mail,
  Maximize2,
  Minimize2,
  Paperclip,
  Pencil,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { type ByokSettings, getGeminiRequestHeaders } from '../lib/byok';
import { downloadLatexFile, generateResumeLatex } from '../lib/latexExport';
import { normalizeIncomingProfile } from '../lib/storage';
import { computeAtsEvaluation } from '../lib/tailorCritic';
import {
  type ParsedOpportunity,
  buildGmailComposeUrl,
  buildLinkedinSearchUrl,
} from '../types/opportunity';
import { type MasterProfile, countTotalSkills } from '../types/profile';
import {
  ACCENT_COLORS,
  type AccentColorId,
  DENSITY_PRESETS,
  type DensityMode,
  type PageMeasurement,
  type TailorResult,
  type TailoredResumeData,
  type TemplateId,
} from '../types/tailor';
import { A4_HEIGHT_PX, A4_WIDTH_PX, ResumeSheet } from './ResumeSheet';

interface QuickApplyViewProps {
  profile: MasterProfile;
  result: TailorResult | null;
  opportunity: ParsedOpportunity | null;
  byokSettings: ByokSettings;
  loggedKeys: Set<string>;
  viewMode: 'composer' | 'result';
  onViewModeChange: (mode: 'composer' | 'result') => void;
  onSaveProfile: (next: MasterProfile, toastMessage?: string) => void;
  onResultChange: (next: TailorResult | null) => void;
  onOpportunityChange: (next: ParsedOpportunity | null) => void;
  onLogApplication: (entry: {
    companyName: string;
    companyUrl: string;
    roleTitle: string;
    template: string;
    atsScorePct: number;
    recipientEmail?: string;
  }) => void;
  onOpenProfile: () => void;
  onNotify: (message: string) => void;
}

const DENSITY_OPTIONS: DensityMode[] = ['compact', 'balanced', 'spacious'];

function shortResumeChip(profile: MasterProfile): string {
  const name = profile.personal.fullName.trim();
  if (!name) return 'Resume.pdf';
  const first = name.split(/\s+/)[0];
  return `${first}.pdf`;
}

export function QuickApplyView({
  profile,
  result,
  opportunity,
  byokSettings,
  loggedKeys,
  viewMode,
  onViewModeChange,
  onSaveProfile,
  onResultChange,
  onOpportunityChange,
  onLogApplication,
  onOpenProfile,
  onNotify,
}: QuickApplyViewProps) {
  // Resume chip & paste menu
  const [isParsingResume, setIsParsingResume] = useState(false);
  const [resumeMenuOpen, setResumeMenuOpen] = useState(false);
  const [showResumePaste, setShowResumePaste] = useState(false);
  const [resumePasteText, setResumePasteText] = useState('');
  const resumeInputRef = useRef<HTMLInputElement>(null);
  const resumeMenuRef = useRef<HTMLDivElement>(null);

  // Composer input state
  const [jobInput, setJobInput] = useState('');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreviewUrl, setScreenshotPreviewUrl] = useState<string | null>(null);
  const [isDraggingComposer, setIsDraggingComposer] = useState(false);
  const screenshotInputRef = useRef<HTMLInputElement>(null);

  // Generation & error
  const [phase, setPhase] = useState<'idle' | 'parsing' | 'tailoring'>('idle');
  const [error, setError] = useState<string | null>(null);

  // Inline editable confirmation metadata on Result screen
  const [confirmedCompany, setConfirmedCompany] = useState('');
  const [confirmedRole, setConfirmedRole] = useState('');
  const [confirmedEmail, setConfirmedEmail] = useState('');
  const [editingMeta, setEditingMeta] = useState<'company' | 'role' | 'email' | null>(null);

  // Result UI overlays
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [traceOpen, setTraceOpen] = useState(false);
  const [quickEditOpen, setQuickEditOpen] = useState(false);
  const [tweakOpen, setTweakOpen] = useState(false);
  const [tweakInput, setTweakInput] = useState('');

  // Template / density / fit / refine
  const [templateId, setTemplateId] = useState<TemplateId>('classic-two-column');
  const [accentColor, setAccentColor] = useState<AccentColorId>('black');
  const [density, setDensity] = useState<DensityMode>('balanced');
  const [measurement, setMeasurement] = useState<PageMeasurement | null>(null);
  const [isFitting, setIsFitting] = useState<'trim' | 'balance' | null>(null);
  const [isRefining, setIsRefining] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<TailorResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Responsive viewport scaling for floating A4 paper
  const paperStageRef = useRef<HTMLDivElement>(null);
  const [paperScale, setPaperScale] = useState(1);

  const autoTrimmedRunRef = useRef<string | null>(null);
  const tweakInputRef = useRef<HTMLInputElement>(null);
  const detailsDrawerRef = useRef<HTMLDivElement>(null);

  const skillCount = countTotalSkills(profile.skills);
  const hasSavedResume =
    profile.projects.length > 0 ||
    profile.experience.length > 0 ||
    skillCount > 0;

  // Sync confirmed metadata on new run
  useEffect(() => {
    if (!result) return;
    setConfirmedCompany(
      opportunity?.companyName || result.strategist.companyName || '',
    );
    setConfirmedRole(opportunity?.targetRole || result.targetRole || '');
    const bestEmail =
      opportunity?.emailCandidates.find((c) => c.tier === 'found')?.email ??
      opportunity?.emailCandidates[0]?.email ??
      '';
    setConfirmedEmail(bestEmail);
  }, [result?.createdAt, opportunity]);

  // Manage preview URL for pasted screenshot
  useEffect(() => {
    if (!screenshotFile) {
      setScreenshotPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(screenshotFile);
    setScreenshotPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [screenshotFile]);

  // Close resume menu on outside click / Escape
  useEffect(() => {
    if (!resumeMenuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (
        resumeMenuRef.current &&
        !resumeMenuRef.current.contains(e.target as Node)
      ) {
        setResumeMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setResumeMenuOpen(false);
    };
    window.addEventListener('mousedown', handleClick);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleClick);
      window.removeEventListener('keydown', handleKey);
    };
  }, [resumeMenuOpen]);

  // Close details drawer on Escape
  useEffect(() => {
    if (!detailsOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailsOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [detailsOpen]);

  // Focus tweak input when toggled open
  useEffect(() => {
    if (tweakOpen) {
      window.setTimeout(() => tweakInputRef.current?.focus(), 40);
    }
  }, [tweakOpen]);

  // Scale A4 paper smoothly to fit viewport width cleanly
  useEffect(() => {
    if (viewMode !== 'result' || !result) return;
    const computeScale = () => {
      const stageWidth = paperStageRef.current?.clientWidth ?? window.innerWidth;
      const horizontalMargin = stageWidth < 640 ? 24 : 48;
      const availableW = Math.max(300, stageWidth - horizontalMargin);
      const nextScale = Math.min(1, availableW / A4_WIDTH_PX);
      setPaperScale(Number(nextScale.toFixed(4)));
    };
    computeScale();
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(computeScale)
        : null;
    if (paperStageRef.current) observer?.observe(paperStageRef.current);
    window.addEventListener('resize', computeScale);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', computeScale);
    };
  }, [viewMode, result]);

  const handleMeasure = useCallback((next: PageMeasurement) => {
    setMeasurement((prev) => {
      if (
        prev &&
        prev.contentHeight === next.contentHeight &&
        prev.fillPct === next.fillPct &&
        prev.overflowPx === next.overflowPx &&
        prev.status === next.status
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const parseAndSaveResume = async (params: { file?: File; text?: string }) => {
    if (isParsingResume) return;
    setIsParsingResume(true);
    setResumeMenuOpen(false);
    setError(null);

    try {
      const formData = new FormData();
      if (params.file) {
        formData.append('files', params.file, params.file.name);
      }
      if (params.text?.trim()) {
        formData.append('pastedText', params.text.trim());
      }

      const response = await fetch('/api/import/extract', {
        method: 'POST',
        headers: getGeminiRequestHeaders(byokSettings),
        body: formData,
      });

      const data = (await response.json().catch(() => null)) as
        | { profile?: unknown; error?: string }
        | null;

      if (!response.ok) {
        setError(
          data?.error ||
            'Could not read that resume. Try PDF, DOCX, TXT, or paste text.',
        );
        return;
      }

      const normalized = normalizeIncomingProfile(data?.profile);
      onSaveProfile(normalized, 'Resume saved');
      setShowResumePaste(false);
      setResumePasteText('');
    } catch {
      setError('Network error while reading your resume.');
    } finally {
      setIsParsingResume(false);
    }
  };

  const handleResumeFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void parseAndSaveResume({ file });
  };

  const handleComposerDrop = (e: DragEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsDraggingComposer(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (file.type.startsWith('image/')) {
      setScreenshotFile(file);
      onNotify('Screenshot attached');
      return;
    }
    const lower = file.name.toLowerCase();
    if (
      lower.endsWith('.pdf') ||
      lower.endsWith('.docx') ||
      lower.endsWith('.txt') ||
      lower.endsWith('.md')
    ) {
      void parseAndSaveResume({ file });
      return;
    }
    setError('Drop a resume (.pdf, .docx, .txt) or a job screenshot image.');
  };

  const handleJobPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) {
          e.preventDefault();
          const ext = item.type.split('/')[1] || 'png';
          const file = new File([blob], `screenshot.${ext}`, {
            type: item.type,
          });
          setScreenshotFile(file);
          onNotify('Screenshot attached');
          return;
        }
      }
    }
  };

  const handleScreenshotSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Pick a PNG, JPG, WebP, or GIF image.');
      return;
    }
    setScreenshotFile(file);
    setError(null);
  };

  const handleFitRequest = useCallback(
    async (
      mode: 'trim' | 'balance',
      currentResult: TailorResult,
      currentMeasurement: PageMeasurement | null,
      isAuto = false,
    ) => {
      if (isFitting) return;
      setIsFitting(mode);
      setError(null);
      try {
        const response = await fetch('/api/tailor/fit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getGeminiRequestHeaders(byokSettings),
          },
          body: JSON.stringify({
            mode,
            masterProfile: profile,
            resume: currentResult.resume,
            atsKeywords: currentResult.strategist.atsKeywords,
            targetRole: currentResult.targetRole,
            overflowPx: currentMeasurement?.overflowPx,
            fillPct: currentMeasurement?.fillPct,
          }),
        });
        const data = (await response.json().catch(() => null)) as
          | {
              resume?: TailoredResumeData;
              ats?: TailorResult['ats'];
              removedUnverifiedSkills?: string[];
              trace?: TailorResult['trace'];
              error?: string;
            }
          | null;

        if (!response.ok || !data?.resume || !data?.ats) {
          setError(data?.error || 'Could not re-fit the page right now.');
          return;
        }

        onResultChange({
          ...currentResult,
          resume: data.resume,
          ats: data.ats,
          removedUnverifiedSkills: Array.from(
            new Set([
              ...currentResult.removedUnverifiedSkills,
              ...(data.removedUnverifiedSkills ?? []),
            ]),
          ),
          trace: [...currentResult.trace, ...(data.trace ?? [])],
        });

        onNotify(
          isAuto
            ? 'Auto-trimmed to 1 page'
            : mode === 'trim'
              ? 'Trimmed to 1 page'
              : 'Balanced spacing',
        );
      } catch {
        setError('Network error while adjusting page fit.');
      } finally {
        setIsFitting(null);
      }
    },
    [byokSettings, isFitting, onNotify, onResultChange, profile],
  );

  // Automatic single-pass overflow trim after generation
  useEffect(() => {
    if (!result || !measurement || phase !== 'idle' || isFitting) return;
    if (viewMode !== 'result') return;
    if (measurement.status !== 'overflow') return;
    if (autoTrimmedRunRef.current === result.createdAt) return;
    autoTrimmedRunRef.current = result.createdAt;
    void handleFitRequest('trim', result, measurement, true);
  }, [result, measurement, phase, isFitting, viewMode, handleFitRequest]);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    if (phase !== 'idle') return;

    if (!hasSavedResume) {
      setError('Drop your resume first so we can tailor it accurately.');
      setResumeMenuOpen(true);
      return;
    }
    if (!jobInput.trim() && !screenshotFile) {
      setError('Paste a job link, post, message, or screenshot.');
      return;
    }

    setError(null);
    setPhase('parsing');

    try {
      const headers = getGeminiRequestHeaders(byokSettings);
      let parseResponse: Response;

      if (screenshotFile) {
        const formData = new FormData();
        formData.append('screenshot', screenshotFile, screenshotFile.name);
        formData.append('inputText', jobInput.trim());
        parseResponse = await fetch('/api/parse-opportunity', {
          method: 'POST',
          headers,
          body: formData,
        });
      } else {
        parseResponse = await fetch('/api/parse-opportunity', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ inputText: jobInput.trim() }),
        });
      }

      const parsedData = (await parseResponse.json().catch(() => null)) as
        | (ParsedOpportunity & { error?: string })
        | null;

      if (!parseResponse.ok || !parsedData) {
        setError(
          parsedData?.error ||
            'Could not read that job input. Try pasting a few lines of the JD.',
        );
        setPhase('idle');
        return;
      }

      onOpportunityChange(parsedData);
      setPhase('tailoring');

      const combinedNotes = [
        `Company: ${parsedData.companyName}`,
        parsedData.companySummary,
        parsedData.jobRequirements.length > 0
          ? `Key requirements:\n- ${parsedData.jobRequirements.join('\n- ')}`
          : '',
        jobInput.trim().length > 20
          ? `Original post excerpt:\n${jobInput.trim().slice(0, 2200)}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const tailorResponse = await fetch('/api/tailor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          masterProfile: profile,
          companyUrl: parsedData.companyUrl || undefined,
          companyNotesFallback: combinedNotes,
          targetRole: parsedData.targetRole,
          templateId,
          accentColor,
        }),
      });

      const tailorData = (await tailorResponse.json().catch(() => null)) as
        | (TailorResult & { error?: string })
        | null;

      if (!tailorResponse.ok || !tailorData?.resume) {
        setError(tailorData?.error || 'Could not tailor the resume right now.');
        setPhase('idle');
        return;
      }

      autoTrimmedRunRef.current = null;
      setUndoSnapshot(null);
      setMeasurement(null);
      setDetailsOpen(false);
      setTweakOpen(false);
      setQuickEditOpen(false);
      onResultChange(tailorData);
      onViewModeChange('result');
    } catch {
      setError('Network error while contacting the server.');
    } finally {
      setPhase('idle');
    }
  };

  const handleSubmitTweak = async (e: FormEvent) => {
    e.preventDefault();
    const instruction = tweakInput.trim();
    if (!instruction || !result || isRefining) return;
    setIsRefining(true);
    setError(null);
    const snapshot = result;

    try {
      const response = await fetch('/api/tailor/refine', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getGeminiRequestHeaders(byokSettings),
        },
        body: JSON.stringify({
          masterProfile: profile,
          tailoredResume: result.resume,
          userInstruction: instruction,
          atsKeywords: result.strategist.atsKeywords,
          targetRole: confirmedRole || result.targetRole,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | {
            resume?: TailoredResumeData;
            ats?: TailorResult['ats'];
            removedUnverifiedSkills?: string[];
            trace?: TailorResult['trace'];
            error?: string;
          }
        | null;

      if (!response.ok || !data?.resume || !data?.ats) {
        setError(data?.error || 'Could not apply that tweak.');
        return;
      }

      setUndoSnapshot(snapshot);
      setTweakInput('');
      onResultChange({
        ...result,
        resume: data.resume,
        ats: data.ats,
        removedUnverifiedSkills: Array.from(
          new Set([
            ...result.removedUnverifiedSkills,
            ...(data.removedUnverifiedSkills ?? []),
          ]),
        ),
        trace: [...result.trace, ...(data.trace ?? [])],
      });
      onNotify(`Updated · ${data.ats.atsScorePct}% match`);
    } catch {
      setError('Network error while applying tweak.');
    } finally {
      setIsRefining(false);
    }
  };

  const handleInlineEditResume = (nextResume: TailoredResumeData) => {
    if (!result) return;
    onResultChange({
      ...result,
      resume: nextResume,
      ats: computeAtsEvaluation(result.strategist.atsKeywords, nextResume),
    });
  };

  const copyText = async (key: string, label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    onNotify(`Copied ${label}`);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1800);
  };

  // ---------------- HOME SCREEN — SINGLE CENTERED COMPOSER ----------------
  if (viewMode === 'composer' || !result) {
    const busy = phase !== 'idle';

    return (
      <div className="min-h-[calc(100vh-52px)] flex flex-col items-center justify-center px-4 pb-16 pt-6 print:hidden">
        <div className="w-full max-w-xl mx-auto">
          <div className="text-center mb-7">
            <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#18181B] leading-tight">
              Tailor a resume in seconds.
            </h1>
            <p className="mt-2 text-[13px] text-[#71717A]">
              Drop your resume once. Paste any job link, post, or screenshot.
            </p>
          </div>

          <form
            onSubmit={handleGenerate}
            onDragOver={(e) => {
              e.preventDefault();
              if (!busy) setIsDraggingComposer(true);
            }}
            onDragLeave={() => setIsDraggingComposer(false)}
            onDrop={handleComposerDrop}
            className={`relative rounded-2xl border bg-white transition-all shadow-[0_2px_8px_rgba(0,0,0,0.03),0_12px_32px_rgba(0,0,0,0.04)] ${
              isDraggingComposer
                ? 'border-[#18181B] ring-2 ring-[#18181B]/10'
                : 'border-[#E4E4E7]'
            }`}
          >
            <input
              ref={resumeInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              onChange={handleResumeFileChange}
              className="hidden"
            />
            <input
              ref={screenshotInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleScreenshotSelected}
              className="hidden"
            />

            <textarea
              rows={5}
              disabled={busy}
              value={jobInput}
              onChange={(e) => {
                setJobInput(e.target.value);
                if (error) setError(null);
              }}
              onPaste={handleJobPaste}
              placeholder="Paste a job URL, message, JD, or Ctrl+V a screenshot..."
              aria-label="Job URL, description, message, or screenshot"
              className="w-full bg-transparent px-5 pt-5 pb-3 text-[14px] text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none resize-none leading-relaxed disabled:opacity-60"
            />

            {screenshotFile && screenshotPreviewUrl && (
              <div className="mx-5 mb-3 flex items-center justify-between gap-2.5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={screenshotPreviewUrl}
                    alt="Attached job screenshot"
                    className="h-8 w-8 rounded-md object-cover border border-[#E4E4E7] shrink-0"
                  />
                  <span className="truncate text-[12px] text-[#18181B]">
                    {screenshotFile.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setScreenshotFile(null)}
                  aria-label="Remove screenshot"
                  className="rounded-md p-1 text-[#71717A] hover:bg-[#E4E4E7]/60 hover:text-[#18181B]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Bottom toolbar inside composer */}
            <div className="flex items-center justify-between gap-3 px-3.5 pb-3.5 pt-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="relative" ref={resumeMenuRef}>
                  <button
                    type="button"
                    disabled={isParsingResume}
                    onClick={() => {
                      if (!hasSavedResume && !resumeMenuOpen) {
                        setResumeMenuOpen(true);
                      } else {
                        setResumeMenuOpen((prev) => !prev);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors whitespace-nowrap disabled:opacity-60"
                  >
                    {isParsingResume ? (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin text-[#71717A]" />
                        <span>Reading…</span>
                      </>
                    ) : hasSavedResume ? (
                      <>
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
                        />
                        <span>{shortResumeChip(profile)}</span>
                      </>
                    ) : (
                      <>
                        <Paperclip className="h-3 w-3 text-[#71717A]" />
                        <span>Drop resume</span>
                      </>
                    )}
                  </button>

                  {resumeMenuOpen && (
                    <div className="absolute left-0 bottom-full mb-2 w-60 rounded-xl border border-[#E4E4E7] bg-white p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.08)] z-30">
                      <button
                        type="button"
                        onClick={() => {
                          setResumeMenuOpen(false);
                          resumeInputRef.current?.click();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
                      >
                        <Upload className="h-3.5 w-3.5 text-[#71717A]" />
                        {hasSavedResume ? 'Replace PDF / DOCX' : 'Upload PDF / DOCX / TXT'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResumeMenuOpen(false);
                          setShowResumePaste((prev) => !prev);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5 text-[#71717A]" />
                        Paste resume text
                      </button>
                      {hasSavedResume && (
                        <>
                          <div className="my-1 border-t border-[#E4E4E7]" />
                          <button
                            type="button"
                            onClick={() => {
                              setResumeMenuOpen(false);
                              onOpenProfile();
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[12px] text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
                          >
                            <span>Edit profile</span>
                            <span className="font-mono tabular-nums text-[11px]">
                              {profile.projects.length}p · {skillCount}s
                            </span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => screenshotInputRef.current?.click()}
                  title="Attach screenshot"
                  aria-label="Attach screenshot"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors disabled:opacity-50"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="submit"
                disabled={busy || isParsingResume}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] px-4 py-1.5 text-[13px] font-medium text-white hover:bg-[#27272A] disabled:bg-[#18181B]/70 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
              >
                {busy ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-white animate-pulse"
                    />
                    <span>Generating…</span>
                  </>
                ) : (
                  <>
                    <span>Generate</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>

            {showResumePaste && (
              <div className="border-t border-[#E4E4E7] px-4 py-3 bg-[#FAFAFA] rounded-b-2xl space-y-2">
                <textarea
                  rows={3}
                  value={resumePasteText}
                  onChange={(e) => setResumePasteText(e.target.value)}
                  placeholder="Paste your resume text here..."
                  className="w-full rounded-xl border border-[#E4E4E7] bg-white px-3 py-2 text-[12px] text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:outline-none resize-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowResumePaste(false)}
                    className="rounded-full px-3 py-1 text-[12px] text-[#71717A] hover:text-[#18181B]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isParsingResume || !resumePasteText.trim()}
                    onClick={() =>
                      void parseAndSaveResume({ text: resumePasteText })
                    }
                    className="rounded-full bg-[#18181B] px-3.5 py-1 text-[12px] font-medium text-white hover:bg-[#27272A] disabled:opacity-40"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}
          </form>

          {error && (
            <div
              role="alert"
              className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#E4E4E7] bg-white px-3.5 py-2.5 text-[12px] text-red-600"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <p className="truncate">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss error"
                className="text-[#71717A] hover:text-[#18181B] shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {result && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => onViewModeChange('result')}
                className="text-[12px] text-[#71717A] hover:text-[#18181B] transition-colors"
              >
                Return to last draft ({confirmedCompany || result.strategist.companyName}) →
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------------- RESULT SCREEN — FLOATING PAPER + SLIM DOCK ----------------
  const activeEmailMeta = opportunity?.emailCandidates.find(
    (c) => c.email.toLowerCase() === confirmedEmail.trim().toLowerCase(),
  );
  const linkedinSearchUrl =
    opportunity?.linkedinSearchUrl ||
    buildLinkedinSearchUrl(confirmedCompany || result.strategist.companyName);
  const gmailUrl = buildGmailComposeUrl({
    to: confirmedEmail,
    subject: result.resume.emailSubject,
    body: result.resume.emailBody,
  });
  const densityIndex = DENSITY_OPTIONS.indexOf(density);
  const alreadyLogged = loggedKeys.has(
    `${(confirmedCompany || result.strategist.companyName).toLowerCase()}||${(confirmedRole || result.targetRole).toLowerCase()}`,
  );

  const scaledSheetHeight = measurement
    ? Math.ceil(Math.max(A4_HEIGHT_PX, measurement.contentHeight) * paperScale)
    : Math.ceil(A4_HEIGHT_PX * paperScale);

  const updateBullet = (
    section: 'experience' | 'projects',
    entryIdx: number,
    bulletIdx: number,
    nextVal: string,
  ) => {
    const nextList = result.resume[section].map((entry, idx) =>
      idx === entryIdx
        ? {
            ...entry,
            bullets: entry.bullets.map((b, bi) =>
              bi === bulletIdx ? nextVal : b,
            ),
          }
        : entry,
    );
    handleInlineEditResume({ ...result.resume, [section]: nextList });
  };

  return (
    <div className="min-h-[calc(100vh-52px)] pb-28">
      {/* Subtle Result Top Strip */}
      <div className="mx-auto max-w-[1040px] px-4 sm:px-6 pt-2 pb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        {/* Top-left: <- New + quiet inline click-to-edit metadata */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 text-[13px]">
          <button
            type="button"
            onClick={() => onViewModeChange('composer')}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-medium text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            New
          </button>

          <span aria-hidden="true" className="text-[#D4D4D8]">
            /
          </span>

          {/* Company inline click-to-edit */}
          {editingMeta === 'company' ? (
            <input
              autoFocus
              type="text"
              value={confirmedCompany}
              onChange={(e) => setConfirmedCompany(e.target.value)}
              onBlur={() => setEditingMeta(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') setEditingMeta(null);
              }}
              aria-label="Company name"
              className="w-32 rounded-md border border-[#18181B] bg-white px-2 py-0.5 text-[13px] text-[#18181B] focus:outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingMeta('company')}
              title="Click to edit company"
              className="truncate max-w-[160px] rounded-md px-1.5 py-0.5 text-[13px] text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
            >
              {confirmedCompany || 'Company'}
            </button>
          )}

          <span aria-hidden="true" className="text-[#D4D4D8]">
            ·
          </span>

          {/* Role inline click-to-edit */}
          {editingMeta === 'role' ? (
            <input
              autoFocus
              type="text"
              value={confirmedRole}
              onChange={(e) => setConfirmedRole(e.target.value)}
              onBlur={() => setEditingMeta(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') setEditingMeta(null);
              }}
              aria-label="Target role"
              className="w-40 rounded-md border border-[#18181B] bg-white px-2 py-0.5 text-[13px] text-[#18181B] focus:outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingMeta('role')}
              title="Click to edit role"
              className="truncate max-w-[180px] rounded-md px-1.5 py-0.5 text-[13px] text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
            >
              {confirmedRole || 'Role'}
            </button>
          )}

          <span aria-hidden="true" className="text-[#D4D4D8]">
            ·
          </span>

          {/* Email inline click-to-edit */}
          {editingMeta === 'email' ? (
            <input
              autoFocus
              type="email"
              list="rf-email-list"
              value={confirmedEmail}
              onChange={(e) => setConfirmedEmail(e.target.value)}
              onBlur={() => setEditingMeta(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') setEditingMeta(null);
              }}
              placeholder="recruiter@company.com"
              aria-label="Recipient email"
              className="w-52 rounded-md border border-[#18181B] bg-white px-2 py-0.5 font-mono text-[12px] text-[#18181B] focus:outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingMeta('email')}
              title={activeEmailMeta?.label || 'Click to edit recipient email'}
              className="inline-flex items-center gap-1.5 truncate max-w-[220px] rounded-md px-1.5 py-0.5 font-mono text-[12px] text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
            >
              {activeEmailMeta?.tier === 'found' && (
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[#10B981] shrink-0"
                />
              )}
              <span className="truncate">
                {confirmedEmail || 'Add email'}
              </span>
            </button>
          )}
          <datalist id="rf-email-list">
            {(opportunity?.emailCandidates ?? []).map((cand) => (
              <option key={cand.email} value={cand.email}>
                {cand.label}
              </option>
            ))}
          </datalist>
        </div>

        {/* Top-right: ONE tiny match pill + Template toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              setTemplateId((prev) =>
                prev === 'classic-two-column'
                  ? 'ats-single-column'
                  : 'classic-two-column',
              )
            }
            title={`Switch template (current: ${
              templateId === 'classic-two-column'
                ? 'Classic 2-Col'
                : 'ATS 1-Col'
            })`}
            aria-label="Toggle resume template"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[12px] font-medium text-[#71717A] hover:text-[#18181B] hover:border-[#D4D4D8] transition-colors whitespace-nowrap"
          >
            {templateId === 'classic-two-column' ? (
              <>
                <Columns2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">2-Col</span>
              </>
            ) : (
              <>
                <LayoutList className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">1-Col</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setDetailsOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3 py-1 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors whitespace-nowrap tabular-nums"
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                result.ats.atsScorePct >= 75 ? 'bg-[#10B981]' : 'bg-[#71717A]'
              }`}
            />
            <span>{result.ats.atsScorePct}% Match · Details</span>
          </button>
        </div>
      </div>

      {/* Inline error (only if an action fails) */}
      {error && (
        <div
          role="alert"
          className="mx-auto max-w-[794px] px-4 mb-4 print:hidden"
        >
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E4E4E7] bg-white px-3.5 py-2 text-[12px] text-red-600">
            <span className="truncate">{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="text-[#71717A] hover:text-[#18181B]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Center: Floating A4 Paper */}
      <div
        ref={paperStageRef}
        className="w-full flex justify-center px-3 sm:px-6"
      >
        <div
          className="relative print:static print:!w-auto print:!h-auto"
          style={{
            width: `${Math.round(A4_WIDTH_PX * paperScale)}px`,
            height: `${scaledSheetHeight}px`,
          }}
        >
          <div
            className="origin-top-left print:!transform-none"
            style={{
              width: `${A4_WIDTH_PX}px`,
              transform: `scale(${paperScale})`,
            }}
          >
            <ResumeSheet
              profile={profile}
              resume={result.resume}
              templateId={templateId}
              accentColor={accentColor}
              density={density}
              onMeasure={handleMeasure}
            />
          </div>
        </div>
      </div>

      {/* Details Floating Popover Drawer */}
      {detailsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Match details and tools"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailsOpen(false);
          }}
          className="fixed inset-0 z-50 bg-[#18181B]/15 backdrop-blur-[1px] flex justify-end p-3 sm:p-4 print:hidden"
        >
          <div
            ref={detailsDrawerRef}
            className="w-full max-w-sm h-full max-h-[calc(100vh-32px)] rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_16px_48px_rgba(0,0,0,0.12)] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4E4E7]">
              <div>
                <p className="text-[14px] font-semibold text-[#18181B] tabular-nums">
                  {result.ats.atsScorePct}% ATS Match
                </p>
                <p className="text-[12px] text-[#71717A]">
                  {result.strategist.recommendedAngle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailsOpen(false)}
                aria-label="Close details"
                className="rounded-lg p-1 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#E4E4E7] text-[12px]">
              {/* Keywords */}
              <div className="p-5 space-y-3">
                <div>
                  <p className="font-medium text-[#18181B] mb-1.5">
                    Matched ({result.ats.matchedKeywords.length})
                  </p>
                  <p className="text-[#71717A] leading-relaxed">
                    {result.ats.matchedKeywords.length > 0
                      ? result.ats.matchedKeywords.join(' · ')
                      : 'None directly matched yet.'}
                  </p>
                </div>
                <div>
                  <p className="font-medium text-[#18181B] mb-1.5">
                    Missing ({result.ats.missingKeywords.length})
                  </p>
                  <p className="text-[#71717A] leading-relaxed">
                    {result.ats.missingKeywords.length > 0
                      ? result.ats.missingKeywords.join(' · ')
                      : 'All target keywords covered.'}
                  </p>
                </div>
              </div>

              {/* Project Selection Reasoning */}
              {result.resume.reasoningBullets.length > 0 && (
                <div className="p-5 space-y-2">
                  <p className="font-medium text-[#18181B]">
                    Why these projects
                  </p>
                  <ul className="space-y-1.5 list-disc pl-4 text-[#71717A] leading-relaxed">
                    {result.resume.reasoningBullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Recruiter Contact & Email Draft */}
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-[#18181B]">Outreach details</p>
                  <a
                    href={linkedinSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#18181B] hover:underline underline-offset-2"
                  >
                    <Search className="h-3 w-3 text-[#71717A]" />
                    Find on LinkedIn
                  </a>
                </div>

                {opportunity && opportunity.emailCandidates.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] text-[#71717A]">
                      {activeEmailMeta?.label || 'Suggested emails'}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {opportunity.emailCandidates.map((cand) => (
                        <button
                          key={cand.email}
                          type="button"
                          onClick={() => setConfirmedEmail(cand.email)}
                          className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] transition-colors ${
                            confirmedEmail === cand.email
                              ? 'border-[#18181B] bg-[#18181B] text-white'
                              : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#71717A] hover:text-[#18181B]'
                          }`}
                        >
                          {cand.email}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#18181B] truncate">
                      {result.resume.emailSubject}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          'email',
                          'email',
                          `To: ${confirmedEmail}\nSubject: ${result.resume.emailSubject}\n\n${result.resume.emailBody}`,
                        )
                      }
                      className="text-[#71717A] hover:text-[#18181B] shrink-0"
                      aria-label="Copy email draft"
                    >
                      {copiedKey === 'email' ? (
                        <Check className="h-3.5 w-3.5 text-[#10B981]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#71717A] whitespace-pre-wrap leading-relaxed">
                    {result.resume.emailBody}
                  </p>
                </div>
                <p className="text-[11px] text-[#71717A]">
                  Attach the downloaded PDF, review, and hit Send.
                </p>
              </div>

              {/* Layout & Fit */}
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-[#18181B]">Page layout</p>
                  {measurement && (
                    <span className="font-mono tabular-nums text-[11px] text-[#71717A]">
                      {measurement.status === 'overflow'
                        ? `+${measurement.overflowPx}px overflow`
                        : `${measurement.fillPct}% filled`}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#71717A]">
                    {DENSITY_PRESETS[density].label}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={2}
                    step={1}
                    value={densityIndex}
                    onChange={(e) =>
                      setDensity(DENSITY_OPTIONS[Number(e.target.value)])
                    }
                    aria-label="Resume density"
                    className="w-28 accent-[#18181B] cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(Object.keys(ACCENT_COLORS) as AccentColorId[]).map((key) => {
                      const swatch = ACCENT_COLORS[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          title={swatch.label}
                          aria-label={swatch.label}
                          onClick={() => setAccentColor(key)}
                          className={`h-4 w-4 rounded-full border ${
                            accentColor === key
                              ? 'ring-2 ring-offset-1 ring-[#18181B] border-white'
                              : 'border-[#D4D4D8]'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isFitting !== null}
                      onClick={() =>
                        void handleFitRequest('trim', result, measurement)
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] px-2.5 py-1 text-[11px] font-medium text-[#18181B] hover:bg-[#F4F4F5] disabled:opacity-50"
                    >
                      {isFitting === 'trim' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Minimize2 className="h-3 w-3 text-[#71717A]" />
                      )}
                      Trim
                    </button>
                    <button
                      type="button"
                      disabled={isFitting !== null}
                      onClick={() =>
                        void handleFitRequest('balance', result, measurement)
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] px-2.5 py-1 text-[11px] font-medium text-[#18181B] hover:bg-[#F4F4F5] disabled:opacity-50"
                    >
                      {isFitting === 'balance' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Maximize2 className="h-3 w-3 text-[#71717A]" />
                      )}
                      Balance
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Edit Text */}
              <div>
                <button
                  type="button"
                  onClick={() => setQuickEditOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between px-5 py-3.5 text-left font-medium text-[#18181B] hover:bg-[#FAFAFA]"
                >
                  <span>Quick edit bullets</span>
                  {quickEditOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 text-[#71717A]" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-[#71717A]" />
                  )}
                </button>
                {quickEditOpen && (
                  <div className="px-5 pb-4 space-y-3">
                    <textarea
                      rows={2}
                      value={result.resume.summary}
                      onChange={(e) =>
                        handleInlineEditResume({
                          ...result.resume,
                          summary: e.target.value,
                        })
                      }
                      aria-label="Edit summary"
                      className="w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-2 text-[11px] text-[#18181B] focus:bg-white focus:border-[#18181B] focus:outline-none"
                    />
                    {result.resume.experience.map((exp, idx) => (
                      <div key={exp.id} className="space-y-1.5">
                        <p className="font-medium text-[#18181B] text-[11px]">
                          {exp.title}
                        </p>
                        {exp.bullets.map((b, bi) => (
                          <textarea
                            key={bi}
                            rows={2}
                            value={b}
                            onChange={(e) =>
                              updateBullet('experience', idx, bi, e.target.value)
                            }
                            className="w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-2 text-[11px] text-[#18181B] focus:bg-white focus:border-[#18181B] focus:outline-none"
                          />
                        ))}
                      </div>
                    ))}
                    {result.resume.projects.map((proj, idx) => (
                      <div key={proj.id} className="space-y-1.5">
                        <p className="font-medium text-[#18181B] text-[11px]">
                          {proj.name}
                        </p>
                        {proj.bullets.map((b, bi) => (
                          <textarea
                            key={bi}
                            rows={2}
                            value={b}
                            onChange={(e) =>
                              updateBullet('projects', idx, bi, e.target.value)
                            }
                            className="w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-2 text-[11px] text-[#18181B] focus:bg-white focus:border-[#18181B] focus:outline-none"
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Agent Trace */}
              <div>
                <button
                  type="button"
                  onClick={() => setTraceOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between px-5 py-3.5 text-left font-medium text-[#18181B] hover:bg-[#FAFAFA]"
                >
                  <span>Agent trace ({result.trace.length})</span>
                  {traceOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 text-[#71717A]" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-[#71717A]" />
                  )}
                </button>
                {traceOpen && (
                  <ol className="px-5 pb-4 space-y-2.5">
                    {result.trace.map((entry, idx) => (
                      <li key={idx} className="text-[11px] space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#18181B]">
                            {entry.step} · {entry.label}
                          </span>
                          <span className="font-mono tabular-nums text-[#71717A]">
                            {entry.durationMs > 0
                              ? `${(entry.durationMs / 1000).toFixed(1)}s`
                              : '—'}
                          </span>
                        </div>
                        <p className="text-[#71717A] leading-relaxed">
                          {entry.detail}
                        </p>
                      </li>
                    ))}
                    {result.removedUnverifiedSkills.length > 0 && (
                      <li className="pt-2 border-t border-[#E4E4E7] text-[11px] text-[#71717A]">
                        Filtered unverified skills:{' '}
                        {result.removedUnverifiedSkills.join(', ')}
                      </li>
                    )}
                  </ol>
                )}
              </div>
            </div>

            {/* Footer: Download .tex */}
            <div className="p-4 border-t border-[#E4E4E7] bg-[#FAFAFA] flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  const tex = generateResumeLatex(
                    profile,
                    result.resume,
                    confirmedCompany || result.strategist.companyName,
                  );
                  downloadLatexFile(
                    tex,
                    confirmedCompany || result.strategist.companyName,
                  );
                  onNotify('Downloaded .tex file');
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-4 py-2 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
              >
                <Download className="h-3.5 w-3.5 text-[#71717A]" />
                Download .tex
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Bottom Action Dock (+ Tweak Bar directly above) */}
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 print:hidden px-3 w-full max-w-md pointer-events-none">
        {tweakOpen && (
          <form
            onSubmit={handleSubmitTweak}
            className="pointer-events-auto flex w-full items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white/95 backdrop-blur-md pl-4 pr-1.5 py-1.5 shadow-[0_6px_24px_rgba(0,0,0,0.08)]"
          >
            <input
              ref={tweakInputRef}
              type="text"
              disabled={isRefining}
              value={tweakInput}
              onChange={(e) => setTweakInput(e.target.value)}
              placeholder="Tweak with AI… (e.g. shorten summary)"
              className="flex-1 bg-transparent text-[13px] text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none min-w-0"
            />
            {undoSnapshot && (
              <button
                type="button"
                title="Undo last tweak"
                aria-label="Undo last tweak"
                onClick={() => {
                  onResultChange(undoSnapshot);
                  setUndoSnapshot(null);
                  onNotify('Undid tweak');
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="submit"
              disabled={isRefining || !tweakInput.trim()}
              aria-label="Apply tweak"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#18181B] text-white hover:bg-[#27272A] disabled:opacity-40 shrink-0"
            >
              {isRefining ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ArrowUp className="h-3.5 w-3.5" />
              )}
            </button>
          </form>
        )}

        <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-[#E4E4E7] bg-white/85 backdrop-blur-md p-1.5 shadow-[0_6px_28px_rgba(0,0,0,0.09)]">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#27272A] transition-colors whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>PDF</span>
          </button>

          <a
            href={gmailUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors whitespace-nowrap"
          >
            <Mail className="h-3.5 w-3.5 text-[#71717A]" />
            <span>Gmail</span>
            <ExternalLink className="h-2.5 w-2.5 text-[#A1A1AA]" />
          </a>

          <button
            type="button"
            onClick={() => copyText('dm', 'DM', result.resume.linkedinDm)}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors whitespace-nowrap"
          >
            {copiedKey === 'dm' ? (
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

          <button
            type="button"
            onClick={() => setTweakOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
              tweakOpen
                ? 'bg-[#F4F4F5] text-[#18181B]'
                : 'text-[#18181B] hover:bg-[#F4F4F5]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#71717A]" />
            <span>Tweak</span>
          </button>

          <span
            aria-hidden="true"
            className="mx-0.5 h-4 w-px bg-[#E4E4E7]"
          />

          <button
            type="button"
            title={alreadyLogged ? 'Saved to History' : 'Save to History'}
            aria-label={alreadyLogged ? 'Saved to History' : 'Save to History'}
            onClick={() =>
              onLogApplication({
                companyName: confirmedCompany || result.strategist.companyName,
                companyUrl: opportunity?.companyUrl || result.companyUrl,
                roleTitle: confirmedRole || result.targetRole,
                template:
                  templateId === 'classic-two-column'
                    ? 'Classic 2-Column'
                    : 'ATS Single-Column',
                atsScorePct: result.ats.atsScorePct,
                recipientEmail: confirmedEmail,
              })
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors shrink-0"
          >
            {alreadyLogged ? (
              <Check className="h-3.5 w-3.5 text-[#10B981]" />
            ) : (
              <Bookmark className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Maximize2,
  Minimize2,
  Printer,
  Wand2,
  X,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { type ByokSettings, getGeminiRequestHeaders } from '../lib/byok';
import { computeAtsEvaluation } from '../lib/tailorCritic';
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
import { AtsMatchCard } from './AtsMatchCard';
import { OutreachCard } from './OutreachCard';
import { ResumeSheet } from './ResumeSheet';
import { TweakBar } from './TweakBar';

interface WorkspaceViewProps {
  profile: MasterProfile;
  result: TailorResult | null;
  byokSettings: ByokSettings;
  loggedKeys: Set<string>;
  onResultChange: (next: TailorResult | null) => void;
  onLogApplication: (entry: {
    companyName: string;
    companyUrl: string;
    roleTitle: string;
    template: string;
    atsScorePct: number;
  }) => void;
  onGoToData: () => void;
  onNotify: (message: string) => void;
}

const DENSITY_OPTIONS: DensityMode[] = ['compact', 'balanced', 'spacious'];

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50 disabled:text-slate-500';

export function WorkspaceView({
  profile,
  result,
  byokSettings,
  loggedKeys,
  onResultChange,
  onLogApplication,
  onGoToData,
  onNotify,
}: WorkspaceViewProps) {
  const [companyUrl, setCompanyUrl] = useState(result?.companyUrl ?? '');
  const [targetRole, setTargetRole] = useState(result?.targetRole ?? '');
  const [optionalHook, setOptionalHook] = useState('');
  const [companyNotesFallback, setCompanyNotesFallback] = useState('');
  const [showNotesField, setShowNotesField] = useState(false);

  const [templateId, setTemplateId] = useState<TemplateId>('classic-two-column');
  const [accentColor, setAccentColor] = useState<AccentColorId>('black');
  const [density, setDensity] = useState<DensityMode>('balanced');

  const [isGenerating, setIsGenerating] = useState(false);
  const [isFitting, setIsFitting] = useState<'trim' | 'balance' | null>(null);
  const [isRefining, setIsRefining] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<TailorResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsNotesPrompt, setNeedsNotesPrompt] = useState(false);

  const [measurement, setMeasurement] = useState<PageMeasurement | null>(null);
  const autoTrimmedRunRef = useRef<string | null>(null);
  const previewTopRef = useRef<HTMLDivElement>(null);

  const hasEnoughProfileData =
    profile.projects.length > 0 || profile.experience.length > 0;
  const skillCount = countTotalSkills(profile.skills);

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
              resume?: TailorResult['resume'];
              ats?: TailorResult['ats'];
              removedUnverifiedSkills?: string[];
              trace?: TailorResult['trace'];
              error?: string;
            }
          | null;

        if (!response.ok || !data?.resume || !data?.ats) {
          setError(data?.error || 'Could not re-fit the resume right now.');
          return;
        }

        const mergedRemoved = Array.from(
          new Set([
            ...currentResult.removedUnverifiedSkills,
            ...(data.removedUnverifiedSkills ?? []),
          ]),
        );

        onResultChange({
          ...currentResult,
          resume: data.resume,
          ats: data.ats,
          removedUnverifiedSkills: mergedRemoved,
          trace: [...currentResult.trace, ...(data.trace ?? [])],
        });

        onNotify(
          isAuto
            ? 'Auto-trimmed initial overflow to fit 1 page'
            : mode === 'trim'
              ? 'Trimmed copy to fit 1 A4 page'
              : 'Balanced density using your profile facts',
        );
      } catch {
        setError('Network error while adjusting page fit. Please try again.');
      } finally {
        setIsFitting(null);
      }
    },
    [byokSettings, isFitting, onNotify, onResultChange, profile],
  );

  const handleApplyTweak = async (instruction: string): Promise<boolean> => {
    if (!result || isRefining) return false;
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
          targetRole: result.targetRole,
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
        setError(data?.error || 'Could not apply that tweak right now.');
        return false;
      }

      setUndoSnapshot(snapshot);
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
      onNotify(`Applied tweak · ATS match: ${data.ats.atsScorePct}%`);
      return true;
    } catch {
      setError('Network error while applying tweak. Please try again.');
      return false;
    } finally {
      setIsRefining(false);
    }
  };

  const handleUndoTweak = () => {
    if (!undoSnapshot) return;
    onResultChange(undoSnapshot);
    setUndoSnapshot(null);
    onNotify('Undid last tweak');
  };

  const handleInlineEditResume = (nextResume: TailoredResumeData) => {
    if (!result) return;
    const nextAts = computeAtsEvaluation(
      result.strategist.atsKeywords,
      nextResume,
    );
    onResultChange({
      ...result,
      resume: nextResume,
      ats: nextAts,
    });
  };

  // Automatic 1-pass trim immediately after generation if initial render overflows 1 page
  useEffect(() => {
    if (!result || !measurement || isGenerating || isFitting) return;
    if (measurement.status !== 'overflow') return;
    if (autoTrimmedRunRef.current === result.createdAt) return;

    autoTrimmedRunRef.current = result.createdAt;
    void handleFitRequest('trim', result, measurement, true);
  }, [result, measurement, isGenerating, isFitting, handleFitRequest]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isGenerating) return;

    if (!targetRole.trim()) {
      setError('Please enter a Target Role.');
      return;
    }
    if (!companyUrl.trim() && !companyNotesFallback.trim()) {
      setError(
        'Enter a target company URL or paste 2–3 lines from the company About page.',
      );
      setShowNotesField(true);
      setNeedsNotesPrompt(true);
      return;
    }

    setIsGenerating(true);
    setError(null);
    setNeedsNotesPrompt(false);

    try {
      const response = await fetch('/api/tailor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getGeminiRequestHeaders(byokSettings),
        },
        body: JSON.stringify({
          masterProfile: profile,
          companyUrl: companyUrl.trim(),
          companyNotesFallback: companyNotesFallback.trim(),
          targetRole: targetRole.trim(),
          optionalHook: optionalHook.trim(),
          templateId,
          accentColor,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | (TailorResult & { error?: string })
        | null;

      if (!response.ok) {
        const message =
          data?.error || 'Could not generate tailored resume right now.';
        setError(message);
        if (response.status === 422) {
          setShowNotesField(true);
          setNeedsNotesPrompt(true);
        }
        return;
      }

      if (data && data.resume && data.strategist) {
        autoTrimmedRunRef.current = null;
        setUndoSnapshot(null);
        setMeasurement(null);
        onResultChange(data);
        onNotify(
          `Tailored for ${data.strategist.companyName} (${data.ats.atsScorePct}% ATS match)`,
        );
        window.setTimeout(() => {
          previewTopRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }, 80);
      }
    } catch {
      setError('Network error while connecting to the tailoring agent.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadPdf = () => {
    window.print();
  };

  const densityIndex = DENSITY_OPTIONS.indexOf(density);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Strategist &rarr; Writer &rarr; Critic loop generates a grounded 1-page ATS resume and cold-outreach draft.
          </p>
        </div>
        {hasEnoughProfileData && (
          <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
            Bank: {profile.projects.length} projects · {profile.experience.length} roles · {skillCount} skills
          </span>
        )}
      </div>

      {/* Empty-profile guard */}
      {!hasEnoughProfileData ? (
        <section className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            Add your career data first
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 leading-relaxed">
            The tailoring agent never invents projects or roles. Import your resume or add at least one project or experience entry in <strong>Your Data</strong> to unlock tailoring.
          </p>
          <button
            type="button"
            onClick={onGoToData}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
          >
            Go to Your Data
            <ArrowRight className="h-4 w-4" />
          </button>
        </section>
      ) : (
        <>
          {/* Input Form Card */}
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="ws-target-role"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Target Role *
                </label>
                <input
                  id="ws-target-role"
                  type="text"
                  required
                  disabled={isGenerating}
                  value={targetRole}
                  onChange={(e) => {
                    setTargetRole(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g., Data Analyst, Product Analyst, Full-Stack Engineer"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="ws-company-url"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Target Company URL
                </label>
                <input
                  id="ws-company-url"
                  type="text"
                  disabled={isGenerating}
                  value={companyUrl}
                  onChange={(e) => {
                    setCompanyUrl(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="https://company.com"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="ws-optional-hook"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Optional Outreach Hook
              </label>
              <input
                id="ws-optional-hook"
                type="text"
                disabled={isGenerating}
                value={optionalHook}
                onChange={(e) => setOptionalHook(e.target.value)}
                placeholder="Optional angle, referral note, or recent launch to mention in your cold email"
                className={inputClass}
              />
            </div>

            {/* Collapsible fallback company notes */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowNotesField((prev) => !prev)}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors"
              >
                {showNotesField
                  ? 'Hide company notes fallback'
                  : '+ Add company notes fallback (if URL is blocked or you have a JD)'}
              </button>

              {showNotesField && (
                <div>
                  <label
                    htmlFor="ws-company-notes"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Company About / Job Description Notes
                  </label>
                  <textarea
                    id="ws-company-notes"
                    rows={3}
                    disabled={isGenerating}
                    value={companyNotesFallback}
                    onChange={(e) => {
                      setCompanyNotesFallback(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Paste 2–3 lines from the company's About page or key job description bullets..."
                    className={`${inputClass} resize-y ${
                      needsNotesPrompt ? 'border-amber-400 ring-2 ring-amber-200' : ''
                    }`}
                  />
                </div>
              )}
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

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
              <p className="text-xs text-slate-500">
                Strict priority: factual grounding &amp; 1-page A4 compliance always beat keyword stuffing.
              </p>
              <button
                type="submit"
                disabled={isGenerating}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:bg-indigo-400 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Running 3-step agent...
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4" />
                    {result ? 'Regenerate Resume' : 'Tailor Resume & Outreach'}
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Results Area */}
          {result && (
            <div ref={previewTopRef} className="space-y-6 pt-1">
              {/* ATS Match Card above preview */}
              <AtsMatchCard
                strategist={result.strategist}
                ats={result.ats}
                reasoningBullets={result.resume.reasoningBullets}
                removedUnverifiedSkills={result.removedUnverifiedSkills}
                trace={result.trace}
              />

              {/* Template, Accent, Density, Page-Fit & Print Controls */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  {/* Template Selector */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div
                      role="group"
                      aria-label="Resume template"
                      className="inline-flex items-center rounded-lg bg-slate-100 p-1"
                    >
                      <button
                        type="button"
                        onClick={() => setTemplateId('classic-two-column')}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          templateId === 'classic-two-column'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Classic 2-Column
                      </button>
                      <button
                        type="button"
                        onClick={() => setTemplateId('ats-single-column')}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          templateId === 'ats-single-column'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        ATS Single-Column
                      </button>
                    </div>

                    {/* Accent Color Selector */}
                    <div className="inline-flex items-center gap-1.5" role="group" aria-label="Accent color">
                      {(Object.keys(ACCENT_COLORS) as AccentColorId[]).map(
                        (colorKey) => {
                          const swatch = ACCENT_COLORS[colorKey];
                          const active = accentColor === colorKey;
                          return (
                            <button
                              key={colorKey}
                              type="button"
                              title={swatch.label}
                              aria-label={swatch.label}
                              aria-pressed={active}
                              onClick={() => setAccentColor(colorKey)}
                              className={`h-6 w-6 rounded-full border transition-transform ${
                                active
                                  ? 'ring-2 ring-offset-2 ring-indigo-500 border-white scale-105'
                                  : 'border-slate-300 hover:scale-105'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          );
                        },
                      )}
                    </div>
                  </div>

                  {/* Density Slider + Print CTA */}
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-2.5">
                      <label
                        htmlFor="ws-density-slider"
                        className="text-xs font-medium text-slate-600 whitespace-nowrap"
                      >
                        {DENSITY_PRESETS[density].label}
                      </label>
                      <input
                        id="ws-density-slider"
                        type="range"
                        min={0}
                        max={2}
                        step={1}
                        value={densityIndex}
                        onChange={(e) =>
                          setDensity(DENSITY_OPTIONS[Number(e.target.value)])
                        }
                        aria-label="Resume density"
                        className="w-24 accent-indigo-600 cursor-pointer"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Download 1-Page PDF
                    </button>
                  </div>
                </div>

                {/* Live 1-Page Height Bar + Auto-Trim / Auto-Balance */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {measurement ? (
                      measurement.status === 'overflow' ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-mono font-medium tabular-nums text-rose-700">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          Overflow! (+{measurement.overflowPx} px)
                        </span>
                      ) : measurement.status === 'underfilled' ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-mono font-medium tabular-nums text-amber-800">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          Underfilled ({measurement.fillPct}%)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-mono font-medium tabular-nums text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          1 Page · {measurement.fillPct}% filled
                        </span>
                      )
                    ) : (
                      <span className="text-xs text-slate-500">
                        Measuring A4 page height...
                      </span>
                    )}
                    <span className="text-xs text-slate-400">
                      Target: 90–95% of A4 (1122px)
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isFitting !== null}
                      onClick={() =>
                        void handleFitRequest('trim', result, measurement)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      {isFitting === 'trim' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Minimize2 className="h-3.5 w-3.5 text-slate-500" />
                      )}
                      Auto-Trim to 1 Page
                    </button>
                    <button
                      type="button"
                      disabled={isFitting !== null}
                      onClick={() =>
                        void handleFitRequest('balance', result, measurement)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      {isFitting === 'balance' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5 text-slate-500" />
                      )}
                      Auto-Balance Density
                    </button>
                  </div>
                </div>
              </div>

              {/* A4 Printable Preview Wrapper */}
              <div className="overflow-x-auto pb-2">
                <ResumeSheet
                  profile={profile}
                  resume={result.resume}
                  templateId={templateId}
                  accentColor={accentColor}
                  density={density}
                  onMeasure={handleMeasure}
                />
              </div>

              {/* Post-generation Tweak with AI + Quick Edit / LaTeX export */}
              <TweakBar
                profile={profile}
                companyName={result.strategist.companyName}
                resume={result.resume}
                isRefining={isRefining}
                canUndo={undoSnapshot !== null}
                onApplyTweak={handleApplyTweak}
                onUndo={handleUndoTweak}
                onInlineEditResume={handleInlineEditResume}
                onNotify={onNotify}
              />

              {/* Founder-Ready Cold Email & LinkedIn DM */}
              <OutreachCard
                companyName={result.strategist.companyName}
                outreachHook={result.strategist.outreachHook}
                emailSubject={result.resume.emailSubject}
                emailBody={result.resume.emailBody}
                linkedinDm={result.resume.linkedinDm}
                alreadyLogged={loggedKeys.has(
                  `${result.strategist.companyName.toLowerCase()}||${result.targetRole.toLowerCase()}`,
                )}
                onPrintPdf={handleDownloadPdf}
                onLogApplication={() =>
                  onLogApplication({
                    companyName: result.strategist.companyName,
                    companyUrl: result.companyUrl,
                    roleTitle: result.targetRole,
                    template:
                      templateId === 'classic-two-column'
                        ? 'Classic 2-Column'
                        : 'ATS Single-Column',
                    atsScorePct: result.ats.atsScorePct,
                  })
                }
                onNotify={onNotify}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

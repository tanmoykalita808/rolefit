import {
  ChevronDown,
  ChevronRight,
  Download,
  Loader2,
  RotateCcw,
  Send,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { downloadLatexFile, generateResumeLatex } from '../lib/latexExport';
import type { MasterProfile } from '../types/profile';
import type { TailoredResumeData } from '../types/tailor';

interface TweakBarProps {
  profile: MasterProfile;
  companyName: string;
  resume: TailoredResumeData;
  isRefining: boolean;
  canUndo: boolean;
  onApplyTweak: (instruction: string) => Promise<boolean>;
  onUndo: () => void;
  onInlineEditResume: (next: TailoredResumeData) => void;
  onNotify: (message: string) => void;
}

export function TweakBar({
  profile,
  companyName,
  resume,
  isRefining,
  canUndo,
  onApplyTweak,
  onUndo,
  onInlineEditResume,
  onNotify,
}: TweakBarProps) {
  const [instruction, setInstruction] = useState('');
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = instruction.trim();
    if (!clean || isRefining) return;
    const ok = await onApplyTweak(clean);
    if (ok) {
      setInstruction('');
    }
  };

  const handleDownloadTex = () => {
    const tex = generateResumeLatex(profile, resume, companyName);
    downloadLatexFile(tex, companyName);
    onNotify('Downloaded Overleaf-ready LaTeX (.tex)');
  };

  const updateExperienceBullet = (
    expIndex: number,
    bulletIndex: number,
    value: string,
  ) => {
    const nextExp = resume.experience.map((exp, i) =>
      i === expIndex
        ? {
            ...exp,
            bullets: exp.bullets.map((b, bi) => (bi === bulletIndex ? value : b)),
          }
        : exp,
    );
    onInlineEditResume({ ...resume, experience: nextExp });
  };

  const updateProjectBullet = (
    projIndex: number,
    bulletIndex: number,
    value: string,
  ) => {
    const nextProj = resume.projects.map((proj, i) =>
      i === projIndex
        ? {
            ...proj,
            bullets: proj.bullets.map((b, bi) => (bi === bulletIndex ? value : b)),
          }
        : proj,
    );
    onInlineEditResume({ ...resume, projects: nextProj });
  };

  return (
    <section
      aria-label="Tweak with AI"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      <form
        onSubmit={handleSubmit}
        className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-4"
      >
        <input
          type="text"
          disabled={isRefining}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="Want a change? e.g., 'Swap project 3 for Groww Lakshya' or 'Shorten summary to 2 lines'"
          aria-label="Tweak instruction"
          className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
        />

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="submit"
            disabled={isRefining || !instruction.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            {isRefining ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Applying...
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                Apply Tweak
              </>
            )}
          </button>

          {canUndo && (
            <button
              type="button"
              disabled={isRefining}
              onClick={onUndo}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
              Undo Last Tweak
            </button>
          )}
        </div>
      </form>

      {/* Collapsible Advanced: Quick Edit Text / Download .tex */}
      <div className="border-t border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50/50">
          <button
            type="button"
            onClick={() => setAdvancedOpen((prev) => !prev)}
            aria-expanded={advancedOpen}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            {advancedOpen ? (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            )}
            Advanced: Quick Edit Text / Download .tex
          </button>

          <button
            type="button"
            onClick={handleDownloadTex}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Download className="h-3 w-3 text-slate-500" />
            Download LaTeX (.tex)
          </button>
        </div>

        {advancedOpen && (
          <div className="border-t border-slate-100 p-4 space-y-4 max-h-96 overflow-y-auto">
            <p className="text-xs text-slate-500">
              Edit headline, summary, or bullets directly. Use <span className="font-mono text-slate-700">**text**</span> to keep bold emphasis; live preview &amp; 1-page fill update immediately.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Headline
                </label>
                <input
                  type="text"
                  value={resume.headline}
                  onChange={(e) =>
                    onInlineEditResume({ ...resume, headline: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Summary
                </label>
                <textarea
                  rows={2}
                  value={resume.summary}
                  onChange={(e) =>
                    onInlineEditResume({ ...resume, summary: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-y"
                />
              </div>
            </div>

            {resume.experience.length > 0 && (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-700">
                  Experience bullets
                </p>
                {resume.experience.map((exp, expIdx) => (
                  <div key={exp.id} className="space-y-1.5">
                    <p className="text-xs font-medium text-slate-800">
                      {exp.title} · {exp.organization}
                    </p>
                    {exp.bullets.map((bullet, bIdx) => (
                      <textarea
                        key={bIdx}
                        rows={2}
                        value={bullet}
                        onChange={(e) =>
                          updateExperienceBullet(expIdx, bIdx, e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-y"
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}

            {resume.projects.length > 0 && (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-700">
                  Project bullets
                </p>
                {resume.projects.map((proj, pIdx) => (
                  <div key={proj.id} className="space-y-1.5">
                    <p className="text-xs font-medium text-slate-800">
                      {pIdx + 1}. {proj.name}
                    </p>
                    {proj.bullets.map((bullet, bIdx) => (
                      <textarea
                        key={bIdx}
                        rows={2}
                        value={bullet}
                        onChange={(e) =>
                          updateProjectBullet(pIdx, bIdx, e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-y"
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

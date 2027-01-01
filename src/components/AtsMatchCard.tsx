import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import type {
  AgentTraceStep,
  AtsEvaluation,
  StrategistOutput,
} from '../types/tailor';

interface AtsMatchCardProps {
  strategist: StrategistOutput;
  ats: AtsEvaluation;
  reasoningBullets: string[];
  removedUnverifiedSkills: string[];
  trace: AgentTraceStep[];
}

export function AtsMatchCard({
  strategist,
  ats,
  reasoningBullets,
  removedUnverifiedSkills,
  trace,
}: AtsMatchCardProps) {
  const [traceOpen, setTraceOpen] = useState(false);

  const scoreTone =
    ats.atsScorePct >= 75
      ? 'text-emerald-700'
      : ats.atsScorePct >= 60
        ? 'text-indigo-700'
        : 'text-amber-700';

  return (
    <section
      aria-label="ATS Match Analysis"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      {/* Header row: Company Summary + Angle + ATS Score */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 px-6 py-5 border-b border-slate-100">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h2 className="text-base font-semibold text-slate-900">
              {strategist.companyName}
            </h2>
            <span className="text-xs text-slate-500">
              · Angle: <span className="font-medium text-slate-800">{strategist.recommendedAngle}</span>
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
            {strategist.companySummary}
          </p>
        </div>

        <div className="flex items-center md:flex-col md:items-end gap-2 shrink-0">
          <div className="flex items-baseline gap-1.5">
            <span className={`text-3xl font-mono font-semibold tabular-nums leading-none ${scoreTone}`}>
              {ats.atsScorePct}%
            </span>
            <span className="text-xs text-slate-500 font-medium">
              ATS match
            </span>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {ats.matchedKeywords.length}/{ats.matchedKeywords.length + ats.missingKeywords.length} keywords matched
          </span>
        </div>
      </div>

      {/* Keywords */}
      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
        <div className="px-6 py-4 space-y-2.5">
          <p className="text-xs font-semibold text-slate-700">
            Matched keywords ({ats.matchedKeywords.length})
          </p>
          {ats.matchedKeywords.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {ats.matchedKeywords.map((kw) => (
                <span
                  key={kw}
                  className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800"
                >
                  {kw}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No direct keyword matches yet.</p>
          )}
        </div>

        <div className="px-6 py-4 space-y-2.5">
          <p className="text-xs font-semibold text-slate-700">
            Missing keywords ({ats.missingKeywords.length})
          </p>
          {ats.missingKeywords.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {ats.missingKeywords.map((kw) => (
                <span
                  key={kw}
                  className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500"
                >
                  {kw}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-emerald-700">
              All extracted target keywords matched naturally.
            </p>
          )}
        </div>
      </div>

      {/* Project-Selection Reasoning */}
      {reasoningBullets.length > 0 && (
        <div className="border-t border-slate-100 px-6 py-4 bg-slate-50/40">
          <p className="text-xs font-semibold text-slate-700 mb-2">
            Why these projects were selected &amp; ordered
          </p>
          <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4 leading-relaxed">
            {reasoningBullets.map((line, idx) => (
              <li key={idx}>{line}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Unverified skills safeguard notice */}
      {removedUnverifiedSkills.length > 0 && (
        <div className="border-t border-amber-100 bg-amber-50/60 px-6 py-3 flex items-start gap-2 text-xs text-amber-900">
          <ShieldCheck className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <p>
            Deterministic Critic removed {removedUnverifiedSkills.length} unverified skill
            {removedUnverifiedSkills.length === 1 ? '' : 's'} not found in your saved profile:{' '}
            <span className="font-medium">{removedUnverifiedSkills.join(', ')}</span>.
          </p>
        </div>
      )}

      {/* Collapsible Agent Trace Log */}
      <div className="border-t border-slate-200">
        <button
          type="button"
          onClick={() => setTraceOpen((prev) => !prev)}
          aria-expanded={traceOpen}
          className="flex w-full items-center justify-between gap-3 px-6 py-3 text-left text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            {traceOpen ? (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            )}
            Agent Trace ({trace.length} step{trace.length === 1 ? '' : 's'})
          </span>
          <span className="font-mono tabular-nums text-slate-400">
            {(trace.reduce((sum, s) => sum + s.durationMs, 0) / 1000).toFixed(1)}s total
          </span>
        </button>

        {traceOpen && (
          <ol className="divide-y divide-slate-100 border-t border-slate-100 bg-slate-50/50 px-6 py-2">
            {trace.map((entry, idx) => (
              <li key={idx} className="flex items-start justify-between gap-4 py-2.5 text-xs">
                <div className="flex items-start gap-2.5 min-w-0">
                  {entry.status === 'ok' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : entry.status === 'retry' ? (
                    <RefreshCw className="h-3.5 w-3.5 text-indigo-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-slate-800">
                      {entry.step} · {entry.label}
                    </p>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">
                      {entry.detail}
                    </p>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-slate-400 shrink-0">
                  {entry.durationMs > 0 ? `${(entry.durationMs / 1000).toFixed(1)}s` : '—'}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

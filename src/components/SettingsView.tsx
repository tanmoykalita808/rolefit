import {
  Download,
  ExternalLink,
  KeyRound,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { useState } from 'react';
import {
  type ByokSettings,
  DEFAULT_FREE_MODEL,
  PRESET_MODELS,
  clearByokSettings,
  saveByokSettings,
} from '../lib/byok';

interface SettingsViewProps {
  byokSettings: ByokSettings;
  onChangeByok: (next: ByokSettings) => void;
  onExportBackup: () => void;
  onImportBackupClick: () => void;
  onClearAllClick: () => void;
  onNotify: (message: string) => void;
}

const CUSTOM_VALUE = '__custom__';

export function SettingsView({
  byokSettings,
  onChangeByok,
  onExportBackup,
  onImportBackupClick,
  onClearAllClick,
  onNotify,
}: SettingsViewProps) {
  const [draftKey, setDraftKey] = useState(byokSettings.apiKey);
  const isPreset = PRESET_MODELS.some((m) => m.id === byokSettings.model);
  const [modelMode, setModelMode] = useState<string>(
    isPreset ? byokSettings.model : CUSTOM_VALUE,
  );
  const [customModel, setCustomModel] = useState(
    isPreset ? '' : byokSettings.model,
  );

  const isByokActive = Boolean(byokSettings.apiKey.trim());

  const handleSaveByok = () => {
    const cleanKey = draftKey.trim();
    const resolvedModel = cleanKey
      ? modelMode === CUSTOM_VALUE
        ? customModel.trim() || DEFAULT_FREE_MODEL
        : modelMode
      : DEFAULT_FREE_MODEL;

    const next: ByokSettings = { apiKey: cleanKey, model: resolvedModel };
    saveByokSettings(next);
    onChangeByok(next);
    onNotify(
      cleanKey
        ? `Saved custom Gemini key (${resolvedModel})`
        : 'Using Free Beta Mode (Flash-Lite)',
    );
  };

  const handleClearByok = () => {
    clearByokSettings();
    setDraftKey('');
    setModelMode(DEFAULT_FREE_MODEL);
    setCustomModel('');
    onChangeByok({ apiKey: '', model: DEFAULT_FREE_MODEL });
    onNotify('Returned to Free Beta Mode (Flash-Lite)');
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage AI model access, browser backups, and data privacy.
        </p>
      </div>

      {/* BYOK & Model Card */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">
              AI Mode &amp; Model
            </h2>
          </div>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
            {isByokActive
              ? `BYOK: ${byokSettings.model}`
              : 'Beta Mode: Free AI Enabled (Flash-Lite)'}
          </span>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            By default, RoleFit uses the shared beta quota locked to{' '}
            <span className="font-mono text-slate-800">gemini-3.5-flash-lite</span>.
            Enter your own Gemini API key to unlock model switching and avoid shared rate limits.{' '}
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
            >
              Get a key at Google AI Studio
              <ExternalLink className="h-3 w-3" />
            </a>
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-byok-key"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Your Gemini API Key (optional)
              </label>
              <input
                id="settings-byok-key"
                type="password"
                autoComplete="off"
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="AIza... (saved in browser localStorage)"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="settings-byok-model"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Model Selector
              </label>
              <select
                id="settings-byok-model"
                disabled={!draftKey.trim()}
                value={draftKey.trim() ? modelMode : DEFAULT_FREE_MODEL}
                onChange={(e) => setModelMode(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed"
              >
                {PRESET_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
                <option value={CUSTOM_VALUE}>Custom model ID...</option>
              </select>
            </div>
          </div>

          {draftKey.trim() && modelMode === CUSTOM_VALUE && (
            <div>
              <label
                htmlFor="settings-custom-model"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Custom Model ID
              </label>
              <input
                id="settings-custom-model"
                type="text"
                value={customModel}
                onChange={(e) => setCustomModel(e.target.value)}
                placeholder="e.g., gemini-3.8-flash"
                className="w-full max-w-sm rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div>
              {isByokActive && (
                <button
                  type="button"
                  onClick={handleClearByok}
                  className="text-xs font-medium text-rose-600 hover:text-rose-800"
                >
                  Remove key &amp; return to Free Beta Mode
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleSaveByok}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 transition-colors"
            >
              Save AI settings
            </button>
          </div>
        </div>
      </section>

      {/* Backup & Local Data Card */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            Backup &amp; Browser Data
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Your resume profile and tracked applications live only in this browser&apos;s local storage.
          </p>
        </div>

        <div className="p-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            Export Backup (.json)
          </button>

          <button
            type="button"
            onClick={onImportBackupClick}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors"
          >
            <Upload className="h-3.5 w-3.5 text-slate-500" />
            Import Backup (.json)
          </button>

          <button
            type="button"
            onClick={onClearAllClick}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All Data
          </button>
        </div>

        <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-3 flex items-start gap-2 text-xs text-slate-600">
          <ShieldAlert className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
          <p>
            Don&apos;t upload highly sensitive IDs; free-tier Gemini API requests may be used to improve Google models.
          </p>
        </div>
      </section>
    </div>
  );
}

import {
  ChevronDown,
  ExternalLink,
  KeyRound,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  type ByokSettings,
  DEFAULT_FREE_MODEL,
  PRESET_MODELS,
  clearByokSettings,
  saveByokSettings,
} from '../lib/byok';

interface ByokSettingsBarProps {
  settings: ByokSettings;
  onChange: (next: ByokSettings) => void;
  onNotify: (message: string) => void;
}

const CUSTOM_VALUE = '__custom__';

export function ByokSettingsBar({
  settings,
  onChange,
  onNotify,
}: ByokSettingsBarProps) {
  const [open, setOpen] = useState(false);
  const [draftKey, setDraftKey] = useState(settings.apiKey);
  const isPreset = PRESET_MODELS.some((m) => m.id === settings.model);
  const [modelMode, setModelMode] = useState<string>(
    isPreset ? settings.model : CUSTOM_VALUE,
  );
  const [customModel, setCustomModel] = useState(isPreset ? '' : settings.model);

  const isByokActive = Boolean(settings.apiKey.trim());

  const handleOpenToggle = () => {
    if (!open) {
      setDraftKey(settings.apiKey);
      const matchPreset = PRESET_MODELS.some((m) => m.id === settings.model);
      setModelMode(matchPreset ? settings.model : CUSTOM_VALUE);
      setCustomModel(matchPreset ? '' : settings.model);
    }
    setOpen((prev) => !prev);
  };

  const handleSave = () => {
    const cleanKey = draftKey.trim();
    const resolvedModel = cleanKey
      ? modelMode === CUSTOM_VALUE
        ? customModel.trim() || DEFAULT_FREE_MODEL
        : modelMode
      : DEFAULT_FREE_MODEL;

    const next: ByokSettings = {
      apiKey: cleanKey,
      model: resolvedModel,
    };
    saveByokSettings(next);
    onChange(next);
    setOpen(false);
    onNotify(
      cleanKey
        ? `Using custom Gemini key (${resolvedModel})`
        : 'Switched back to Free Beta Mode (Flash-Lite)',
    );
  };

  const handleResetToFree = () => {
    clearByokSettings();
    const reset = { apiKey: '', model: DEFAULT_FREE_MODEL };
    setDraftKey('');
    setModelMode(DEFAULT_FREE_MODEL);
    setCustomModel('');
    onChange(reset);
    setOpen(false);
    onNotify('Removed custom key · Free Beta Mode enabled');
  };

  return (
    <div className="border-b border-slate-200 bg-slate-50/80 print:hidden">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 py-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
            <KeyRound className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
            {isByokActive ? (
              <span className="font-mono text-indigo-700">
                BYOK Active: {settings.model}
              </span>
            ) : (
              <span>Beta Mode: Free AI Enabled (Flash-Lite)</span>
            )}
          </div>

          <button
            type="button"
            onClick={handleOpenToggle}
            aria-expanded={open}
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors whitespace-nowrap"
          >
            Use Your Own Key / Change Model
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                open ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {open && (
          <div className="pb-4 pt-2 border-t border-slate-200/80">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Optional BYOK &amp; Model Selector
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Without a custom key, RoleFit runs on the shared beta quota locked to{' '}
                    <span className="font-mono text-slate-700">gemini-3.5-flash-lite</span>. Add your own key to unlock model selection and avoid shared rate limits.{' '}
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-medium text-indigo-600 hover:underline"
                    >
                      Get an API key
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close settings drawer"
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="byok-api-key"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Your Gemini API Key (optional, saved in browser localStorage)
                  </label>
                  <input
                    id="byok-api-key"
                    type="password"
                    autoComplete="off"
                    value={draftKey}
                    onChange={(e) => setDraftKey(e.target.value)}
                    placeholder="AIza... (sent only via X-Gemini-API-Key header)"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="byok-model-select"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Model Selector{' '}
                    {!draftKey.trim() && (
                      <span className="text-slate-400 font-normal">
                        (locked until key entered)
                      </span>
                    )}
                  </label>
                  <select
                    id="byok-model-select"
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
                    htmlFor="byok-custom-model"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Custom Model ID
                  </label>
                  <input
                    id="byok-custom-model"
                    type="text"
                    value={customModel}
                    onChange={(e) => setCustomModel(e.target.value)}
                    placeholder="e.g., gemini-3.8-flash"
                    className="w-full max-w-sm rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div>
                  {isByokActive && (
                    <button
                      type="button"
                      onClick={handleResetToFree}
                      className="text-xs font-medium text-rose-600 hover:text-rose-800"
                    >
                      Remove key &amp; return to Free Beta Mode
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    Save settings
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

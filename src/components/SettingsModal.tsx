import { Download, ExternalLink, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  type ByokSettings,
  DEFAULT_FREE_MODEL,
  PRESET_MODELS,
  clearByokSettings,
  saveByokSettings,
} from '../lib/byok';

interface SettingsModalProps {
  byokSettings: ByokSettings;
  onChangeByok: (next: ByokSettings) => void;
  onExportBackup: () => void;
  onImportBackupClick: () => void;
  onClearAllClick: () => void;
  onClose: () => void;
  onNotify: (message: string) => void;
}

const CUSTOM_VALUE = '__custom__';

export function SettingsModal({
  byokSettings,
  onChangeByok,
  onExportBackup,
  onImportBackupClick,
  onClearAllClick,
  onClose,
  onNotify,
}: SettingsModalProps) {
  const [draftKey, setDraftKey] = useState(byokSettings.apiKey);
  const isPreset = PRESET_MODELS.some((m) => m.id === byokSettings.model);
  const [modelMode, setModelMode] = useState<string>(
    isPreset ? byokSettings.model : CUSTOM_VALUE,
  );
  const [customModel, setCustomModel] = useState(
    isPreset ? '' : byokSettings.model,
  );

  const isByokActive = Boolean(byokSettings.apiKey.trim());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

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
        ? `Saved custom key (${resolvedModel})`
        : 'Using default model (Flash-Lite)',
    );
    onClose();
  };

  const handleClearByok = () => {
    clearByokSettings();
    setDraftKey('');
    setModelMode(DEFAULT_FREE_MODEL);
    setCustomModel('');
    onChangeByok({ apiKey: '', model: DEFAULT_FREE_MODEL });
    onNotify('Returned to default Flash-Lite');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/25 backdrop-blur-[2px] p-4 print:hidden"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_16px_48px_rgba(0,0,0,0.12)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4E4E7]">
          <div className="flex items-center gap-2.5">
            <h2
              id="settings-modal-title"
              className="text-[14px] font-semibold text-[#18181B]"
            >
              Settings
            </h2>
            <span className="inline-flex items-center gap-1.5 text-[12px] text-[#71717A]">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
              />
              {isByokActive ? 'Custom key' : 'Beta · Free AI'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* AI Config */}
        <div className="p-5 space-y-4">
          <div className="space-y-1">
            <p className="text-[13px] font-medium text-[#18181B]">
              Gemini API Key (optional)
            </p>
            <p className="text-[12px] text-[#71717A] leading-relaxed">
              Shared beta runs on{' '}
              <span className="font-mono text-[#18181B]">gemini-3.5-flash-lite</span>.
              Add your own key to switch models.{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-[#18181B] underline decoration-[#D4D4D8] underline-offset-2 hover:decoration-[#18181B]"
              >
                Get key
                <ExternalLink className="h-3 w-3" />
              </a>
            </p>
          </div>

          <div className="space-y-3">
            <input
              id="settings-modal-key"
              type="password"
              autoComplete="off"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="AIza... (stored only in this browser)"
              aria-label="Gemini API key"
              className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-[13px] font-mono text-[#18181B] placeholder:text-[#A1A1AA] focus:bg-white focus:border-[#18181B] focus:outline-none transition-colors"
            />

            <select
              id="settings-modal-model"
              aria-label="Model selector"
              disabled={!draftKey.trim()}
              value={draftKey.trim() ? modelMode : DEFAULT_FREE_MODEL}
              onChange={(e) => setModelMode(e.target.value)}
              className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-[13px] font-mono text-[#18181B] focus:bg-white focus:border-[#18181B] focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {PRESET_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
              <option value={CUSTOM_VALUE}>Custom model ID…</option>
            </select>

            {draftKey.trim() && modelMode === CUSTOM_VALUE && (
              <input
                type="text"
                value={customModel}
                onChange={(e) => setCustomModel(e.target.value)}
                placeholder="e.g., gemini-3.8-flash"
                aria-label="Custom model ID"
                className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-[13px] font-mono text-[#18181B] focus:bg-white focus:border-[#18181B] focus:outline-none transition-colors"
              />
            )}
          </div>

          <div className="flex items-center justify-between pt-1">
            {isByokActive ? (
              <button
                type="button"
                onClick={handleClearByok}
                className="text-[12px] text-[#71717A] hover:text-[#18181B] underline underline-offset-2"
              >
                Use beta key
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={handleSaveByok}
              className="rounded-full bg-[#18181B] px-4 py-1.5 text-[13px] font-medium text-white hover:bg-[#27272A] transition-colors"
            >
              Save
            </button>
          </div>
        </div>

        {/* Data & Backup */}
        <div className="border-t border-[#E4E4E7] bg-[#FAFAFA] px-5 py-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onExportBackup();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-[#71717A]" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onImportBackupClick();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
            >
              <Upload className="h-3.5 w-3.5 text-[#71717A]" />
              Import JSON
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onClearAllClick();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3 py-1.5 text-[12px] font-medium text-[#71717A] hover:text-red-600 hover:border-red-200 transition-colors ml-auto"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear all
            </button>
          </div>
          <p className="text-[11px] text-[#71717A] leading-relaxed">
            Profile and history stay in browser storage. Avoid uploading sensitive IDs; free-tier Gemini requests may be used to improve Google models.
          </p>
        </div>
      </div>
    </div>
  );
}

import { Download, ExternalLink, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  type ByokSettings,
  DEFAULT_FREE_MODEL,
  PRESET_MODELS,
  clearByokSettings,
  saveByokSettings,
} from '../lib/byok';

interface V3SettingsModalProps {
  byokSettings: ByokSettings;
  onChangeByok: (next: ByokSettings) => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onImportJsonClick: () => void;
  onClearAllClick: () => void;
  onReplayTour?: () => void;
  onTrySample?: () => void;
  onClose: () => void;
  onNotify: (message: string) => void;
}

export function V3SettingsModal({
  byokSettings,
  onChangeByok,
  onExportJson,
  onExportCsv,
  onImportJsonClick,
  onClearAllClick,
  onReplayTour,
  onTrySample,
  onClose,
  onNotify,
}: V3SettingsModalProps) {
  const [draftKey, setDraftKey] = useState(byokSettings.apiKey);
  const [selectedModel, setSelectedModel] = useState<string>(
    PRESET_MODELS.some((m) => m.id === byokSettings.model)
      ? byokSettings.model
      : DEFAULT_FREE_MODEL,
  );
  const isByokActive = Boolean(byokSettings.apiKey.trim());

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSave = () => {
    const cleanKey = draftKey.trim();
    const resolvedModel = cleanKey ? selectedModel : DEFAULT_FREE_MODEL;
    const next: ByokSettings = { apiKey: cleanKey, model: resolvedModel };
    saveByokSettings(next);
    onChangeByok(next);
    onNotify(
      cleanKey
        ? `Saved custom key (${resolvedModel})`
        : 'Using default Flash-Lite',
    );
    onClose();
  };

  const handleResetKey = () => {
    clearByokSettings();
    setDraftKey('');
    setSelectedModel(DEFAULT_FREE_MODEL);
    onChangeByok({ apiKey: '', model: DEFAULT_FREE_MODEL });
    onNotify('Returned to default Flash-Lite');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="v3-settings-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/25 backdrop-blur-[2px] p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_20px_50px_rgba(0,0,0,0.12)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4E4E7]">
          <div className="flex items-center gap-2.5">
            <h2
              id="v3-settings-title"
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

        <div className="p-5 space-y-4">
          <div className="space-y-1">
            <p className="text-[13px] font-medium text-[#18181B]">
              Gemini API Key (optional)
            </p>
            <p className="text-[12px] text-[#71717A] leading-relaxed">
              Beta runs on{' '}
              <span className="font-mono text-[#18181B]">
                gemini-3.5-flash-lite
              </span>
              . Add your own key to switch to{' '}
              <span className="font-mono text-[#18181B]">gemini-3.8-flash</span>.{' '}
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

          <div className="space-y-2.5">
            <input
              type="password"
              autoComplete="off"
              value={draftKey}
              onChange={(event) => setDraftKey(event.target.value)}
              placeholder="AIza... (stored only in this browser)"
              aria-label="Gemini API key"
              className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-[13px] font-mono text-[#18181B] placeholder:text-[#A1A1AA] focus:bg-white focus:border-[#18181B] focus:outline-none transition-colors"
            />
            <select
              aria-label="Gemini model"
              disabled={!draftKey.trim()}
              value={draftKey.trim() ? selectedModel : DEFAULT_FREE_MODEL}
              onChange={(event) => setSelectedModel(event.target.value)}
              className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-[13px] font-mono text-[#18181B] focus:bg-white focus:border-[#18181B] focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {PRESET_MODELS.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between pt-1">
            {isByokActive ? (
              <button
                type="button"
                onClick={handleResetKey}
                className="text-[12px] text-[#71717A] hover:text-[#18181B] underline underline-offset-2"
              >
                Use beta key
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={handleSave}
              className="rounded-full bg-[#18181B] px-4 py-1.5 text-[13px] font-medium text-white hover:bg-[#27272A] transition-colors"
            >
              Save
            </button>
          </div>
        </div>

        <div className="border-t border-[#E4E4E7] bg-[#FAFAFA] px-5 py-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onExportJson();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-[#71717A]" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onExportCsv();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-[#71717A]" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onImportJsonClick();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-3 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
            >
              <Upload className="h-3.5 w-3.5 text-[#71717A]" />
              <span>Import</span>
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
              <span>Clear</span>
            </button>
          </div>
          {(onReplayTour || onTrySample) && (
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[12px] text-[#71717A]">
              {onReplayTour && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onReplayTour();
                  }}
                  className="underline decoration-[#D4D4D8] underline-offset-2 hover:text-[#18181B] hover:decoration-[#18181B] transition-colors"
                >
                  Replay tour
                </button>
              )}
              {onTrySample && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onTrySample();
                  }}
                  className="underline decoration-[#D4D4D8] underline-offset-2 hover:text-[#18181B] hover:decoration-[#18181B] transition-colors"
                >
                  Try sample post
                </button>
              )}
            </div>
          )}
          <p className="text-[11px] text-[#71717A] leading-relaxed">
            Your PDF stays in your browser until you send. Free-tier Gemini
            requests are used to improve Google models—avoid uploading sensitive
            IDs.
          </p>
        </div>
      </div>
    </div>
  );
}

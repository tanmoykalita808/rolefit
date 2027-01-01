export const BYOK_STORAGE_KEY = 'rolefit_byok_settings';
export const DEFAULT_FREE_MODEL = 'gemini-3.5-flash-lite';

export const PRESET_MODELS = [
  { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (Fast, default)' },
  { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash (Higher quality)' },
] as const;

export interface ByokSettings {
  apiKey: string;
  model: string;
}

export function loadByokSettings(): ByokSettings {
  try {
    const raw = localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return { apiKey: '', model: DEFAULT_FREE_MODEL };
    const parsed = JSON.parse(raw) as Partial<ByokSettings>;
    return {
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
      model:
        typeof parsed.model === 'string' && parsed.model.trim()
          ? parsed.model.trim()
          : DEFAULT_FREE_MODEL,
    };
  } catch {
    return { apiKey: '', model: DEFAULT_FREE_MODEL };
  }
}

export function saveByokSettings(settings: ByokSettings): void {
  const cleanKey = settings.apiKey.trim();
  const cleanModel = settings.model.trim() || DEFAULT_FREE_MODEL;
  if (!cleanKey) {
    localStorage.removeItem(BYOK_STORAGE_KEY);
    return;
  }
  localStorage.setItem(
    BYOK_STORAGE_KEY,
    JSON.stringify({ apiKey: cleanKey, model: cleanModel }),
  );
}

export function clearByokSettings(): void {
  localStorage.removeItem(BYOK_STORAGE_KEY);
}

export function getGeminiRequestHeaders(
  settings?: ByokSettings,
): Record<string, string> {
  const active = settings ?? loadByokSettings();
  const headers: Record<string, string> = {};
  if (active.apiKey.trim()) {
    headers['X-Gemini-API-Key'] = active.apiKey.trim();
    headers['X-Gemini-Model'] = active.model.trim() || DEFAULT_FREE_MODEL;
  }
  return headers;
}

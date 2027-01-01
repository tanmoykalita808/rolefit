import { Plus, X } from 'lucide-react';
import { type KeyboardEvent, useState } from 'react';

interface TagListInputProps {
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
  id?: string;
}

export function TagListInput({
  label,
  values,
  onChange,
  placeholder = 'Type and press Enter',
  suggestions,
  id,
}: TagListInputProps) {
  const [draft, setDraft] = useState('');

  const addToken = (raw: string) => {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const existing = new Set(values.map((v) => v.toLowerCase()));
    const next = [...values];
    for (const part of parts) {
      if (!existing.has(part.toLowerCase())) {
        existing.add(part.toLowerCase());
        next.push(part);
      }
    }
    onChange(next);
    setDraft('');
  };

  const removeToken = (index: number) => {
    onChange(values.filter((_, i) => i !== index));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addToken(draft);
    }
  };

  const toggleSuggestion = (tag: string) => {
    const idx = values.findIndex((v) => v.toLowerCase() === tag.toLowerCase());
    if (idx >= 0) {
      removeToken(idx);
    } else {
      onChange([...values, tag]);
    }
  };

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-xs font-medium text-slate-700">
        {label}
      </label>

      {suggestions && suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((suggestion) => {
            const active = values.some(
              (v) => v.toLowerCase() === suggestion.toLowerCase(),
            );
            return (
              <button
                key={suggestion}
                type="button"
                onClick={() => toggleSuggestion(suggestion)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {active ? `− ${suggestion}` : `+ ${suggestion}`}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim()) addToken(draft);
          }}
          placeholder={placeholder}
          className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
        <button
          type="button"
          onClick={() => addToken(draft)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      {values.length > 0 && (
        <ul className="flex flex-wrap gap-x-3 gap-y-1.5 pt-0.5">
          {values.map((val, idx) => (
            <li
              key={`${val}-${idx}`}
              className="inline-flex items-center gap-1 text-xs text-slate-700 bg-slate-100 rounded-md px-2 py-1"
            >
              <span>{val}</span>
              <button
                type="button"
                onClick={() => removeToken(idx)}
                aria-label={`Remove ${val}`}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

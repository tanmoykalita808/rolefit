import { Plus, Trash2 } from 'lucide-react';

interface BulletListInputProps {
  label: string;
  bullets: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}

export function BulletListInput({
  label,
  bullets,
  onChange,
  placeholder = 'Action + metric + concrete impact (no invented numbers)',
}: BulletListInputProps) {
  const rows = bullets.length > 0 ? bullets : [''];

  const updateRow = (index: number, value: string) => {
    const next = [...rows];
    next[index] = value;
    onChange(next);
  };

  const addRow = () => {
    onChange([...rows, '']);
  };

  const removeRow = (index: number) => {
    if (rows.length === 1) {
      onChange([]);
      return;
    }
    onChange(rows.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-700">{label}</span>
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          Add bullet
        </button>
      </div>
      <div className="space-y-2">
        {rows.map((bullet, idx) => (
          <div key={idx} className="flex items-start gap-2">
            <span className="mt-2.5 text-xs font-mono tabular-nums text-slate-400 w-5 shrink-0 text-right">
              {idx + 1}.
            </span>
            <textarea
              rows={2}
              value={bullet}
              onChange={(e) => updateRow(idx, e.target.value)}
              placeholder={placeholder}
              className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-y"
            />
            <button
              type="button"
              onClick={() => removeRow(idx)}
              aria-label={`Remove bullet ${idx + 1}`}
              className="mt-1.5 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 transition-colors shrink-0"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

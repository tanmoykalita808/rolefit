import { Check, ChevronDown, ChevronRight, Copy } from 'lucide-react';
import { useState } from 'react';
import { AI_EXTRACTION_PROMPTS } from '../lib/prompts';

interface PromptDrawerProps {
  onNotify: (message: string) => void;
}

export function PromptDrawer({ onNotify }: PromptDrawerProps) {
  const [open, setOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, title: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(id);
    onNotify(`Copied ${title} prompt`);
    window.setTimeout(() => {
      setCopiedId((current) => (current === id ? null : current));
    }, 2000);
  };

  return (
    <section className="rounded-2xl border border-[#E4E4E7] bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-[#FAFAFA]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#71717A]" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#71717A]" />
          )}
          <span className="text-[13px] font-medium text-[#18181B]">
            Copy AI-chat extraction prompts
          </span>
        </div>
        <span className="text-[12px] text-[#71717A] whitespace-nowrap shrink-0">
          {open ? 'Hide' : '3 prompts'}
        </span>
      </button>

      {open && (
        <div className="border-t border-[#E4E4E7] divide-y divide-[#E4E4E7]">
          {AI_EXTRACTION_PROMPTS.map((item) => {
            const isCopied = copiedId === item.id;
            return (
              <div key={item.id} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[13px] font-medium text-[#18181B]">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-[12px] text-[#71717A]">
                      {item.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.id, item.title, item.prompt)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isCopied
                        ? 'border border-[#E4E4E7] bg-[#FAFAFA] text-[#18181B]'
                        : 'bg-[#18181B] text-white hover:bg-[#27272A]'
                    }`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3 w-3 text-[#10B981]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <pre className="max-h-28 overflow-y-auto whitespace-pre-wrap rounded-xl bg-[#FAFAFA] p-3 font-sans text-[11px] text-[#71717A] leading-relaxed border border-[#E4E4E7]">
                  {item.prompt}
                </pre>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

import { Fragment } from 'react';

interface FormattedTextProps {
  text: string;
  className?: string;
}

/**
 * Safely converts **bold** spans into React <strong> nodes without HTML injection.
 * Preserves exact Unicode symbols (₹, %, $, +, decimals, etc.) untouched.
 */
export function FormattedText({ text, className }: FormattedTextProps) {
  if (!text) return null;

  const segments = text.split(/(\*\*[^*]+?\*\*)/g);

  return (
    <span className={className}>
      {segments.map((segment, index) => {
        if (
          segment.length > 4 &&
          segment.startsWith('**') &&
          segment.endsWith('**')
        ) {
          const inner = segment.slice(2, -2);
          return (
            <strong key={index} className="font-semibold text-neutral-950">
              {inner}
            </strong>
          );
        }
        return <Fragment key={index}>{segment}</Fragment>;
      })}
    </span>
  );
}

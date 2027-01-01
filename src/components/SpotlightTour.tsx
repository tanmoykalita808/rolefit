import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

export interface TourStep {
  id: string;
  targetSelector: string;
  fallbackSelector?: string;
  title: string;
  body: string;
  inlineActionLabel?: string;
  onInlineAction?: () => void;
  primaryLabel?: string;
}

interface SpotlightTourProps {
  steps: TourStep[];
  active: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

interface RectState {
  top: number;
  left: number;
  width: number;
  height: number;
  borderRadius: number;
}

const CARD_WIDTH = 300;
const CARD_PADDING = 14;
const SPOTLIGHT_PAD = 6;

function findVisibleTarget(
  primary: string,
  fallback?: string,
): HTMLElement | null {
  const pick = (selector?: string): HTMLElement | null => {
    if (!selector) return null;
    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return null;
    return el;
  };
  return pick(primary) ?? pick(fallback);
}

export function SpotlightTour({
  steps,
  active,
  onComplete,
  onSkip,
}: SpotlightTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<RectState | null>(null);

  useEffect(() => {
    if (active) {
      setStepIndex(0);
    }
  }, [active, steps]);

  const currentStep = steps[stepIndex];

  const measure = useCallback(() => {
    if (!active || !currentStep) {
      setRect(null);
      return;
    }
    const target = findVisibleTarget(
      currentStep.targetSelector,
      currentStep.fallbackSelector,
    );
    if (!target) {
      setRect(null);
      return;
    }
    const bounds = target.getBoundingClientRect();
    const computed = window.getComputedStyle(target);
    const parsedRadius = parseFloat(computed.borderTopLeftRadius) || 12;

    setRect({
      top: Math.max(4, bounds.top - SPOTLIGHT_PAD),
      left: Math.max(4, bounds.left - SPOTLIGHT_PAD),
      width: Math.min(window.innerWidth - 8, bounds.width + SPOTLIGHT_PAD * 2),
      height: Math.min(window.innerHeight - 8, bounds.height + SPOTLIGHT_PAD * 2),
      borderRadius: Math.min(24, Math.max(8, parsedRadius + 2)),
    });
  }, [active, currentStep]);

  useLayoutEffect(() => {
    if (!active || !currentStep) return;
    const target = findVisibleTarget(
      currentStep.targetSelector,
      currentStep.fallbackSelector,
    );
    if (target) {
      target.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }
    measure();
    const raf = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && target) {
      observer = new ResizeObserver(measure);
      observer.observe(target);
    }

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      observer?.disconnect();
    };
  }, [active, currentStep, measure]);

  const isLastStep = stepIndex >= steps.length - 1;

  const handleNext = useCallback(() => {
    if (isLastStep) {
      onComplete();
    } else {
      setStepIndex((prev) => prev + 1);
    }
  }, [isLastStep, onComplete]);

  const handleBack = useCallback(() => {
    setStepIndex((prev) => Math.max(0, prev - 1));
  }, []);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onSkip();
      } else if (event.key === 'ArrowRight' || event.key === 'Enter') {
        event.preventDefault();
        handleNext();
      } else if (event.key === 'ArrowLeft' && stepIndex > 0) {
        event.preventDefault();
        handleBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, onSkip, handleNext, handleBack, stepIndex]);

  if (!active || !currentStep) return null;

  // Compute safe viewport-clamped tooltip position
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const cardWidth = Math.min(CARD_WIDTH, vw - 24);
  const estCardHeight = 185;

  let cardStyle: React.CSSProperties;
  if (!rect) {
    cardStyle = {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: cardWidth,
    };
  } else {
    const spaceBelow = vh - (rect.top + rect.height);
    const spaceAbove = rect.top;
    const spaceLeft = rect.left;

    let top: number;
    let left: number;

    if (rect.height > vh * 0.65 && spaceLeft >= cardWidth + CARD_PADDING + 12) {
      // Tall right-side panel: place tooltip cleanly to its left
      top = Math.max(70, Math.min(rect.top + 84, vh - estCardHeight - 16));
      left = rect.left - cardWidth - CARD_PADDING;
    } else if (spaceBelow >= estCardHeight + CARD_PADDING + 12) {
      top = rect.top + rect.height + CARD_PADDING;
      left = rect.left;
    } else if (spaceAbove >= estCardHeight + CARD_PADDING + 12) {
      top = rect.top - estCardHeight - CARD_PADDING;
      left = rect.left;
    } else if (spaceLeft >= cardWidth + CARD_PADDING + 12) {
      top = Math.max(64, Math.min(rect.top, vh - estCardHeight - 16));
      left = rect.left - cardWidth - CARD_PADDING;
    } else {
      top = Math.max(64, vh - estCardHeight - 20);
      left = (vw - cardWidth) / 2;
    }

    const clampedLeft = Math.max(12, Math.min(left, vw - cardWidth - 12));
    const clampedTop = Math.max(12, Math.min(top, vh - estCardHeight - 12));
    cardStyle = {
      top: clampedTop,
      left: clampedLeft,
      width: cardWidth,
    };
  }

  return (
    <div
      className="fixed inset-0 z-[70]"
      role="dialog"
      aria-modal="true"
      aria-label={currentStep.title}
    >
      {/* Click-outside backdrop when no spotlight target or behind spotlight */}
      {rect ? (
        <>
          <div
            onClick={onSkip}
            className="fixed inset-0"
            aria-hidden="true"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed transition-all duration-200 ease-out"
            style={{
              top: rect.top,
              left: rect.left,
              width: rect.width,
              height: rect.height,
              borderRadius: rect.borderRadius,
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.55)',
              border: '1px solid rgba(255, 255, 255, 0.55)',
            }}
          />
        </>
      ) : (
        <div
          onClick={onSkip}
          className="fixed inset-0 bg-black/55"
          aria-hidden="true"
        />
      )}

      {/* Compact Dark-Monochrome Tooltip Card */}
      <div
        style={cardStyle}
        className="fixed rounded-2xl border border-[#27272A] bg-[#18181B] p-4 text-white shadow-[0_20px_60px_rgba(0,0,0,0.45)] transition-all duration-200 ease-out"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            {steps.length > 1 && (
              <p className="text-[11px] font-medium tabular-nums text-[#71717A]">
                {stepIndex + 1} / {steps.length}
              </p>
            )}
            <h3 className="text-[14px] font-semibold tracking-[-0.015em] text-white leading-snug">
              {currentStep.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Skip tour"
            className="rounded-lg p-1 text-[#71717A] hover:bg-[#27272A] hover:text-white transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#A1A1AA]">
          {currentStep.body}
        </p>

        {currentStep.inlineActionLabel && currentStep.onInlineAction && (
          <button
            type="button"
            onClick={currentStep.onInlineAction}
            className="mt-2.5 inline-flex items-center gap-1 text-[12px] font-medium text-[#10B981] hover:underline underline-offset-2"
          >
            <span>{currentStep.inlineActionLabel}</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        )}

        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            {steps.length > 1 && (
              <button
                type="button"
                onClick={onSkip}
                className="text-[12px] text-[#71717A] hover:text-white transition-colors"
              >
                Skip
              </button>
            )}
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1 text-[12px] text-[#A1A1AA] hover:text-white transition-colors"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Back</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#18181B] hover:bg-[#E4E4E7] transition-colors ml-auto"
          >
            <span>
              {currentStep.primaryLabel || (isLastStep ? 'Got it' : 'Next')}
            </span>
            {!isLastStep && <ArrowRight className="h-3 w-3" />}
          </button>
        </div>
      </div>
    </div>
  );
}

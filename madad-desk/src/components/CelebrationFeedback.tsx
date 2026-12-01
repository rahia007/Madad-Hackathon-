import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { Lang } from '../lib/i18n.ts';

export interface CelebrationPayload {
  id: number;
  title: string;
  subtitle?: string;
  badge?: string;
  variant?: 'confetti' | 'check';
}

const CELEBRATION_EVENT = 'madad:celebrate';

export function triggerCelebration(payload: Omit<CelebrationPayload, 'id'>): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<CelebrationPayload>(CELEBRATION_EVENT, {
      detail: {
        ...payload,
        id: Date.now() + Math.floor(Math.random() * 1000),
      },
    })
  );
}

interface ConfettiPiece {
  id: number;
  dx: number;
  dy: number;
  rot: number;
  color: string;
  shape: 'rect' | 'circle';
  delay: number;
  scale: number;
}

const CONFETTI_COLORS = [
  '#17372E', // deep forest
  '#2E6F5E', // civic sage
  '#B77B50', // warm copper
  '#D4A373', // muted gold
  '#688573', // leaf green
];

// Deterministic burst particles emitted softly around the checkmark badge
const CONFETTI_PIECES: ConfettiPiece[] = Array.from({ length: 22 }, (_, i) => {
  const angle = -Math.PI + (i / 22) * Math.PI * 2 + (i % 2 === 0 ? 0.14 : -0.11);
  const distance = 46 + ((i * 19) % 68);
  const dx = Math.round(Math.cos(angle) * distance);
  // Slight upward bias at start, soft radial spread
  const dy = Math.round(Math.sin(angle) * distance * 0.72 - 12);
  const rot = ((i * 67) % 240) - 120;
  return {
    id: i,
    dx,
    dy,
    rot,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    shape: i % 3 === 0 ? 'circle' : 'rect',
    delay: (i % 5) * 0.02,
    scale: 0.85 + (i % 3) * 0.2,
  };
});

export const InlineSuccessCheckmark: React.FC<{ size?: number; className?: string }> = ({
  size = 24,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.span
      initial={prefersReducedMotion ? { opacity: 1 } : { scale: 0.7, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className={`relative inline-flex items-center justify-center rounded-full bg-[#17372E] text-white shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.6)}
        height={Math.round(size * 0.6)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <motion.path
          d="M5 12.5l4.2 4.2L19 7"
          initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.36, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
    </motion.span>
  );
};

export const CelebrationOverlay: React.FC<{ lang: Lang }> = ({ lang }) => {
  const [active, setActive] = useState<CelebrationPayload | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<CelebrationPayload>;
      if (custom.detail) {
        setActive(custom.detail);
      }
    };
    window.addEventListener(CELEBRATION_EVENT, handler);
    return () => window.removeEventListener(CELEBRATION_EVENT, handler);
  }, []);

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setActive(null), 3800);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActive(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [active]);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-16 sm:top-20 z-50 flex justify-center px-4"
      aria-live="polite"
      aria-atomic="true"
    >
      <AnimatePresence mode="wait">
        {active && (
          <motion.div
            key={active.id}
            role="status"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -14, scale: 0.94 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -10, scale: 0.96 }
            }
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto relative flex items-center gap-3.5 w-full max-w-md rounded-xl border border-[#17372E]/25 bg-[#FAF7F0] px-4 py-3.5 shadow-[0_12px_32px_-8px_rgba(23,55,46,0.22)]"
          >
            {/* Animated Checkmark Badge + Subtle Confetti Burst */}
            <div className="relative flex items-center justify-center shrink-0">
              {!prefersReducedMotion && (
                <motion.span
                  key={`halo-${active.id}`}
                  initial={{ scale: 0.8, opacity: 0.55 }}
                  animate={{ scale: 1.75, opacity: 0 }}
                  transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                  className="pointer-events-none absolute h-10 w-10 rounded-full border-2 border-[#2E6F5E]"
                />
              )}

              {active.variant !== 'check' && !prefersReducedMotion && (
                <div
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                  aria-hidden="true"
                >
                  {CONFETTI_PIECES.map((p) => (
                    <motion.span
                      key={`${active.id}-${p.id}`}
                      initial={{ x: 0, y: 0, scale: 0, rotate: 0, opacity: 0.95 }}
                      animate={{
                        x: p.dx,
                        y: p.dy + 18,
                        scale: [0, p.scale, p.scale * 0.75],
                        rotate: p.rot,
                        opacity: [0, 1, 0],
                      }}
                      transition={{
                        duration: 0.95,
                        delay: p.delay,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      style={{
                        backgroundColor: p.color,
                        width: p.shape === 'circle' ? 5 : 7,
                        height: p.shape === 'circle' ? 5 : 3.5,
                        borderRadius: p.shape === 'circle' ? '9999px' : '1.5px',
                      }}
                      className="absolute"
                    />
                  ))}
                </div>
              )}

              <motion.div
                initial={prefersReducedMotion ? { scale: 1 } : { scale: 0.6 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full bg-[#17372E] text-white"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <motion.path
                    d="M5 12.5l4.2 4.2L19 7"
                    initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.38, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  />
                </svg>
              </motion.div>
            </div>

            {/* Text Content */}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <p className="font-editorial text-sm font-semibold text-[#17372E]">
                  {active.title}
                </p>
                {active.badge && (
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#B77B50]">
                    · {active.badge}
                  </span>
                )}
              </div>
              {active.subtitle && (
                <p className="text-xs text-[#4A554E] mt-0.5 leading-snug">
                  {active.subtitle}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActive(null)}
              aria-label={lang === 'ur' ? 'بند کریں' : 'Dismiss notification'}
              className="rounded-lg p-1.5 text-[#5A655D] hover:bg-[#DCE6DA]/60 hover:text-[#17372E] transition-colors shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

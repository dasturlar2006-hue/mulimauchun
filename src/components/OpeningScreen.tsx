import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { useEffect } from 'react';

interface OpeningScreenProps {
  onComplete: () => void;
}

const LETTERS = ['M', 'u', 's', 'l', 'i', 'm', 'a'];

export function OpeningScreen({ onComplete }: OpeningScreenProps) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <section
      aria-label="Kirish sahifasi"
      className="relative z-10 flex min-h-[100dvh] flex-col items-center justify-center px-6 py-12 text-center"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#DFC08A]/10 blur-[110px] sm:h-[460px] sm:w-[460px]"
      />

      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 0.85, y: 0 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="mb-6 text-xs tracking-[0.28em] text-[#DFC08A]/90 uppercase sm:text-sm"
      >
        Yangi yil · 2027
      </motion.p>

      <h1
        aria-label="Muslima"
        className="font-display relative flex items-center justify-center gap-0.5 text-6xl font-medium tracking-[0.04em] sm:gap-1 sm:text-8xl"
      >
        {LETTERS.map((char, index) => (
          <motion.span
            key={`${char}-${index}`}
            initial={{ opacity: 0, y: 16, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{
              delay: 0.35 + index * 0.22,
              duration: 0.65,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="gold-shimmer-text inline-block drop-shadow-[0_0_24px_rgba(223,192,138,0.32)]"
          >
            {char}
          </motion.span>
        ))}
      </h1>

      <motion.div
        initial={{ opacity: 0, scaleX: 0.4 }}
        animate={{ opacity: 1, scaleX: 1 }}
        transition={{ delay: 1.9, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className="mt-6 h-px w-32 bg-gradient-to-r from-transparent via-[#DFC08A]/65 to-transparent"
      />

      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 2.1, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="mt-5 max-w-md text-sm leading-relaxed text-[#C7D3E8] sm:text-base"
      >
        Sen uchun tayyorlangan maxsus qishki taklifnoma
      </motion.p>

      <motion.button
        type="button"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2.2, duration: 0.5 }}
        onClick={onComplete}
        className="mt-10 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DFC08A]/30 bg-[#0D1831]/70 px-6 py-2.5 text-sm font-medium text-[#F6F2EA] transition hover:border-[#DFC08A]/60 hover:bg-[#15254A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC08A]"
      >
        <span>Davom etish</span>
        <ArrowRight className="h-4 w-4 text-[#DFC08A]" />
      </motion.button>
    </section>
  );
}

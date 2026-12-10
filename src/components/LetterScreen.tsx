import { motion } from 'motion/react';
import { ArrowRight, Feather } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LETTER_PARAGRAPHS } from '../data/invitationData';

interface LetterScreenProps {
  onNext: () => void;
}

export function LetterScreen({ onNext }: LetterScreenProps) {
  const [revealedCount, setRevealedCount] = useState(1);
  const allRevealed = revealedCount >= LETTER_PARAGRAPHS.length;

  useEffect(() => {
    if (allRevealed) return;
    const timer = window.setInterval(() => {
      setRevealedCount((prev) => {
        if (prev >= LETTER_PARAGRAPHS.length) {
          window.clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [allRevealed]);

  return (
    <section
      aria-label="Shaxsiy maktub"
      className="relative z-10 mx-auto flex min-h-[calc(100dvh-76px)] w-full max-w-3xl flex-col justify-center px-4 py-10 sm:px-6"
    >
      <motion.article
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="winter-glass rounded-3xl p-6 sm:p-11"
      >
        <div className="mb-7 flex items-center justify-between gap-4 border-b border-[#DFC08A]/15 pb-5">
          <div>
            <p className="text-xs tracking-[0.18em] text-[#DFC08A] uppercase">
              Samimiy so‘zlar
            </p>
            <h1 className="font-display mt-1 text-3xl font-medium text-[#F6F2EA] sm:text-4xl">
              Muslima uchun maktub
            </h1>
          </div>
          <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#DFC08A]/20 bg-[#DFC08A]/10 text-[#DFC08A] sm:flex">
            <Feather className="h-5 w-5" />
          </div>
        </div>

        <div className="space-y-5 text-base leading-[1.8] text-[#E6EBF5] sm:text-lg">
          {LETTER_PARAGRAPHS.map((paragraph, index) => {
            const visible = index < revealedCount;
            return (
              <motion.p
                key={index}
                initial={false}
                animate={{
                  opacity: visible ? 1 : 0.14,
                  y: visible ? 0 : 6,
                }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className={
                  index === LETTER_PARAGRAPHS.length - 1
                    ? 'font-medium text-[#F6E4C1]'
                    : 'text-[#E3E9F4]'
                }
              >
                {paragraph}
              </motion.p>
            );
          })}
        </div>

        <div className="mt-9 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center">
          {!allRevealed ? (
            <button
              type="button"
              onClick={() => setRevealedCount(LETTER_PARAGRAPHS.length)}
              className="min-h-[44px] rounded-xl px-4 py-2 text-xs font-medium text-[#9FB0CC] transition hover:bg-white/5 hover:text-[#F6F2EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC08A]"
            >
              Matnni darhol to‘liq ochish
            </button>
          ) : (
            <span className="text-xs text-[#9FB0CC]">2027-yil arafasida, samimiyat bilan</span>
          )}

          <button
            type="button"
            onClick={onNext}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#DFC08A] to-[#C8A15E] px-7 py-3 text-sm font-semibold text-[#081022] shadow-lg shadow-[#DFC08A]/15 transition hover:brightness-105 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6F2EA]"
          >
            <span>Keyingi sahifa</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </motion.article>
    </section>
  );
}

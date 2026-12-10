import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { OUTFIT_PERSONAL_MESSAGE } from '../data/invitationData';

interface OutfitMessageScreenProps {
  styleName?: string;
  colorName?: string;
  onBack: () => void;
  onNext: () => void;
}

export function OutfitMessageScreen({
  styleName,
  colorName,
  onBack,
  onNext,
}: OutfitMessageScreenProps) {
  return (
    <section
      aria-label="Obraz haqida samimiy eslatma"
      className="relative z-10 mx-auto flex min-h-[calc(100dvh-76px)] w-full max-w-3xl flex-col justify-center px-4 py-10 sm:px-6"
    >
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="winter-glass rounded-3xl p-6 sm:p-11"
      >
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#DFC08A]/25 bg-[#DFC08A]/10 text-[#DFC08A]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs tracking-[0.18em] text-[#DFC08A] uppercase">
              Kichik sir
            </p>
            {styleName && colorName ? (
              <p className="text-xs text-[#9FB0CC]">
                Tanlangan uyg‘unlik: {styleName} · {colorName}
              </p>
            ) : null}
          </div>
        </div>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="font-display text-2xl leading-[1.55] font-normal text-[#F6F2EA] sm:text-3xl"
        >
          “{OUTFIT_PERSONAL_MESSAGE}”
        </motion.p>

        <div className="mt-9 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3 text-sm font-medium text-[#E3E9F4] transition hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Orqaga</span>
          </button>

          <button
            type="button"
            onClick={onNext}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#DFC08A] to-[#C8A15E] px-7 py-3 text-sm font-semibold text-[#081022] shadow-lg shadow-[#DFC08A]/15 transition hover:brightness-105 active:scale-[0.99]"
          >
            <span>Davom etish</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </motion.div>
    </section>
  );
}

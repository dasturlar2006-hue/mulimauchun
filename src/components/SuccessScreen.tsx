import { motion } from 'motion/react';
import { CalendarDays, Clock, ExternalLink, MapPin, Shirt, Sparkles, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ConfirmedSubmission } from '../types/invitation';

interface SuccessScreenProps {
  submission: ConfirmedSubmission;
  onDeleteSubmission: () => Promise<void>;
}

export function SuccessScreen({ submission, onDeleteSubmission }: SuccessScreenProps) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const displayColor = submission.outfit.customColor
    ? `${submission.outfit.colorName} (${submission.outfit.customColor})`
    : submission.outfit.colorName;

  const handleConfirmDelete = async () => {
    setDeleteError(null);
    setIsDeleting(true);
    try {
      await onDeleteSubmission();
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Ma’lumotlarni o‘chirishda xatolik yuz berdi.',
      );
      setIsDeleting(false);
    }
  };

  return (
    <section
      aria-label="Tasdiqlangan taklifnoma"
      className="relative z-10 mx-auto flex min-h-[calc(100dvh-76px)] w-full max-w-3xl flex-col justify-center px-4 py-10 sm:px-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 top-1/3 h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#DFC08A]/12 blur-[120px]"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="winter-glass relative rounded-3xl p-6 sm:p-10"
      >
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#DFC08A]/35 bg-[#DFC08A]/12 text-[#DFC08A] shadow-[0_0_32px_rgba(223,192,138,0.25)]">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="font-display text-4xl font-medium text-balance text-[#F6F2EA] sm:text-5xl">
            Unda ko‘rishguncha, Muslima! ❤️
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#C7D3E8] sm:text-base">
            Uchrashuv rejamiz muvaffaqiyatli tasdiqlandi. Shu kunni intizorlik bilan kutaman.
          </p>
        </div>

        <div className="space-y-3.5 rounded-2xl border border-[#DFC08A]/20 bg-[#081022]/75 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#DFC08A]" />
            <div>
              <p className="text-xs text-[#9FB0CC]">Uchrashuv joyi</p>
              <p className="text-sm font-semibold text-[#F6F2EA]">{submission.venue.name}</p>
              <p className="text-xs text-[#C7D3E8]">{submission.venue.address}</p>
              {submission.venue.mapUrl ? (
                <a
                  href={submission.venue.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-xs text-[#DFC08A] hover:underline"
                >
                  <span>Xaritada ochish</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
            </div>
          </div>

          <div className="flex items-start gap-3 border-t border-white/8 pt-3.5">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#DFC08A]" />
            <div>
              <p className="text-xs text-[#9FB0CC]">Sana</p>
              <p className="text-sm font-semibold text-[#F6F2EA]">{submission.formattedDate}</p>
            </div>
          </div>

          <div className="flex items-start gap-3 border-t border-white/8 pt-3.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#DFC08A]" />
            <div>
              <p className="text-xs text-[#9FB0CC]">Vaqt</p>
              <p className="text-sm font-semibold tabular-nums text-[#F6F2EA]">
                Soat {submission.time}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 border-t border-white/8 pt-3.5">
            <Shirt className="mt-0.5 h-4 w-4 shrink-0 text-[#DFC08A]" />
            <div>
              <p className="text-xs text-[#9FB0CC]">Obraz va rang</p>
              <p className="text-sm font-semibold text-[#F6F2EA]">
                {submission.outfit.styleName} · {displayColor}
              </p>
              {submission.outfit.note ? (
                <p className="mt-0.5 text-xs text-[#C7D3E8]">{submission.outfit.note}</p>
              ) : null}
            </div>
          </div>

          {submission.personalNote ? (
            <div className="border-t border-white/8 pt-3.5 text-xs leading-relaxed text-[#C7D3E8]">
              <span className="text-[#9FB0CC]">Shaxsiy izoh: </span>
              {submission.personalNote}
            </div>
          ) : null}
        </div>

        {/* Data privacy & deletion */}
        <div className="mt-7 border-t border-white/10 pt-5">
          {!confirmDeleteOpen ? (
            <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
              <p className="text-xs text-[#9FB0CC]">
                Shaxsiy tanlovlaringiz maxfiy saqlanadi.
              </p>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/12 px-4 py-2 text-xs font-medium text-[#9FB0CC] transition hover:border-rose-400/35 hover:text-rose-200"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Yuborilgan ma’lumotlarni o‘chirish</span>
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-rose-400/25 bg-rose-950/30 p-4">
              <p className="text-xs leading-relaxed text-rose-100">
                Saqlangan uchrashuv ma’lumotlari va yuklangan rasmni serverdan o‘chirishni tasdiqlaysizmi?
              </p>
              {deleteError ? <p className="mt-2 text-xs text-rose-300">{deleteError}</p> : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void handleConfirmDelete()}
                  className="min-h-[40px] rounded-xl bg-rose-500/90 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-60"
                >
                  {isDeleting ? 'O‘chirilmoqda...' : 'Ha, o‘chirish'}
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setConfirmDeleteOpen(false)}
                  className="min-h-[40px] rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-[#E3E9F4] hover:bg-white/5"
                >
                  Bekor qilish
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </section>
  );
}

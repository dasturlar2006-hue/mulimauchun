import { motion } from 'motion/react';
import { CalendarDays, Clock, Edit3, Heart, MapPin, MessageSquareHeart, Shirt, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatUzbekReadableDate } from '../data/invitationData';
import type { InvitationDraft, PageStep } from '../types/invitation';

interface ReviewScreenProps {
  authToken: string;
  draft: InvitationDraft;
  onUpdatePersonalNote: (note: string) => void;
  onEditStep: (step: PageStep) => void;
  onConfirm: () => Promise<void>;
  isSubmitting: boolean;
  submitError: string | null;
}

export function ReviewScreen({
  authToken,
  draft,
  onUpdatePersonalNote,
  onEditStep,
  onConfirm,
  isSubmitting,
  submitError,
}: ReviewScreenProps) {
  const [showQuickEditMenu, setShowQuickEditMenu] = useState(false);
  const [refPreviewUrl, setRefPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    const imgId = draft.outfit?.referenceImageId;
    if (!imgId) {
      setRefPreviewUrl(null);
      return;
    }

    let active = true;
    let url: string | null = null;
    void fetch(`/api/outfit-reference/${imgId}`, {
      credentials: 'same-origin',
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active || !blob) return;
        url = URL.createObjectURL(blob);
        setRefPreviewUrl(url);
      })
      .catch(() => null);

    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [authToken, draft.outfit?.referenceImageId]);

  const displayColor = draft.outfit
    ? draft.outfit.customColor
      ? `${draft.outfit.colorName} (${draft.outfit.customColor})`
      : draft.outfit.colorName
    : '—';

  return (
    <section
      aria-label="Yakuniy ko‘rib chiqish"
      className="relative z-10 mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 lg:py-10"
    >
      <div className="mb-8 max-w-2xl">
        <p className="text-xs tracking-[0.18em] text-[#DFC08A] uppercase">
          4-qadam · Yakuniy tekshiruv
        </p>
        <h1 className="font-display mt-1.5 text-3xl font-medium text-balance text-[#F6F2EA] sm:text-5xl">
          Uchrashuv rejamiz
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#9FB0CC] sm:text-base">
          Tasdiqlashdan oldin barcha tanlovlaringizni yana bir bor ko‘zdan kechiring. Istagan bo‘limingizni tahrirlashingiz mumkin.
        </p>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="winter-glass rounded-3xl p-5 sm:p-8"
      >
        <div className="divide-y divide-white/10">
          {/* Participant */}
          <div className="flex items-start justify-between gap-4 py-4 first:pt-0">
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DFC08A]/20 bg-[#DFC08A]/10 text-[#DFC08A]">
                <User className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs text-[#9FB0CC]">Ishtirokchi</p>
                <p className="mt-0.5 text-base font-semibold text-[#F6F2EA]">Muslima</p>
              </div>
            </div>
          </div>

          {/* Venue */}
          <div className="flex items-start justify-between gap-4 py-4">
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DFC08A]/20 bg-[#DFC08A]/10 text-[#DFC08A]">
                <MapPin className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs text-[#9FB0CC]">Tanlangan joy</p>
                <p className="mt-0.5 text-base font-semibold text-[#F6F2EA]">
                  {draft.venue?.name || 'Tanlanmagan'}
                </p>
                {draft.venue?.address ? (
                  <p className="mt-0.5 text-xs leading-relaxed text-[#C7D3E8]">
                    {draft.venue.address}
                  </p>
                ) : null}
                {draft.venue?.customNote ? (
                  <p className="mt-1 text-xs text-[#9FB0CC]">Izoh: {draft.venue.customNote}</p>
                ) : null}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onEditStep('location')}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-xs font-medium text-[#DFC08A] transition hover:border-[#DFC08A]/50 hover:bg-white/5"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Tahrirlash</span>
            </button>
          </div>

          {/* Date */}
          <div className="flex items-start justify-between gap-4 py-4">
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DFC08A]/20 bg-[#DFC08A]/10 text-[#DFC08A]">
                <CalendarDays className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs text-[#9FB0CC]">Sana</p>
                <p className="mt-0.5 text-base font-semibold text-[#F6F2EA]">
                  {draft.date ? formatUzbekReadableDate(draft.date) : 'Tanlanmagan'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onEditStep('datetime')}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-xs font-medium text-[#DFC08A] transition hover:border-[#DFC08A]/50 hover:bg-white/5"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Tahrirlash</span>
            </button>
          </div>

          {/* Time */}
          <div className="flex items-start justify-between gap-4 py-4">
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DFC08A]/20 bg-[#DFC08A]/10 text-[#DFC08A]">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs text-[#9FB0CC]">Vaqt</p>
                <p className="mt-0.5 text-base font-semibold tabular-nums text-[#F6F2EA]">
                  {draft.time ? `Soat ${draft.time}` : 'Tanlanmagan'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onEditStep('datetime')}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-xs font-medium text-[#DFC08A] transition hover:border-[#DFC08A]/50 hover:bg-white/5"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Tahrirlash</span>
            </button>
          </div>

          {/* Outfit */}
          <div className="flex items-start justify-between gap-4 py-4">
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DFC08A]/20 bg-[#DFC08A]/10 text-[#DFC08A]">
                <Shirt className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs text-[#9FB0CC]">Obraz va rang</p>
                <p className="mt-0.5 text-base font-semibold text-[#F6F2EA]">
                  {draft.outfit?.styleName || 'Tanlanmagan'}
                  <span aria-hidden="true" className="mx-2 text-[#DFC08A]">
                    ·
                  </span>
                  <span className="text-[#DFC08A]">{displayColor}</span>
                </p>
                {draft.outfit?.note ? (
                  <p className="mt-1 text-xs text-[#C7D3E8]">Izoh: {draft.outfit.note}</p>
                ) : null}
                {refPreviewUrl ? (
                  <img
                    src={refPreviewUrl}
                    alt="Obraz namunasi"
                    className="mt-2.5 h-20 w-20 rounded-xl border border-white/15 object-cover"
                  />
                ) : null}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onEditStep('outfit')}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-xs font-medium text-[#DFC08A] transition hover:border-[#DFC08A]/50 hover:bg-white/5"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Tahrirlash</span>
            </button>
          </div>

          {/* Optional personal note */}
          <div className="pt-5">
            <label
              htmlFor="review-personal-note"
              className="mb-2 flex items-center gap-2 text-xs font-medium text-[#C7D3E8]"
            >
              <MessageSquareHeart className="h-4 w-4 text-[#DFC08A]" />
              <span>Shaxsiy izoh (ixtiyoriy)</span>
            </label>
            <textarea
              id="review-personal-note"
              rows={2}
              maxLength={500}
              value={draft.personalNote}
              onChange={(e) => onUpdatePersonalNote(e.target.value)}
              placeholder="Agar qo‘shimcha tilak yoki xabar qoldirmoqchi bo‘lsangiz, shu yerga yozishingiz mumkin..."
              className="w-full rounded-xl border border-white/15 bg-[#070E1F]/85 p-3.5 text-sm text-[#F6F2EA] placeholder:text-[#6B7E9F] focus:border-[#DFC08A] focus:outline-none focus:ring-2 focus:ring-[#DFC08A]/25"
            />
          </div>
        </div>

        {submitError ? (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-rose-400/30 bg-rose-950/45 px-4 py-3 text-sm leading-relaxed text-rose-200"
          >
            {submitError}
          </div>
        ) : null}

        {showQuickEditMenu ? (
          <div className="mt-5 grid grid-cols-1 gap-2 rounded-2xl border border-white/10 bg-[#081124]/80 p-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onEditStep('location')}
              className="min-h-[42px] rounded-xl border border-white/10 px-3 text-xs font-medium text-[#F6F2EA] hover:border-[#DFC08A]/50"
            >
              Joyni o‘zgartirish
            </button>
            <button
              type="button"
              onClick={() => onEditStep('datetime')}
              className="min-h-[42px] rounded-xl border border-white/10 px-3 text-xs font-medium text-[#F6F2EA] hover:border-[#DFC08A]/50"
            >
              Sana va vaqtni o‘zgartirish
            </button>
            <button
              type="button"
              onClick={() => onEditStep('outfit')}
              className="min-h-[42px] rounded-xl border border-white/10 px-3 text-xs font-medium text-[#F6F2EA] hover:border-[#DFC08A]/50"
            >
              Obrazni o‘zgartirish
            </button>
          </div>
        ) : null}

        <div className="mt-7 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => setShowQuickEditMenu((prev) => !prev)}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3 text-sm font-medium text-[#E3E9F4] transition hover:bg-white/10 disabled:opacity-50"
          >
            <Edit3 className="h-4 w-4" />
            <span>O‘zgartirish</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void onConfirm()}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#DFC08A] to-[#C8A15E] px-8 py-3 text-sm font-semibold text-[#081022] shadow-lg shadow-[#DFC08A]/20 transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Heart className="h-4 w-4 fill-current" />
            <span>{isSubmitting ? 'Yuborilmoqda...' : 'Tasdiqlash ❤️'}</span>
          </button>
        </div>
      </motion.div>
    </section>
  );
}

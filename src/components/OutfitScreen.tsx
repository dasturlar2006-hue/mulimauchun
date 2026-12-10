import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, ImagePlus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { OUTFIT_COLORS, OUTFIT_STYLES } from '../data/invitationData';
import type { OutfitSelection } from '../types/invitation';
import { StyleIllustration } from './StyleIllustration';

interface OutfitScreenProps {
  authToken: string;
  value: OutfitSelection | null;
  onChange: (outfit: OutfitSelection) => void;
  onBack: () => void;
  onNext: () => void;
}

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export function OutfitScreen({
  authToken,
  value,
  onChange,
  onBack,
  onNext,
}: OutfitScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [styleId, setStyleId] = useState(value?.styleId || '');
  const [colorId, setColorId] = useState(value?.colorId || '');
  const [customColor, setCustomColor] = useState(value?.customColor || '');
  const [note, setNote] = useState(value?.note || '');
  const [referenceImageId, setReferenceImageId] = useState<string | null>(
    value?.referenceImageId ?? null,
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const selectedStyle = OUTFIT_STYLES.find((s) => s.id === styleId);
  const selectedColor = OUTFIT_COLORS.find((c) => c.id === colorId);

  // Sync draft upward whenever fields change and both style + color exist
  const syncSelection = (
    nextStyleId: string,
    nextColorId: string,
    nextCustomColor: string,
    nextNote: string,
    nextImageId: string | null,
  ) => {
    const st = OUTFIT_STYLES.find((s) => s.id === nextStyleId);
    const col = OUTFIT_COLORS.find((c) => c.id === nextColorId);
    if (st && col) {
      onChange({
        styleId: st.id,
        styleName: st.name,
        colorId: col.id,
        colorName: col.name,
        ...(col.id === 'other' && nextCustomColor.trim()
          ? { customColor: nextCustomColor.trim() }
          : {}),
        ...(nextNote.trim() ? { note: nextNote.trim() } : {}),
        referenceImageId: nextImageId,
      });
    }
  };

  // Load authenticated preview image when returning to edit
  useEffect(() => {
    if (!referenceImageId || previewUrl) return;
    let active = true;
    let createdUrl: string | null = null;

    void fetch(`/api/outfit-reference/${referenceImageId}`, {
      credentials: 'same-origin',
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active || !blob) return;
        createdUrl = URL.createObjectURL(blob);
        setPreviewUrl(createdUrl);
      })
      .catch(() => {
        // ignore preview fetch error
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [authToken, previewUrl, referenceImageId]);

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setUploadError('Faqat JPEG, PNG yoki WebP formatdagi rasm yuklash mumkin.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError('Rasm hajmi 4 MB dan oshmasligi kerak.');
      return;
    }

    setIsUploading(true);
    try {
      const response = await fetch('/api/outfit-reference', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': file.type,
        },
        body: file,
      });

      const data = (await response.json().catch(() => null)) as {
        imageId?: string;
        error?: string;
      } | null;

      if (!response.ok || !data?.imageId) {
        setUploadError(data?.error || 'Rasmni yuklab bo‘lmadi.');
        return;
      }

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const localUrl = URL.createObjectURL(file);
      setPreviewUrl(localUrl);
      setReferenceImageId(data.imageId);
      syncSelection(styleId, colorId, customColor, note, data.imageId);
    } catch {
      setUploadError('Rasm yuklashda tarmoq xatoligi yuz berdi.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveImage = async () => {
    const idToDelete = referenceImageId;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setReferenceImageId(null);
    syncSelection(styleId, colorId, customColor, note, null);

    if (idToDelete) {
      await fetch(`/api/outfit-reference/${idToDelete}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => null);
    }
  };

  const handleContinue = () => {
    if (!styleId) {
      setValidationError('Iltimos, obraz uslublaridan birini tanlang.');
      return;
    }
    if (!colorId) {
      setValidationError('Iltimos, obraz rangini tanlang.');
      return;
    }
    if (colorId === 'other' && !customColor.trim()) {
      setValidationError('Iltimos, "Boshqa" rang nomini yozing.');
      return;
    }
    setValidationError(null);
    syncSelection(styleId, colorId, customColor, note, referenceImageId);
    onNext();
  };

  return (
    <section
      aria-label="Obraz va stil tanlash"
      className="relative z-10 mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-10"
    >
      <div className="mb-8 max-w-2xl">
        <p className="text-xs tracking-[0.18em] text-[#DFC08A] uppercase">
          3-qadam · Obraz va rang
        </p>
        <h1 className="font-display mt-1.5 text-3xl font-medium text-balance text-[#F6F2EA] sm:text-5xl">
          Uchrashuvga qanday obrazda kelmoqchisan?
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#9FB0CC] sm:text-base">
          Yoqqan uslub va rangni tanlang. Xohlasangiz, namunaviy rasm yoki shaxsiy izoh ham qo‘shishingiz mumkin.
        </p>
      </div>

      {/* Style options grid */}
      <div className="mb-9">
        <h2 className="mb-4 text-sm font-semibold text-[#C7D3E8]">1. Obraz uslubi</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {OUTFIT_STYLES.map((style, index) => {
            const isSelected = styleId === style.id;
            return (
              <motion.button
                key={style.id}
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03, duration: 0.35 }}
                onClick={() => {
                  setStyleId(style.id);
                  setValidationError(null);
                  syncSelection(style.id, colorId, customColor, note, referenceImageId);
                }}
                aria-pressed={isSelected}
                className={`relative flex flex-col rounded-2xl border p-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC08A] ${
                  isSelected
                    ? 'border-[#DFC08A] bg-[#122245]/95 shadow-[0_0_28px_-10px_rgba(223,192,138,0.4)]'
                    : 'border-white/10 bg-[#0B152C]/80 hover:border-[#DFC08A]/40'
                }`}
              >
                <StyleIllustration styleId={style.id} accentHex={style.accentHex} />

                {isSelected ? (
                  <div className="absolute right-5 top-5 flex h-7 w-7 items-center justify-center rounded-full bg-[#DFC08A] text-[#081022] shadow">
                    <Check className="h-4 w-4 stroke-[2.5]" />
                  </div>
                ) : null}

                <div className="mt-3 px-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-2xl font-medium text-[#F6F2EA]">
                      {style.name}
                    </h3>
                  </div>
                  <p className="text-xs font-medium text-[#DFC08A]">{style.subtitle}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#9FB0CC]">
                    {style.description}
                  </p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Color options + Notes + Upload */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="winter-glass rounded-3xl p-5 sm:p-7 lg:col-span-6">
          <h2 className="mb-4 text-sm font-semibold text-[#C7D3E8]">2. Asosiy rang</h2>
          <div className="grid grid-cols-3 gap-2.5">
            {OUTFIT_COLORS.map((color) => {
              const isSelected = colorId === color.id;
              return (
                <button
                  key={color.id}
                  type="button"
                  onClick={() => {
                    setColorId(color.id);
                    setValidationError(null);
                    syncSelection(styleId, color.id, customColor, note, referenceImageId);
                  }}
                  aria-pressed={isSelected}
                  className={`flex min-h-[52px] items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC08A] ${
                    isSelected
                      ? 'border-[#DFC08A] bg-[#14254B]'
                      : 'border-white/10 bg-[#081124]/75 hover:border-[#DFC08A]/40'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-5 w-5 shrink-0 rounded-full border"
                    style={{
                      background: color.swatchHex,
                      borderColor: color.borderHex || 'rgba(255,255,255,0.2)',
                    }}
                  />
                  <span className="min-w-0 truncate text-xs font-medium text-[#F6F2EA]">
                    {color.name}
                  </span>
                </button>
              );
            })}
          </div>

          {colorId === 'other' ? (
            <div className="mt-4">
              <label htmlFor="custom-color-input" className="mb-1.5 block text-xs font-medium text-[#C7D3E8]">
                Qaysi rangni tanlaysiz? *
              </label>
              <input
                id="custom-color-input"
                type="text"
                maxLength={80}
                value={customColor}
                onChange={(e) => {
                  const next = e.target.value;
                  setCustomColor(next);
                  syncSelection(styleId, colorId, next, note, referenceImageId);
                }}
                placeholder="Masalan: Zumrad yashil yoki moviy"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#070E1F]/85 px-4 py-2.5 text-sm text-[#F6F2EA] placeholder:text-[#6B7E9F] focus:border-[#DFC08A] focus:outline-none focus:ring-2 focus:ring-[#DFC08A]/25"
              />
            </div>
          ) : null}

          {selectedStyle || selectedColor ? (
            <div className="mt-5 rounded-2xl border border-[#DFC08A]/20 bg-[#081022]/75 px-4 py-3 text-xs text-[#C7D3E8]">
              <span className="text-[#9FB0CC]">Tanlovingiz: </span>
              <span className="font-semibold text-[#F6F2EA]">
                {selectedStyle ? selectedStyle.name : 'Uslub tanlanmadi'}
              </span>
              <span aria-hidden="true" className="mx-2 text-[#DFC08A]">
                ·
              </span>
              <span className="font-semibold text-[#DFC08A]">
                {selectedColor
                  ? selectedColor.id === 'other' && customColor.trim()
                    ? customColor.trim()
                    : selectedColor.name
                  : 'Rang tanlanmadi'}
              </span>
            </div>
          ) : null}
        </div>

        <div className="winter-glass flex flex-col justify-between rounded-3xl p-5 sm:p-7 lg:col-span-6">
          <div>
            <h2 className="mb-4 text-sm font-semibold text-[#C7D3E8]">
              3. Shaxsiy istaklar va namuna (ixtiyoriy)
            </h2>
            <label htmlFor="outfit-note" className="mb-1.5 block text-xs text-[#9FB0CC]">
              Kiyim yoki aksessuar bo‘yicha qo‘shimcha fikr
            </label>
            <textarea
              id="outfit-note"
              rows={3}
              maxLength={400}
              value={note}
              onChange={(e) => {
                const next = e.target.value;
                setNote(next);
                syncSelection(styleId, colorId, customColor, next, referenceImageId);
              }}
              placeholder="Masalan: Uzun krem rangli palto va issiq sharf bilan..."
              className="w-full rounded-xl border border-white/15 bg-[#070E1F]/85 p-3.5 text-sm text-[#F6F2EA] placeholder:text-[#6B7E9F] focus:border-[#DFC08A] focus:outline-none focus:ring-2 focus:ring-[#DFC08A]/25"
            />

            <div className="mt-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageUpload}
                className="hidden"
              />

              {!referenceImageId ? (
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl border border-dashed border-[#DFC08A]/35 bg-[#081124]/60 px-4 py-3 text-xs font-medium text-[#DFC08A] transition hover:border-[#DFC08A]/70 hover:bg-[#101F40] disabled:opacity-60"
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>
                    {isUploading
                      ? 'Rasm tekshirilmoqda va yuklanmoqda...'
                      : 'Obraz namunasini yuklash (JPEG/PNG/WebP, max 4 MB)'}
                  </span>
                </button>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DFC08A]/30 bg-[#081124]/80 p-3">
                  <div className="flex items-center gap-3">
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt="Yuklangan obraz namunasi"
                        className="h-14 w-14 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-[#132245] text-xs text-[#DFC08A]">
                        Rasm
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-medium text-[#F6F2EA]">Namuna rasm yuklandi</p>
                      <p className="text-[11px] text-[#9FB0CC]">Xavfsiz serverda saqlandi</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    aria-label="Yuklangan rasmni o‘chirish"
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-rose-400/25 text-rose-300 transition hover:bg-rose-950/50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}

              {uploadError ? (
                <p className="mt-2 text-xs text-rose-300">{uploadError}</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {validationError ? (
        <p role="alert" className="mt-5 rounded-xl border border-rose-400/25 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
          {validationError}
        </p>
      ) : null}

      <div className="mt-8 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center">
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
          onClick={handleContinue}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#DFC08A] to-[#C8A15E] px-7 py-3 text-sm font-semibold text-[#081022] shadow-lg shadow-[#DFC08A]/15 transition hover:brightness-105 active:scale-[0.99]"
        >
          <span>Keyingi sahifa</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}

import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, ExternalLink, MapPin, PenLine } from 'lucide-react';
import { useState } from 'react';
import { VENUE_OPTIONS } from '../data/invitationData';
import type { SelectedVenue } from '../types/invitation';

interface LocationScreenProps {
  value: SelectedVenue | null;
  onChange: (venue: SelectedVenue) => void;
  onBack: () => void;
  onNext: () => void;
}

export function LocationScreen({ value, onChange, onBack, onNext }: LocationScreenProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [isCustomOpen, setIsCustomOpen] = useState(Boolean(value?.isCustom));
  const [customName, setCustomName] = useState(value?.isCustom ? value.name : '');
  const [customAddress, setCustomAddress] = useState(value?.isCustom ? value.address : '');
  const [customNote, setCustomNote] = useState(value?.isCustom ? value.customNote || '' : '');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSelectPreset = (venueId: string) => {
    const found = VENUE_OPTIONS.find((v) => v.id === venueId);
    if (!found) return;
    setIsCustomOpen(false);
    setValidationError(null);
    onChange({
      id: found.id,
      name: found.name,
      address: found.address,
      isCustom: false,
      mapUrl: found.mapUrl,
    });
  };

  const handleSelectCustomMode = () => {
    setIsCustomOpen(true);
    setValidationError(null);
    onChange({
      id: 'custom',
      name: customName.trim(),
      address: customAddress.trim() || 'Toshkent (kelishilgan manzil)',
      isCustom: true,
      customNote: customNote.trim() || undefined,
    });
  };

  const updateCustomVenue = (nextName: string, nextAddress: string, nextNote: string) => {
    setCustomName(nextName);
    setCustomAddress(nextAddress);
    setCustomNote(nextNote);
    setValidationError(null);
    onChange({
      id: 'custom',
      name: nextName.trim(),
      address: nextAddress.trim() || 'Toshkent (kelishilgan manzil)',
      isCustom: true,
      customNote: nextNote.trim() || undefined,
    });
  };

  const handleContinue = () => {
    if (!value) {
      setValidationError('Iltimos, uchrashuv uchun maskanlardan birini tanlang yoki o‘zingiz taklif qiling.');
      return;
    }
    if (value.isCustom && !value.name.trim()) {
      setValidationError('Iltimos, o‘zingiz taklif qilayotgan joy nomini yozing.');
      return;
    }
    setValidationError(null);
    onNext();
  };

  return (
    <section
      aria-label="Joy tanlash"
      className="relative z-10 mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-10"
    >
      <div className="mb-8 max-w-2xl">
        <p className="text-xs tracking-[0.18em] text-[#DFC08A] uppercase">
          1-qadam · Maskan
        </p>
        <h1 className="font-display mt-1.5 text-3xl font-medium text-balance text-[#F6F2EA] sm:text-5xl">
          Uchrashuvimiz uchun joy tanlaymizmi?
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#9FB0CC] sm:text-base">
          Toshkentdagi qishki oqshom uchun shinam maskanlardan birini tanlang yoki o‘zingizga yoqqan joyni taklif qiling.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {VENUE_OPTIONS.map((venue, index) => {
          const isSelected = !isCustomOpen && value?.id === venue.id;
          const imgFailed = Boolean(failedImages[venue.id]);

          return (
            <motion.div
              key={venue.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className={`group relative flex flex-col overflow-hidden rounded-2xl border transition ${
                isSelected
                  ? 'border-[#DFC08A] bg-[#112144]/90 shadow-[0_0_32px_-8px_rgba(223,192,138,0.35)]'
                  : 'border-white/10 bg-[#0B152C]/80 hover:border-[#DFC08A]/40'
              }`}
            >
              <button
                type="button"
                onClick={() => handleSelectPreset(venue.id)}
                aria-pressed={isSelected}
                className="flex flex-1 flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#DFC08A]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0E1A36]">
                  {!imgFailed ? (
                    <img
                      src={venue.imageUrl}
                      alt={venue.name}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={() => setFailedImages((prev) => ({ ...prev, [venue.id]: true }))}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#122245] to-[#081022] p-6 text-center">
                      <MapPin className="mb-2 h-7 w-7 text-[#DFC08A]" />
                      <span className="font-display text-xl text-[#F6F2EA]">{venue.name}</span>
                    </div>
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#081022]/85 via-[#081022]/15 to-transparent"
                  />
                  {isSelected ? (
                    <div className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#DFC08A] text-[#081022] shadow-md">
                      <Check className="h-4 w-4 stroke-[2.5]" />
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs text-[#DFC08A]/90">{venue.district}</p>
                  <h2 className="font-display mt-1 text-2xl font-medium text-[#F6F2EA]">
                    {venue.name}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-[#9FB0CC]">
                    {venue.address}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-[#D7E0F0]">
                    {venue.description}
                  </p>
                </div>
              </button>

              <div className="flex items-center justify-between border-t border-white/10 px-5 py-3">
                <a
                  href={venue.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-[#DFC08A] transition hover:text-[#F6E4C1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC08A]"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Xaritada ko‘rish</span>
                  <ExternalLink className="h-3 w-3" />
                </a>

                <button
                  type="button"
                  onClick={() => handleSelectPreset(venue.id)}
                  className={`min-h-[36px] rounded-lg px-3.5 text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-[#DFC08A] text-[#081022]'
                      : 'border border-white/15 text-[#F6F2EA] hover:border-[#DFC08A]/50'
                  }`}
                >
                  {isSelected ? 'Tanlangan' : 'Tanlash'}
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Custom venue suggestion */}
      <div
        className={`mt-6 rounded-2xl border p-5 transition sm:p-6 ${
          isCustomOpen
            ? 'border-[#DFC08A] bg-[#112144]/90 shadow-[0_0_28px_-10px_rgba(223,192,138,0.35)]'
            : 'border-white/10 bg-[#0B152C]/75 hover:border-[#DFC08A]/35'
        }`}
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DFC08A]/25 bg-[#DFC08A]/10 text-[#DFC08A]">
              <PenLine className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-medium text-[#F6F2EA]">
                Boshqa joy taklif qilaman
              </h2>
              <p className="text-xs text-[#9FB0CC]">
                O‘zingiz xohlagan kafe, restoran yoki sayr maskani nomini yozishingiz mumkin.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSelectCustomMode}
            className={`min-h-[44px] shrink-0 rounded-xl px-5 py-2 text-xs font-semibold transition ${
              isCustomOpen
                ? 'bg-[#DFC08A] text-[#081022]'
                : 'border border-[#DFC08A]/30 bg-[#DFC08A]/10 text-[#DFC08A] hover:bg-[#DFC08A]/20'
            }`}
          >
            {isCustomOpen ? 'Tanlangan' : 'O‘zim yozaman'}
          </button>
        </div>

        {isCustomOpen ? (
          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
            <div>
              <label htmlFor="custom-venue-name" className="mb-1.5 block text-xs font-medium text-[#C7D3E8]">
                Maskan nomi *
              </label>
              <input
                id="custom-venue-name"
                type="text"
                maxLength={120}
                value={customName}
                onChange={(e) => updateCustomVenue(e.target.value, customAddress, customNote)}
                placeholder="Masalan: Bon! yoki Magic City"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#070E1F]/85 px-4 py-2.5 text-sm text-[#F6F2EA] placeholder:text-[#6B7E9F] focus:border-[#DFC08A] focus:outline-none focus:ring-2 focus:ring-[#DFC08A]/25"
              />
            </div>
            <div>
              <label htmlFor="custom-venue-address" className="mb-1.5 block text-xs font-medium text-[#C7D3E8]">
                Manzil yoki mo‘ljal (ixtiyoriy)
              </label>
              <input
                id="custom-venue-address"
                type="text"
                maxLength={240}
                value={customAddress}
                onChange={(e) => updateCustomVenue(customName, e.target.value, customNote)}
                placeholder="Masalan: Amir Temur xiyoboni yaqinida"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#070E1F]/85 px-4 py-2.5 text-sm text-[#F6F2EA] placeholder:text-[#6B7E9F] focus:border-[#DFC08A] focus:outline-none focus:ring-2 focus:ring-[#DFC08A]/25"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="custom-venue-note" className="mb-1.5 block text-xs font-medium text-[#C7D3E8]">
                Qo‘shimcha izoh (ixtiyoriy)
              </label>
              <input
                id="custom-venue-note"
                type="text"
                maxLength={300}
                value={customNote}
                onChange={(e) => updateCustomVenue(customName, customAddress, e.target.value)}
                placeholder="U yerning muhiti yoki qaysi filiali qulayligi haqida"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#070E1F]/85 px-4 py-2.5 text-sm text-[#F6F2EA] placeholder:text-[#6B7E9F] focus:border-[#DFC08A] focus:outline-none focus:ring-2 focus:ring-[#DFC08A]/25"
              />
            </div>
          </div>
        ) : null}
      </div>

      {validationError ? (
        <p role="alert" className="mt-4 rounded-xl border border-rose-400/25 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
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

import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatUzbekReadableDate,
  UZBEK_MONTHS,
  UZBEK_WEEKDAYS_SHORT,
} from '../data/invitationData';

interface DateTimeScreenProps {
  dateValue: string | null;
  timeValue: string | null;
  onChangeDate: (date: string) => void;
  onChangeTime: (time: string) => void;
  onBack: () => void;
  onNext: () => void;
}

const HOURS = Array.from({ length: 15 }, (_, i) => String(i + 9).padStart(2, '0')); // 09..23
const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];
const QUICK_TIMES = ['16:00', '17:00', '18:00', '18:30', '19:00', '20:00'];

function getTashkentToday(): { year: number; month: number; day: number; iso: string } {
  const now = new Date();
  const tashkent = new Date(now.getTime() + 5 * 60 * 60 * 1000);
  const year = tashkent.getUTCFullYear();
  const month = tashkent.getUTCMonth();
  const day = tashkent.getUTCDate();
  const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, iso };
}

export function DateTimeScreen({
  dateValue,
  timeValue,
  onChangeDate,
  onChangeTime,
  onBack,
  onNext,
}: DateTimeScreenProps) {
  const today = useMemo(() => getTashkentToday(), []);

  const initialMonth = dateValue ? Number(dateValue.split('-')[1]) - 1 : today.month;
  const initialYear = dateValue ? Number(dateValue.split('-')[0]) : today.year;

  const [viewYear, setViewYear] = useState(initialYear);
  const [viewMonth, setViewMonth] = useState(initialMonth);
  const [validationError, setValidationError] = useState<string | null>(null);

  const selectedHour = timeValue ? timeValue.split(':')[0] : null;
  const selectedMinute = timeValue ? timeValue.split(':')[1] : null;

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(Date.UTC(viewYear, viewMonth, 1));
    // Monday = 0 ... Sunday = 6
    const jsDay = firstDayOfMonth.getUTCDay();
    const startOffset = jsDay === 0 ? 6 : jsDay - 1;
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();

    const cells: Array<{ day: number; iso: string; isFutureOrToday: boolean } | null> = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        day: d,
        iso,
        isFutureOrToday: iso >= today.iso,
      });
    }
    return cells;
  }, [today.iso, viewMonth, viewYear]);

  const canGoPrevMonth =
    viewYear > today.year || (viewYear === today.year && viewMonth > today.month);

  const goPrevMonth = () => {
    if (!canGoPrevMonth) return;
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goPrevYear = () => {
    if (viewYear <= today.year) return;
    const nextY = viewYear - 1;
    setViewYear(nextY);
    if (nextY === today.year && viewMonth < today.month) {
      setViewMonth(today.month);
    }
  };

  const goNextYear = () => {
    if (viewYear >= today.year + 2) return;
    setViewYear((y) => y + 1);
  };

  const handleHourPick = (hour: string) => {
    setValidationError(null);
    const minute = selectedMinute ?? '00';
    onChangeTime(`${hour}:${minute}`);
  };

  const handleMinutePick = (minute: string) => {
    setValidationError(null);
    const hour = selectedHour ?? '18';
    onChangeTime(`${hour}:${minute}`);
  };

  const handleContinue = () => {
    if (!dateValue) {
      setValidationError('Iltimos, taqvimdan uchrashuv sanasini tanlang.');
      return;
    }
    if (!timeValue) {
      setValidationError('Iltimos, uchrashuv vaqtini (soat va daqiqa) tanlang.');
      return;
    }
    setValidationError(null);
    onNext();
  };

  return (
    <section
      aria-label="Sana va vaqt tanlash"
      className="relative z-10 mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:py-10"
    >
      <div className="mb-8 max-w-2xl">
        <p className="text-xs tracking-[0.18em] text-[#DFC08A] uppercase">
          2-qadam · Sana va vaqt
        </p>
        <h1 className="font-display mt-1.5 text-3xl font-medium text-balance text-[#F6F2EA] sm:text-5xl">
          Qachon uchrashamiz?
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#9FB0CC] sm:text-base">
          O‘zingiz uchun eng qulay kun va soatni tanlang. Faqat oldindagi kunlar ochiq.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Calendar card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="winter-glass rounded-3xl p-5 sm:p-7 lg:col-span-7"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrevMonth}
                disabled={!canGoPrevMonth}
                aria-label="Oldingi oy"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 text-[#F6F2EA] transition hover:border-[#DFC08A]/50 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[110px] text-center text-base font-semibold text-[#F6F2EA]">
                {UZBEK_MONTHS[viewMonth]}
              </span>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Keyingi oy"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 text-[#F6F2EA] transition hover:border-[#DFC08A]/50"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrevYear}
                disabled={viewYear <= today.year}
                aria-label="Oldingi yil"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 text-[#C7D3E8] transition hover:border-[#DFC08A]/50 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[54px] text-center text-sm font-semibold tabular-nums text-[#DFC08A]">
                {viewYear}
              </span>
              <button
                type="button"
                onClick={goNextYear}
                disabled={viewYear >= today.year + 2}
                aria-label="Keyingi yil"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 text-[#C7D3E8] transition hover:border-[#DFC08A]/50 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mb-2 grid grid-cols-7 gap-1.5 text-center">
            {UZBEK_WEEKDAYS_SHORT.map((day) => (
              <div
                key={day}
                className="py-1 text-xs font-medium tracking-wide text-[#9FB0CC]"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-11" />;
              }

              const isSelected = dateValue === cell.iso;
              const isToday = cell.iso === today.iso;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={!cell.isFutureOrToday}
                  onClick={() => {
                    setValidationError(null);
                    onChangeDate(cell.iso);
                  }}
                  aria-label={formatUzbekReadableDate(cell.iso)}
                  aria-pressed={isSelected}
                  className={`relative flex h-11 w-full items-center justify-center rounded-xl text-sm font-medium tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC08A] ${
                    isSelected
                      ? 'bg-[#DFC08A] font-semibold text-[#081022] shadow-md shadow-[#DFC08A]/25'
                      : cell.isFutureOrToday
                        ? 'border border-white/8 bg-[#0A1328]/70 text-[#F6F2EA] hover:border-[#DFC08A]/50 hover:bg-[#132347]'
                        : 'cursor-not-allowed text-[#4A5A78]/60'
                  }`}
                >
                  <span>{cell.day}</span>
                  {isToday && !isSelected ? (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1.5 h-1 w-1 rounded-full bg-[#DFC08A]"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Time picker card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.06, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="winter-glass flex flex-col justify-between rounded-3xl p-5 sm:p-7 lg:col-span-5"
        >
          <div>
            <div className="mb-4 flex items-center gap-2 border-b border-white/10 pb-4">
              <Clock className="h-4 w-4 text-[#DFC08A]" />
              <h2 className="font-display text-2xl font-medium text-[#F6F2EA]">
                Uchrashuv vaqti
              </h2>
            </div>

            <p className="mb-2.5 text-xs font-medium text-[#9FB0CC]">Tezkor tanlov</p>
            <div className="mb-5 grid grid-cols-3 gap-2">
              {QUICK_TIMES.map((qt) => {
                const active = timeValue === qt;
                return (
                  <button
                    key={qt}
                    type="button"
                    onClick={() => {
                      setValidationError(null);
                      onChangeTime(qt);
                    }}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold tabular-nums transition ${
                      active
                        ? 'bg-[#DFC08A] text-[#081022]'
                        : 'border border-white/10 bg-[#0A1328]/75 text-[#E3E9F4] hover:border-[#DFC08A]/45'
                    }`}
                  >
                    {qt}
                  </button>
                );
              })}
            </div>

            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-medium text-[#9FB0CC]">Soat</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {HOURS.map((hr) => {
                    const active = selectedHour === hr;
                    return (
                      <button
                        key={hr}
                        type="button"
                        onClick={() => handleHourPick(hr)}
                        className={`min-h-[38px] rounded-lg text-xs font-medium tabular-nums transition ${
                          active
                            ? 'bg-[#DFC08A] font-semibold text-[#081022]'
                            : 'border border-white/8 bg-[#0A1328]/60 text-[#D7E0F0] hover:border-[#DFC08A]/45'
                        }`}
                      >
                        {hr}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-medium text-[#9FB0CC]">Daqiqa</p>
                <div className="grid grid-cols-6 gap-1.5">
                  {MINUTES.map((min) => {
                    const active = selectedMinute === min;
                    return (
                      <button
                        key={min}
                        type="button"
                        onClick={() => handleMinutePick(min)}
                        className={`min-h-[38px] rounded-lg text-xs font-medium tabular-nums transition ${
                          active
                            ? 'bg-[#DFC08A] font-semibold text-[#081022]'
                            : 'border border-white/8 bg-[#0A1328]/60 text-[#D7E0F0] hover:border-[#DFC08A]/45'
                        }`}
                      >
                        :{min}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-[#DFC08A]/25 bg-[#081022]/75 p-4">
            <div className="flex items-center gap-2 text-xs text-[#DFC08A]">
              <CalendarDays className="h-3.5 w-3.5" />
              <span>Tanlangan vaqt</span>
            </div>
            <p className="mt-1.5 text-sm font-medium text-[#F6F2EA]">
              {dateValue ? formatUzbekReadableDate(dateValue) : 'Sana hali tanlanmadi'}
            </p>
            <p className="mt-0.5 text-sm tabular-nums text-[#C7D3E8]">
              {timeValue ? `Soat ${timeValue}` : 'Vaqt hali tanlanmadi'}
            </p>
          </div>
        </motion.div>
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

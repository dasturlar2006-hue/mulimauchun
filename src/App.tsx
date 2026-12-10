import { AnimatePresence, motion } from 'motion/react';
import { LogOut } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DateTimeScreen } from './components/DateTimeScreen';
import { LetterScreen } from './components/LetterScreen';
import { LocationScreen } from './components/LocationScreen';
import { LoginScreen } from './components/LoginScreen';
import { MusicPlayer } from './components/MusicPlayer';
import { OpeningScreen } from './components/OpeningScreen';
import { OutfitMessageScreen } from './components/OutfitMessageScreen';
import { OutfitScreen } from './components/OutfitScreen';
import { ReviewScreen } from './components/ReviewScreen';
import { SnowCanvas } from './components/SnowCanvas';
import { SuccessScreen } from './components/SuccessScreen';
import type {
  ConfirmedSubmission,
  InvitationDraft,
  OutfitSelection,
  PageStep,
  SelectedVenue,
} from './types/invitation';

const STEP_LABELS: Record<PageStep, string> = {
  opening: '',
  login: '',
  letter: '1 / 6 · Maktub',
  location: '2 / 6 · Joy',
  datetime: '3 / 6 · Sana va vaqt',
  outfit: '4 / 6 · Obraz',
  outfitMessage: '5 / 6 · Eslatma',
  review: '6 / 6 · Tasdiqlash',
  success: 'Tasdiqlandi',
};

const RESUMABLE_DRAFT_STEPS = new Set<PageStep>([
  'letter',
  'location',
  'datetime',
  'outfit',
  'outfitMessage',
  'review',
]);

interface ServerDraftPayload {
  venue?: SelectedVenue | null;
  date?: string | null;
  time?: string | null;
  outfit?: OutfitSelection | null;
  personalNote?: string;
  currentStep?: PageStep;
}

function createInitialDraft(): InvitationDraft {
  return {
    venue: null,
    date: null,
    time: null,
    outfit: null,
    personalNote: '',
  };
}

function normalizeClientDraft(raw?: ServerDraftPayload | null): InvitationDraft {
  if (!raw) return createInitialDraft();
  return {
    venue: raw.venue ?? null,
    date: raw.date ?? null,
    time: raw.time ?? null,
    outfit: raw.outfit ?? null,
    personalNote: typeof raw.personalNote === 'string' ? raw.personalNote : '',
  };
}

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function App() {
  const [step, setStep] = useState<PageStep>('opening');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [accessKeyRequired, setAccessKeyRequired] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);

  const [draft, setDraft] = useState<InvitationDraft>(createInitialDraft);
  const [submissionId, setSubmissionId] = useState<string>(() => generateUuidV4());
  const [confirmedSubmission, setConfirmedSubmission] = useState<ConfirmedSubmission | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const lastSyncedPayloadRef = useRef<string>('');

  const initialUrlAccessKey = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const queryKey = params.get('key') || params.get('access') || params.get('token');
    if (queryKey) return queryKey.trim();

    const pathMatch = window.location.pathname.match(/^\/taklif\/([^/]+)$/);
    return pathMatch ? decodeURIComponent(pathMatch[1]) : '';
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/invite/config', { credentials: 'same-origin' })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP_${res.status}`);
        }
        return (await res.json()) as {
          accessKeyRequired?: boolean;
          authenticated?: boolean;
          token?: string;
          draft?: ServerDraftPayload | null;
          submission?: ConfirmedSubmission | null;
        };
      })
      .then((data) => {
        if (!active || !data) return;
        setConfigError(null);
        setAccessKeyRequired(Boolean(data.accessKeyRequired));
        if (data.authenticated && data.token) {
          setAuthToken(data.token);
          if (data.submission) {
            setConfirmedSubmission(data.submission);
            setStep('success');
            return;
          }
          const restoredDraft = normalizeClientDraft(data.draft);
          const resumedStep =
            data.draft?.currentStep && RESUMABLE_DRAFT_STEPS.has(data.draft.currentStep)
              ? data.draft.currentStep
              : 'letter';
          lastSyncedPayloadRef.current = JSON.stringify({
            ...restoredDraft,
            currentStep: resumedStep,
          });
          setDraft(restoredDraft);
          setStep(resumedStep);
        }
      })
      .catch(() => {
        if (!active) return;
        setConfigError(
          'Server xizmati vaqtincha ishlamayapti. Iltimos, birozdan so‘ng qayta urinib ko‘ring.',
        );
      });

    return () => {
      active = false;
    };
  }, []);

  // Persist current visitor's in-progress selections to their isolated server session
  useEffect(() => {
    if (!authToken || !RESUMABLE_DRAFT_STEPS.has(step) || confirmedSubmission) return;
    const payloadObj = { ...draft, currentStep: step };
    const serialized = JSON.stringify(payloadObj);
    if (serialized === lastSyncedPayloadRef.current) return;

    const timer = window.setTimeout(() => {
      lastSyncedPayloadRef.current = serialized;
      void fetch('/api/invitation/draft', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: serialized,
      }).catch(() => null);
    }, 150);

    return () => {
      window.clearTimeout(timer);
    };
  }, [authToken, confirmedSubmission, draft, step]);

  // Track first user interaction to start subtle audio gently
  useEffect(() => {
    if (hasInteracted) return;
    const markInteracted = () => setHasInteracted(true);
    window.addEventListener('pointerdown', markInteracted, { once: true });
    window.addEventListener('keydown', markInteracted, { once: true });
    return () => {
      window.removeEventListener('pointerdown', markInteracted);
      window.removeEventListener('keydown', markInteracted);
    };
  }, [hasInteracted]);

  const handleOpeningComplete = useCallback(() => {
    setStep((prev) => (prev === 'opening' ? 'login' : prev));
  }, []);

  const handleLoginSuccess = async (token: string) => {
    const cleanDraft = createInitialDraft();
    lastSyncedPayloadRef.current = JSON.stringify({ ...cleanDraft, currentStep: 'letter' });
    setDraft(cleanDraft);
    setConfirmedSubmission(null);
    setSubmissionId(generateUuidV4());
    setSubmitError(null);
    setAuthToken(token);
    setHasInteracted(true);

    try {
      const res = await fetch('/api/invitation/status', {
        credentials: 'same-origin',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as {
          draft?: ServerDraftPayload | null;
          submission?: ConfirmedSubmission | null;
        };
        if (data.submission) {
          setConfirmedSubmission(data.submission);
          setStep('success');
          return;
        }
        if (data.draft) {
          const sessionDraft = normalizeClientDraft(data.draft);
          lastSyncedPayloadRef.current = JSON.stringify({
            ...sessionDraft,
            currentStep: 'letter',
          });
          setDraft(sessionDraft);
        }
      }
    } catch {
      // ignore status check failure and proceed to letter with clean draft
    }

    setStep('letter');
  };

  const handleLogout = async () => {
    const currentToken = authToken;
    lastSyncedPayloadRef.current = '';
    setAuthToken(null);
    setConfirmedSubmission(null);
    setDraft(createInitialDraft());
    setSubmissionId(generateUuidV4());
    setSubmitError(null);
    setStep('login');

    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
      },
    }).catch(() => null);
  };

  const handleConfirmInvitation = async () => {
    if (!authToken || isSubmitting) return;
    if (!draft.venue || !draft.date || !draft.time || !draft.outfit) {
      setSubmitError('Iltimos, joy, sana, vaqt va obraz maydonlarini to‘liq tanlang.');
      return;
    }

    setSubmitError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/invitation/confirm', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          submissionId,
          venue: draft.venue,
          date: draft.date,
          time: draft.time,
          outfit: draft.outfit,
          personalNote: draft.personalNote,
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        submission?: ConfirmedSubmission;
        error?: string;
      } | null;

      if (response.status === 401) {
        lastSyncedPayloadRef.current = '';
        setAuthToken(null);
        setDraft(createInitialDraft());
        setStep('login');
        return;
      }

      if (!response.ok || !data?.ok || !data.submission) {
        setSubmitError(
          data?.error || 'Taklifnomani tasdiqlashda xatolik yuz berdi. Qaytadan urinib ko‘ring.',
        );
        return;
      }

      setConfirmedSubmission(data.submission);
      setStep('success');
    } catch {
      setSubmitError('Internet aloqasini tekshiring va qaytadan urinib ko‘ring.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSubmission = async () => {
    if (!authToken) return;
    const response = await fetch('/api/invitation/submission', {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: { Authorization: `Bearer ${authToken}` },
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(data?.error || 'Ma’lumotlarni o‘chirib bo‘lmadi.');
    }

    const cleanDraft = createInitialDraft();
    lastSyncedPayloadRef.current = JSON.stringify({ ...cleanDraft, currentStep: 'location' });
    setConfirmedSubmission(null);
    setDraft(cleanDraft);
    setSubmissionId(generateUuidV4());
    setSubmitError(null);
    setStep('location');
  };

  const isOpening = step === 'opening';

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden">
      <SnowCanvas intensity={step === 'success' ? 'celebration' : 'normal'} />

      <header
        className={
          isOpening
            ? 'pointer-events-none fixed left-0 right-0 top-0 z-30'
            : 'sticky top-0 z-30 border-b border-white/10 bg-[#060B18]/75 backdrop-blur-md'
        }
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {!isOpening ? (
              <>
                <span className="font-display whitespace-nowrap text-xl font-medium tracking-wide text-[#F6F2EA]">
                  Muslima
                </span>
                {STEP_LABELS[step] ? (
                  <span className="hidden truncate text-xs text-[#9FB0CC] sm:inline">
                    · {STEP_LABELS[step]}
                  </span>
                ) : null}
              </>
            ) : null}
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <MusicPlayer hasInteracted={hasInteracted} />

            {!isOpening && authToken ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                aria-label="Chiqish"
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/12 px-3 text-xs font-medium text-[#9FB0CC] transition hover:border-white/25 hover:text-[#F6F2EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC08A]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Chiqish</span>
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="relative z-10">
        <AnimatePresence mode="wait">
          {step === 'opening' ? (
            <motion.div
              key="opening"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45 }}
            >
              <OpeningScreen onComplete={handleOpeningComplete} />
            </motion.div>
          ) : null}

          {step === 'login' ? (
            <motion.div
              key="login"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
              <LoginScreen
                accessKeyRequired={accessKeyRequired}
                initialUrlAccessKey={initialUrlAccessKey}
                configError={configError}
                onLoginSuccess={(token) => void handleLoginSuccess(token)}
              />
            </motion.div>
          ) : null}

          {step === 'letter' && authToken ? (
            <motion.div
              key="letter"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
              <LetterScreen onNext={() => setStep('location')} />
            </motion.div>
          ) : null}

          {step === 'location' && authToken ? (
            <motion.div
              key="location"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
              <LocationScreen
                value={draft.venue}
                onChange={(venue: SelectedVenue) => setDraft((prev) => ({ ...prev, venue }))}
                onBack={() => setStep('letter')}
                onNext={() => setStep('datetime')}
              />
            </motion.div>
          ) : null}

          {step === 'datetime' && authToken ? (
            <motion.div
              key="datetime"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
              <DateTimeScreen
                dateValue={draft.date}
                timeValue={draft.time}
                onChangeDate={(date: string) => setDraft((prev) => ({ ...prev, date }))}
                onChangeTime={(time: string) => setDraft((prev) => ({ ...prev, time }))}
                onBack={() => setStep('location')}
                onNext={() => setStep('outfit')}
              />
            </motion.div>
          ) : null}

          {step === 'outfit' && authToken ? (
            <motion.div
              key="outfit"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
              <OutfitScreen
                authToken={authToken}
                value={draft.outfit}
                onChange={(outfit: OutfitSelection) => setDraft((prev) => ({ ...prev, outfit }))}
                onBack={() => setStep('datetime')}
                onNext={() => setStep('outfitMessage')}
              />
            </motion.div>
          ) : null}

          {step === 'outfitMessage' && authToken ? (
            <motion.div
              key="outfitMessage"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
              <OutfitMessageScreen
                styleName={draft.outfit?.styleName}
                colorName={
                  draft.outfit?.customColor
                    ? `${draft.outfit.colorName} (${draft.outfit.customColor})`
                    : draft.outfit?.colorName
                }
                onBack={() => setStep('outfit')}
                onNext={() => setStep('review')}
              />
            </motion.div>
          ) : null}

          {step === 'review' && authToken ? (
            <motion.div
              key="review"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
              <ReviewScreen
                authToken={authToken}
                draft={draft}
                onUpdatePersonalNote={(personalNote) =>
                  setDraft((prev) => ({ ...prev, personalNote }))
                }
                onEditStep={(target) => setStep(target)}
                onConfirm={handleConfirmInvitation}
                isSubmitting={isSubmitting}
                submitError={submitError}
              />
            </motion.div>
          ) : null}

          {step === 'success' && authToken && confirmedSubmission ? (
            <motion.div
              key="success"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45 }}
            >
              <SuccessScreen
                submission={confirmedSubmission}
                onDeleteSubmission={handleDeleteSubmission}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </main>
    </div>
  );
}

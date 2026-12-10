import { motion } from 'motion/react';
import { Eye, EyeOff, KeyRound, Lock, Snowflake, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';

interface LoginScreenProps {
  accessKeyRequired: boolean;
  initialUrlAccessKey: string;
  configError?: string | null;
  onLoginSuccess: (token: string) => void;
}

export function LoginScreen({
  accessKeyRequired,
  initialUrlAccessKey,
  configError,
  onLoginSuccess,
}: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [accessKey, setAccessKey] = useState(initialUrlAccessKey);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setErrorMessage('Iltimos, login va parolni kiriting.');
      return;
    }
    if (accessKeyRequired && !accessKey.trim()) {
      setErrorMessage('Iltimos, maxfiy taklif kalitini kiriting.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: trimmedUser,
          password,
          ...(accessKey.trim() ? { accessKey: accessKey.trim() } : {}),
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        token?: string;
        error?: string;
      } | null;

      if (!response.ok || !data?.token) {
        const fallbackError =
          response.status === 404 || response.status === 405 || response.status >= 500
            ? 'Server xizmati vaqtincha ishlamayapti. Iltimos, birozdan so‘ng qayta urinib ko‘ring.'
            : 'Kirish amalga oshmadi. Iltimos, ma’lumotlarni tekshiring.';
        setErrorMessage(data?.error || fallbackError);
        return;
      }

      onLoginSuccess(data.token);
    } catch {
      setErrorMessage('Server bilan bog‘lanishda xatolik yuz berdi. Qaytadan urinib ko‘ring.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Shaxsiy kirish"
      className="relative z-10 flex min-h-[100dvh] items-center justify-center px-4 py-16 sm:px-6"
    >
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="winter-glass w-full max-w-md rounded-3xl p-6 sm:p-9"
      >
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DFC08A]/25 bg-[#DFC08A]/10 text-[#DFC08A]">
            <Snowflake className="h-5 w-5" />
          </div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-[#F6F2EA] sm:text-4xl">
            Shaxsiy taklifnoma
          </h1>
          <p className="mt-2 text-sm text-[#9FB0CC]">
            Davom etish uchun o‘zingizga berilgan login va parolni kiriting.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="login-username"
              className="mb-1.5 block text-xs font-medium text-[#C7D3E8]"
            >
              Login
            </label>
            <div className="relative">
              <User
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9FB0CC]"
              />
              <input
                id="login-username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Loginingizni yozing"
                className="min-h-[46px] w-full rounded-xl border border-white/12 bg-[#070E1F]/80 py-2.5 pl-10 pr-4 text-sm text-[#F6F2EA] placeholder:text-[#6B7E9F] focus:border-[#DFC08A]/60 focus:outline-none focus:ring-2 focus:ring-[#DFC08A]/25"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-xs font-medium text-[#C7D3E8]"
            >
              Parol
            </label>
            <div className="relative">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9FB0CC]"
              />
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••"
                className="min-h-[46px] w-full rounded-xl border border-white/12 bg-[#070E1F]/80 py-2.5 pl-10 pr-12 text-sm text-[#F6F2EA] placeholder:text-[#6B7E9F] focus:border-[#DFC08A]/60 focus:outline-none focus:ring-2 focus:ring-[#DFC08A]/25"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#9FB0CC] transition hover:text-[#F6F2EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC08A]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {accessKeyRequired && !initialUrlAccessKey ? (
            <div>
              <label
                htmlFor="login-access-key"
                className="mb-1.5 block text-xs font-medium text-[#C7D3E8]"
              >
                Maxfiy taklif kaliti
              </label>
              <div className="relative">
                <KeyRound
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9FB0CC]"
                />
                <input
                  id="login-access-key"
                  name="accessKey"
                  type="password"
                  value={accessKey}
                  onChange={(e) => setAccessKey(e.target.value)}
                  placeholder="Taklifnoma kaliti"
                  className="min-h-[46px] w-full rounded-xl border border-white/12 bg-[#070E1F]/80 py-2.5 pl-10 pr-4 text-sm text-[#F6F2EA] placeholder:text-[#6B7E9F] focus:border-[#DFC08A]/60 focus:outline-none focus:ring-2 focus:ring-[#DFC08A]/25"
                />
              </div>
            </div>
          ) : null}

          {errorMessage || configError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-400/25 bg-rose-950/40 px-3.5 py-2.5 text-xs leading-relaxed text-rose-200"
            >
              {errorMessage || configError}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#DFC08A] to-[#C8A15E] px-6 py-3 text-sm font-semibold text-[#081022] shadow-lg shadow-[#DFC08A]/15 transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6F2EA]"
          >
            {isSubmitting ? 'Tekshirilmoqda...' : 'Kirish'}
          </button>
        </form>
      </motion.div>
    </section>
  );
}

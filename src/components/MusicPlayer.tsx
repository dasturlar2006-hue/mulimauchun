import { AlertCircle, ExternalLink, Music, Pause, Play, RotateCw, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

interface MusicPlayerProps {
  hasInteracted: boolean;
}

const PRIMARY_YOUTUBE_URL = 'https://www.youtube.com/watch?v=M1yj6o-PqhI';
const FALLBACK_YOUTUBE_URL = 'https://www.youtube.com/watch?v=tD_-d87uO7k';

const CONFIGURED_YOUTUBE_URL =
  (import.meta.env?.VITE_YOUTUBE_MUSIC_URL as string | undefined)?.trim() || PRIMARY_YOUTUBE_URL;

function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const vParam = parsed.searchParams.get('v');
      if (vParam && /^[A-Za-z0-9_-]{11}$/.test(vParam)) return vParam;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'v');
      if (embedIdx !== -1 && parts[embedIdx + 1] && /^[A-Za-z0-9_-]{11}$/.test(parts[embedIdx + 1])) {
        return parts[embedIdx + 1];
      }
    }
    return null;
  } catch {
    return null;
  }
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getPlayerState: () => number;
  loadVideoById: (videoId: string) => void;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      height?: string | number;
      width?: string | number;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: -1;
    ENDED: 0;
    PLAYING: 1;
    PAUSED: 2;
    BUFFERING: 3;
    CUED: 5;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;
let ytApiReady = false;

function isYtNamespaceReady(): boolean {
  const yt = window.YT as (YTNamespace & { loaded?: number }) | undefined;
  return Boolean(yt?.Player && (ytApiReady || yt.loaded === 1));
}

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window !== 'undefined' && isYtNamespaceReady() && window.YT) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]',
    );

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      ytApiReady = true;
      if (typeof prevReady === 'function') prevReady();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        ytApiPromise = null;
        reject(new Error('YouTube API yuklanmadi'));
      }
    };

    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('YouTube IFrame API yuklab bo‘lmadi'));
      };
      document.head.appendChild(script);
    }

    const pollInterval = window.setInterval(() => {
      if (isYtNamespaceReady() && window.YT) {
        window.clearInterval(pollInterval);
        resolve(window.YT);
      }
    }, 150);

    window.setTimeout(() => {
      window.clearInterval(pollInterval);
      if (!isYtNamespaceReady()) {
        ytApiPromise = null;
        reject(new Error('YouTube pleyerini yuklash vaqti tugadi'));
      }
    }, 12000);
  });

  return ytApiPromise;
}

export function MusicPlayer({ hasInteracted }: MusicPlayerProps) {
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const initSeqRef = useRef(0);
  const userPausedRef = useRef(false);
  const awaitingInteractionRef = useRef(false);
  const usedFallbackRef = useRef(false);
  const hasInteractedRef = useRef(hasInteracted);
  const volumeRef = useRef(22);
  const mutedRef = useRef(false);

  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(22);
  const [isMuted, setIsMuted] = useState(false);
  const [showMobilePanel, setShowMobilePanel] = useState(false);
  const [activeYoutubeUrl, setActiveYoutubeUrl] = useState(CONFIGURED_YOUTUBE_URL);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  hasInteractedRef.current = hasInteracted;
  volumeRef.current = volume;
  mutedRef.current = isMuted;

  const applyVolumeToPlayer = useCallback((player: YTPlayerInstance) => {
    try {
      if (typeof player.setVolume === 'function') {
        player.setVolume(volumeRef.current);
      }
      if (mutedRef.current || volumeRef.current === 0) {
        if (typeof player.mute === 'function') player.mute();
      } else {
        if (typeof player.unMute === 'function') player.unMute();
      }
    } catch {
      // ignore player readiness race
    }
  }, []);

  const attemptPlay = useCallback(
    (fromUserGesture: boolean) => {
      const player = playerRef.current;
      if (!player || typeof player.playVideo !== 'function') return;

      try {
        applyVolumeToPlayer(player);
        player.playVideo();

        if (!fromUserGesture) {
          window.setTimeout(() => {
            const p = playerRef.current;
            if (!p || userPausedRef.current || typeof p.getPlayerState !== 'function') return;
            try {
              const state = p.getPlayerState();
              // 1 = PLAYING, 3 = BUFFERING
              if (state !== 1 && state !== 3) {
                awaitingInteractionRef.current = true;
              }
            } catch {
              awaitingInteractionRef.current = true;
            }
          }, 900);
        } else {
          awaitingInteractionRef.current = false;
        }
      } catch {
        awaitingInteractionRef.current = true;
      }
    },
    [applyVolumeToPlayer],
  );

  const initPlayer = useCallback(async () => {
    const primaryId = extractYouTubeVideoId(CONFIGURED_YOUTUBE_URL);
    if (!primaryId) {
      setErrorMsg('YouTube video manzili noto‘g‘ri.');
      return;
    }

    const seq = ++initSeqRef.current;
    setIsReady(false);
    setErrorMsg(null);
    usedFallbackRef.current = false;
    setActiveYoutubeUrl(CONFIGURED_YOUTUBE_URL);

    try {
      const YT = await loadYouTubeIframeApi();
      if (seq !== initSeqRef.current || !playerContainerRef.current) return;

      if (playerRef.current) {
        try {
          if (typeof playerRef.current.destroy === 'function') {
            playerRef.current.destroy();
          }
        } catch {
          // ignore
        }
        playerRef.current = null;
      }

      const mountEl = document.createElement('div');
      playerContainerRef.current.innerHTML = '';
      playerContainerRef.current.appendChild(mountEl);

      playerRef.current = new YT.Player(mountEl, {
        width: 1,
        height: 1,
        videoId: primaryId,
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: ({ target }) => {
            if (seq !== initSeqRef.current) return;
            playerRef.current = target;
            setIsReady(true);
            setErrorMsg(null);
            applyVolumeToPlayer(target);
            if (!userPausedRef.current) {
              attemptPlay(hasInteractedRef.current);
            }
          },
          onStateChange: ({ data, target }) => {
            if (seq !== initSeqRef.current) return;
            if (data === YT.PlayerState.PLAYING) {
              setIsPlaying(true);
              setErrorMsg(null);
              awaitingInteractionRef.current = false;
            } else if (data === YT.PlayerState.PAUSED) {
              setIsPlaying(false);
            } else if (data === YT.PlayerState.ENDED) {
              if (!userPausedRef.current && typeof target.seekTo === 'function') {
                target.seekTo(0, true);
                if (typeof target.playVideo === 'function') target.playVideo();
              } else {
                setIsPlaying(false);
              }
            }
          },
          onError: () => {
            if (seq !== initSeqRef.current) return;
            const fallbackId = extractYouTubeVideoId(FALLBACK_YOUTUBE_URL);
            if (
              !usedFallbackRef.current &&
              fallbackId &&
              fallbackId !== primaryId &&
              playerRef.current &&
              typeof playerRef.current.loadVideoById === 'function'
            ) {
              usedFallbackRef.current = true;
              setActiveYoutubeUrl(FALLBACK_YOUTUBE_URL);
              try {
                playerRef.current.loadVideoById(fallbackId);
                return;
              } catch {
                // fall through to error state
              }
            }
            setIsPlaying(false);
            setErrorMsg('YouTube videosini ijro etib bo‘lmadi.');
          },
        },
      });
    } catch {
      if (seq === initSeqRef.current) {
        setIsReady(false);
        setErrorMsg('YouTube pleyerini yuklab bo‘lmadi.');
      }
    }
  }, [applyVolumeToPlayer, attemptPlay]);

  useEffect(() => {
    void initPlayer();
    return () => {
      initSeqRef.current += 1;
      setIsReady(false);
      if (playerRef.current) {
        try {
          if (typeof playerRef.current.destroy === 'function') {
            playerRef.current.destroy();
          }
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
    };
  }, [initPlayer]);

  // If browser blocked autoplay on load, start cleanly on first user interaction
  useEffect(() => {
    if (!isReady) return;
    if (hasInteracted && awaitingInteractionRef.current && !userPausedRef.current && !isPlaying) {
      attemptPlay(true);
    }

    const handleFirstGesture = () => {
      if (awaitingInteractionRef.current && !userPausedRef.current && !isPlaying) {
        attemptPlay(true);
      }
    };

    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [attemptPlay, hasInteracted, isPlaying, isReady]);

  // Sync volume & mute changes smoothly
  useEffect(() => {
    if (playerRef.current && isReady) {
      applyVolumeToPlayer(playerRef.current);
    }
  }, [applyVolumeToPlayer, isMuted, isReady, volume]);

  const handleTogglePlay = () => {
    const player = playerRef.current;
    if (
      !player ||
      !isReady ||
      typeof player.pauseVideo !== 'function' ||
      typeof player.playVideo !== 'function'
    ) {
      userPausedRef.current = false;
      void initPlayer();
      return;
    }

    if (isPlaying) {
      userPausedRef.current = true;
      awaitingInteractionRef.current = false;
      player.pauseVideo();
      setIsPlaying(false);
    } else {
      userPausedRef.current = false;
      attemptPlay(true);
    }
  };

  const handleToggleMute = () => {
    setIsMuted((prev) => !prev);
  };

  const handleVolumeChange = (nextVal: number) => {
    setVolume(nextVal);
    if (nextVal > 0 && isMuted) {
      setIsMuted(false);
    }
  };

  return (
    <div className="relative flex items-center gap-1.5">
      {/* Hidden 1x1 YouTube IFrame container — no large video frame */}
      <div
        ref={playerContainerRef}
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] top-0 h-px w-px overflow-hidden opacity-0"
      />

      {errorMsg ? (
        <div className="flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-950/60 px-2.5 py-1.5 text-xs text-rose-100">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-300" />
          <span className="hidden max-w-[175px] truncate sm:inline">{errorMsg}</span>
          <span className="sm:hidden">Musiqa xatosi</span>
          <button
            type="button"
            onClick={() => void initPlayer()}
            aria-label="Musiqani qayta yuklash"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-200 transition hover:bg-white/10"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <a
            href={activeYoutubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="YouTube’da ochish"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#DFC08A] transition hover:bg-white/10"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      ) : (
        <div className="flex items-center gap-1.5 rounded-xl border border-[#DFC08A]/20 bg-[#0D1831]/80 p-1 backdrop-blur-md">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Musiqani to‘xtatish' : 'Musiqani qo‘yish'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#DFC08A]/12 text-[#DFC08A] transition hover:bg-[#DFC08A]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC08A]"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setShowMobilePanel((prev) => !prev)}
            aria-label="Ovoz va trek boshqaruvi"
            aria-expanded={showMobilePanel}
            className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs text-[#F6F2EA]/90 transition hover:bg-white/5 sm:hidden"
          >
            <Music className="h-3.5 w-3.5 text-[#DFC08A]" />
            <span className="max-w-[90px] truncate">Musiqa</span>
          </button>

          <div className="hidden items-center gap-2 pr-2 sm:flex">
            <span className="max-w-[185px] truncate text-xs text-[#F6F2EA]/90">
              Rauf &amp; Faik — Я люблю тебя
            </span>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted || volume === 0 ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#DFC08A] transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC08A]"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>

            <input
              type="range"
              min={0}
              max={100}
              step={2}
              value={isMuted ? 0 : volume}
              aria-label="Ovoz balandligi"
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              className="h-1.5 w-16 cursor-pointer accent-[#DFC08A]"
            />
          </div>
        </div>
      )}

      {/* Compact mobile volume popover */}
      {showMobilePanel && !errorMsg ? (
        <div
          role="dialog"
          aria-label="Musiqa ovozini boshqarish"
          className="winter-glass absolute right-0 top-12 z-50 w-64 rounded-2xl p-3.5 shadow-2xl sm:hidden"
        >
          <p className="truncate text-xs font-medium text-[#F6F2EA]">
            Rauf &amp; Faik — «Я люблю тебя»
          </p>
          <p className="mt-0.5 text-[11px] text-[#9FB0CC]">
            {isPlaying ? 'Sokin ijro etilmoqda' : 'To‘xtatilgan'}
          </p>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted || volume === 0 ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 text-[#DFC08A]"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              step={2}
              value={isMuted ? 0 : volume}
              aria-label="Ovoz balandligi"
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-[#DFC08A]"
            />
            <span className="w-8 text-right text-xs tabular-nums text-[#9FB0CC]">
              {isMuted ? 0 : volume}%
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

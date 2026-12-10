interface StyleIllustrationProps {
  styleId: string;
  accentHex: string;
}

export function StyleIllustration({ styleId, accentHex }: StyleIllustrationProps) {
  return (
    <div className="relative flex h-32 w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-[#132245]/90 to-[#081124]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-24 w-24 rounded-full blur-2xl opacity-30"
        style={{ background: accentHex }}
      />
      <svg
        viewBox="0 0 120 96"
        className="relative z-10 h-24 w-28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {styleId === 'elegant' && (
          <g stroke={accentHex} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M48 16L60 22L72 16" />
            <path d="M46 18L36 38L44 42L42 82H78L76 42L84 38L74 18" />
            <path d="M48 42H72" strokeOpacity="0.65" />
            <circle cx="60" cy="27" r="2" fill={accentHex} />
          </g>
        )}
        {styleId === 'casual-chic' && (
          <g stroke={accentHex} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M42 20L60 26L78 20L88 42L76 46L74 34V62H46V34L44 46L32 42L42 20Z" />
            <path d="M48 62L45 84H57L60 68L63 84H75L72 62" />
          </g>
        )}
        {styleId === 'old-money' && (
          <g stroke={accentHex} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M45 16H75L84 44L75 47L73 82H47L45 47L36 44L45 16Z" />
            <path d="M51 16L60 34L69 16" />
            <path d="M47 46H73" strokeOpacity="0.55" />
            <circle cx="60" cy="40" r="1.6" fill={accentHex} />
          </g>
        )}
        {styleId === 'street-style' && (
          <g stroke={accentHex} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M38 22C46 16 74 16 82 22L92 48L80 52L76 38V60H44V38L40 52L28 48L38 22Z" />
            <path d="M44 60L40 84H56L60 66L64 84H80L76 60" />
            <path d="M52 24H68" strokeOpacity="0.6" />
          </g>
        )}
        {styleId === 'monochrome' && (
          <g stroke={accentHex} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="42" y="18" width="36" height="64" rx="4" strokeOpacity="0.4" />
            <path d="M48 18L60 28L72 18" />
            <path d="M48 18V82M72 18V82" />
            <path d="M48 48H72" />
          </g>
        )}
        {styleId === 'winter-chic' && (
          <g stroke={accentHex} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M44 18C52 14 68 14 76 18L88 46L76 50L74 82H46L44 50L32 46L44 18Z" />
            <path d="M46 22C54 30 66 30 74 22" />
            <path d="M55 27V44" />
            <path d="M65 27V40" strokeOpacity="0.7" />
          </g>
        )}
        {styleId === 'classic' && (
          <g stroke={accentHex} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M44 18L60 24L76 18L86 44L75 48L72 34V58H48V34L45 48L34 44L44 18Z" />
            <path d="M52 19L60 36L68 19" />
            <path d="M48 58L45 82H75L72 58" />
          </g>
        )}
        {styleId === 'sport-casual' && (
          <g stroke={accentHex} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M42 20H78L88 44L76 48L73 34V60H47V34L44 48L32 44L42 20Z" />
            <path d="M47 60L46 84H57L60 66L63 84H74L73 60" />
            <path d="M50 30H70" strokeOpacity="0.5" />
          </g>
        )}
      </svg>
    </div>
  );
}

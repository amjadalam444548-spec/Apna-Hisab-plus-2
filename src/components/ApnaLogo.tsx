import React from 'react';

interface ApnaLogoMarkProps {
  sizeClass?: string;
}

/**
 * Official Apna Hisab Logo Mark (Preserved Unchanged):
 * - Green rounded square background
 * - White shield
 * - White house inside the white shield
 * - Two green leaves above the house
 */
export const ApnaLogoMark: React.FC<ApnaLogoMarkProps> = ({ sizeClass = 'h-10 w-10' }) => {
  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-[#0B7A43] p-1 shadow-xs ring-1 ring-white/20 ${sizeClass}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="h-full w-full" fill="none">
        {/* White Shield */}
        <path
          d="M32 7L12 14.5V30.5C12 43.2 20.5 53.5 32 57.5C43.5 53.5 52 43.2 52 30.5V14.5L32 7Z"
          fill="#FFFFFF"
        />

        {/* Two Green Leaves above the house */}
        <path
          d="M31.5 22C26.5 22 22.8 18.7 22.5 14C27.2 13.8 31.2 16.8 31.5 22Z"
          fill="#0B7A43"
        />
        <path
          d="M32.5 22C37.5 22 41.2 18.7 41.5 14C36.8 13.8 32.8 16.8 32.5 22Z"
          fill="#16A34A"
        />

        {/* House inside Shield (white house with crisp APNA green silhouette border) */}
        <path
          d="M19.5 32L32 22.5L44.5 32H41.5V43.5H22.5V32H19.5Z"
          fill="#FFFFFF"
          stroke="#0B7A43"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* House Door */}
        <rect x="29.5" y="34.5" width="5" height="9" rx="1" fill="#0B7A43" />
      </svg>
    </div>
  );
};

interface ApnaLogoProps {
  variant?: 'stacked' | 'inline';
  tone?: 'dark' | 'light';
  iconSizeClass?: string;
  showSubtitles?: boolean;
}

/**
 * Compact Apna Hisab Brand Lockup used across Splash/Lock, Home, Profile, and Drawer.
 * Preserves the exact original ApnaLogoMark while displaying "Apna Hisab".
 */
export const ApnaLogo: React.FC<ApnaLogoProps> = ({
  variant = 'inline',
  tone = 'dark',
  iconSizeClass = 'h-10 w-10',
  showSubtitles = true,
}) => {
  const titleColor = tone === 'light' ? 'text-white' : 'text-zinc-950';
  const subColor = tone === 'light' ? 'text-emerald-100' : 'text-zinc-600';
  const sub2Color = tone === 'light' ? 'text-emerald-200/90' : 'text-emerald-700';

  if (variant === 'stacked') {
    return (
      <div className="flex flex-col items-center text-center">
        <ApnaLogoMark sizeClass={iconSizeClass} />
        <span className={`mt-1.5 text-sm font-extrabold tracking-tight leading-none ${titleColor}`}>
          Apna Hisab Plus
        </span>
        {showSubtitles && (
          <>
            <span className={`mt-0.5 text-[11px] font-bold leading-tight ${subColor}`}>
              Apna Paisa, Apni Bachat
            </span>
            <span className={`text-[10px] font-semibold leading-tight ${sub2Color}`}>
              Savings &amp; Growth for Everyone
            </span>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <ApnaLogoMark sizeClass={iconSizeClass} />
      <div className="min-w-0">
        <div className={`text-sm font-extrabold tracking-tight leading-none whitespace-nowrap ${titleColor}`}>
          Apna Hisab Plus
        </div>
        {showSubtitles && (
          <>
            <div className={`mt-0.5 truncate text-[10px] font-bold leading-tight ${subColor}`}>
              Apna Paisa, Apni Bachat
            </div>
            <div className={`truncate text-[9px] font-semibold leading-tight ${sub2Color}`}>
              Savings &amp; Growth for Everyone
            </div>
          </>
        )}
      </div>
    </div>
  );
};

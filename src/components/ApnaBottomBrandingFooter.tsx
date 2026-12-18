import React from 'react';

interface ApnaBottomBrandingFooterProps {
  sharpCorners?: boolean;
}

/**
 * Minimal bottom branding container for Home & the 6 main tool screens.
 * Renders only "Apna Hisab Plus" inside a compact 50px-minimum responsive banner slot
 * ready for future banner integration without altering screen layouts.
 */
export const ApnaBottomBrandingFooter: React.FC<ApnaBottomBrandingFooterProps> = ({
  sharpCorners = false,
}) => {
  return (
    <footer
      aria-label="Apna Hisab Plus"
      className="pt-1 pb-[env(safe-area-inset-bottom)]"
    >
      <div
        data-banner-slot="apna-bottom-banner"
        className={`flex min-h-[50px] w-full items-center justify-center border border-emerald-700/15 bg-white px-3 py-1.5 shadow-2xs ${
          sharpCorners ? 'rounded-none' : 'rounded-2xl'
        }`}
      >
        <span className="text-xs font-extrabold tracking-wide text-[#0B7A43]">
          Apna Hisab Plus
        </span>
      </div>
    </footer>
  );
};

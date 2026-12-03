import React from 'react';

export type LogoVariant = 'primary' | 'secondary' | 'mark';
export type LogoTone = 'dark' | 'light';

interface BrandLogoProps {
  variant?: LogoVariant;
  tone?: LogoTone;
  className?: string;
  showTagline?: boolean;
}

/**
 * Kesari Van 3-Tier Brand Logo Family (built from Kesari.svg):
 * - primary: Horizontal signature lockup (Gold Medallion Tree + KESARI VAN + Connect with soil)
 * - secondary: Stacked crest lockup mirroring Kesari.svg medallion proportions
 * - mark: Tree-only icon mark for compact spaces & stamps
 */
export function BrandLogo({
  variant = 'primary',
  tone = 'dark',
  className = '',
  showTagline = true,
}: BrandLogoProps) {
  const textColor = tone === 'light' ? 'text-[#F7F2E8]' : 'text-[#114A00]';
  const subTextColor = tone === 'light' ? 'text-[#FFBD59]' : 'text-[#6A5A2B]';

  // Medallion Crest mirroring Kesari.svg (#FFBD59 gold circle + mango tree)
  const TreeMedallion = ({ sizeClass }: { sizeClass: string }) => (
    <span
      className={`${sizeClass} rounded-full bg-[#FFBD59] inline-flex items-center justify-center p-[13%] shadow-sm ring-1 ring-[#114A00]/15 flex-shrink-0 transition-transform duration-300 group-hover:scale-105`}
    >
      <img
        src="/kesari-tree-dark.png"
        alt=""
        aria-hidden="true"
        className="w-full h-full object-contain select-none"
      />
    </span>
  );

  // 3. Brand Mark (Tree-only stripped-down mark for compact spaces)
  if (variant === 'mark') {
    return (
      <span className={`inline-flex items-center justify-center select-none ${className}`}>
        <img
          src={tone === 'light' ? '/kesari-tree-gold.png' : '/kesari-tree-dark.png'}
          alt="Kesari Van Tree"
          className="w-full h-full object-contain"
        />
      </span>
    );
  }

  // 2. Secondary Stacked Crest (Footer, Modals, Certificates, Order Success)
  if (variant === 'secondary') {
    return (
      <span className={`inline-flex flex-col items-center text-center select-none group ${className}`}>
        <TreeMedallion sizeClass="w-14 h-14 md:w-16 md:h-16 mb-2" />
        <span
          className={`font-display text-2xl md:text-[26px] font-semibold tracking-[0.14em] uppercase leading-none ${textColor}`}
        >
          Kesari Van
        </span>
        {showTagline && (
          <span className="mt-1.5 flex items-center gap-2">
            <span className="h-px w-4 bg-[#FFBD59]/70" />
            <span className={`font-body text-[9px] font-semibold tracking-[0.26em] uppercase ${subTextColor}`}>
              Connect with soil
            </span>
            <span className="h-px w-4 bg-[#FFBD59]/70" />
          </span>
        )}
      </span>
    );
  }

  // 1. Primary Horizontal Signature Lockup (Header Navbar & Sidebar)
  return (
    <span className={`inline-flex items-center gap-2.5 select-none group ${className}`}>
      <TreeMedallion sizeClass="w-10 h-10 md:w-11 md:h-11" />
      <span className="flex flex-col text-left">
        <span
          className={`font-display text-xl md:text-2xl font-semibold tracking-[0.1em] uppercase leading-none ${textColor}`}
        >
          Kesari Van
        </span>
        {showTagline && (
          <span className={`font-body text-[8.5px] md:text-[9px] font-semibold tracking-[0.24em] uppercase mt-1 ${subTextColor}`}>
            Connect with soil
          </span>
        )}
      </span>
    </span>
  );
}

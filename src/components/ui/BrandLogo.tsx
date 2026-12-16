import React from 'react';
import { KESARI_TREE_DARK_DATA_URI, KESARI_TREE_GOLD_DATA_URI } from './logoAssets';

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
 * - primary: Horizontal single-line signature lockup (Gold Medallion Tree + KESARI VAN + Connect with soil)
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
  const TreeMedallion = ({ sizeClass, paddingClass }: { sizeClass: string; paddingClass: string }) => (
    <span
      className={`${sizeClass} ${paddingClass} rounded-full bg-[#FFBD59] inline-flex items-center justify-center shadow-sm ring-1 ring-[#114A00]/20 flex-shrink-0 transition-transform duration-300 group-hover:scale-105`}
    >
      <img
        src={KESARI_TREE_DARK_DATA_URI}
        alt=""
        width={48}
        height={48}
        aria-hidden="true"
        className="w-full h-full object-contain select-none block"
      />
    </span>
  );

  // 3. Brand Mark (Tree-only stripped-down mark for compact spaces)
  if (variant === 'mark') {
    return (
      <span className={`inline-flex items-center justify-center select-none flex-shrink-0 ${className}`}>
        <img
          src={tone === 'light' ? KESARI_TREE_GOLD_DATA_URI : KESARI_TREE_DARK_DATA_URI}
          alt="Kesari Van Tree"
          width={40}
          height={40}
          className="w-full h-full object-contain block"
        />
      </span>
    );
  }

  // 2. Secondary Stacked Crest (Footer, Modals, Certificates, Order Success)
  if (variant === 'secondary') {
    return (
      <span className={`inline-flex flex-col items-center text-center select-none group flex-shrink-0 ${className}`}>
        <TreeMedallion sizeClass="w-14 h-14 md:w-16 md:h-16 mb-2" paddingClass="p-2" />
        <span
          className={`font-display text-2xl md:text-[26px] font-semibold tracking-[0.12em] uppercase leading-none whitespace-nowrap ${textColor}`}
        >
          Kesari Van
        </span>
        {showTagline && (
          <span className="mt-1.5 flex items-center gap-2 whitespace-nowrap">
            <span className="h-px w-4 bg-[#FFBD59]/70" />
            <span className={`font-body text-[9px] font-semibold tracking-[0.24em] uppercase ${subTextColor}`}>
              Connect with soil
            </span>
            <span className="h-px w-4 bg-[#FFBD59]/70" />
          </span>
        )}
      </span>
    );
  }

  // 1. Primary Horizontal Single-Line Lockup (Header Navbar & Sidebar)
  return (
    <span className={`inline-flex items-center gap-2.5 select-none group flex-shrink-0 ${className}`}>
      <TreeMedallion sizeClass="w-10 h-10 md:w-11 md:h-11" paddingClass="p-1.5" />
      <span className="flex flex-col text-left">
        <span
          className={`font-display text-lg sm:text-xl md:text-[23px] font-semibold tracking-[0.09em] uppercase leading-none whitespace-nowrap ${textColor}`}
        >
          Kesari Van
        </span>
        {showTagline && (
          <span className={`font-body text-[8px] sm:text-[8.5px] md:text-[9px] font-semibold tracking-[0.22em] uppercase mt-1 whitespace-nowrap ${subTextColor}`}>
            Connect with soil
          </span>
        )}
      </span>
    </span>
  );
}

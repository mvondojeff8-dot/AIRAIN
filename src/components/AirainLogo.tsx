import React from 'react';

interface AirainLogoProps {
  variant?: 'mark' | 'lockup';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 28,
  md: 36,
  lg: 56,
};

/**
 * Emblème AIRAIN :
 * - Cadre octogonal en airain/bronze (#9C6B21) : solidité, intendance et fidélité biblique.
 * - Croix centrale et axe de balance : honorer Dieu en premier (20 % prémices).
 * - Losange émeraude ascendant (#0E5F44) inspiré de la géométrie africaine : croissance et fécondité.
 * - Cinq facettes dorées : les 5 enveloppes de gestion (Dîmes, Essentielles, Épargne, Investissement, Loisirs).
 */
export const AirainLogo: React.FC<AirainLogoProps> = ({
  variant = 'mark',
  size = 'md',
  className = '',
}) => {
  const px = SIZE_MAP[size];

  const markSvg = (
    <svg
      width={px}
      height={px}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="airain-bronze" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B8832E" />
          <stop offset="55%" stopColor="#9C6B21" />
          <stop offset="100%" stopColor="#754D12" />
        </linearGradient>
        <linearGradient id="airain-emerald" x1="18" y1="20" x2="46" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#147A58" />
          <stop offset="100%" stopColor="#0A4833" />
        </linearGradient>
      </defs>

      {/* Bouclier octogonal en airain */}
      <polygon
        points="21,4 43,4 59,20 59,44 43,60 21,60 5,44 5,20"
        fill="url(#airain-bronze)"
      />
      <polygon
        points="22.5,7.5 41.5,7.5 55.5,21.5 55.5,42.5 41.5,56.5 22.5,56.5 8.5,42.5 8.5,21.5"
        fill="#FAF7F0"
      />

      {/* Géométrie africaine ascendante (émeraude) */}
      <polygon points="32,14 48,32 32,50 16,32" fill="url(#airain-emerald)" />
      <polygon points="32,19 42,32 32,45 22,32" fill="#FAF7F0" />

      {/* Croix d'intendance et balance biblique en airain */}
      <rect x="30.25" y="13" width="3.5" height="38" rx="1.2" fill="url(#airain-bronze)" />
      <rect x="15" y="29.75" width="34" height="3.5" rx="1.2" fill="url(#airain-bronze)" />

      {/* 5 repères discrets des enveloppes (sommet + quatre quadrants) */}
      <circle cx="32" cy="11.2" r="1.6" fill="#0E5F44" />
      <circle cx="14.5" cy="24" r="1.3" fill="#9C6B21" />
      <circle cx="49.5" cy="24" r="1.3" fill="#9C6B21" />
      <circle cx="18" cy="44" r="1.3" fill="#0E5F44" />
      <circle cx="46" cy="44" r="1.3" fill="#0E5F44" />
    </svg>
  );

  if (variant === 'mark') {
    return <span className={`inline-flex items-center justify-center ${className}`}>{markSvg}</span>;
  }

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      {markSvg}
      <div className="flex flex-col leading-none">
        <span className="font-display text-xl font-bold tracking-tight text-[#171B18]">
          AIRAIN
        </span>
        <span className="text-[11px] font-medium tracking-wide text-[#754D12] mt-1">
          Intendance &amp; Croissance
        </span>
      </div>
    </div>
  );
};

/**
 * Frise géométrique discrète inspirée du tissage africain (airain & émeraude),
 * utilisée comme filet structurel sans surcharge visuelle.
 */
export const AfricanMotifRule: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`w-full h-1.5 overflow-hidden flex ${className}`} aria-hidden="true">
    <div className="h-full flex-1 bg-[#0E5F44]" />
    <div className="h-full w-6 bg-[#FAF7F0]" />
    <div className="h-full w-16 bg-[#9C6B21]" />
    <div className="h-full w-6 bg-[#FAF7F0]" />
    <div className="h-full w-10 bg-[#171B18]" />
    <div className="h-full w-6 bg-[#FAF7F0]" />
    <div className="h-full w-16 bg-[#9C6B21]" />
    <div className="h-full w-6 bg-[#FAF7F0]" />
    <div className="h-full flex-1 bg-[#0E5F44]" />
  </div>
);

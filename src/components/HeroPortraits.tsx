import React from 'react';
import { HeroId } from '../types/game';

interface PortraitProps {
  heroId: HeroId;
  className?: string;
}

export const HeroPortrait: React.FC<PortraitProps> = ({ heroId, className = 'w-11 h-11' }) => {
  if (heroId === 'karim') {
    // Karim: Golden dusk hat, sheriff star badge, scarf, sharp gaze
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label="كريم">
        <defs>
          <linearGradient id="bgKarim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#5C311B" />
            <stop offset="100%" stopColor="#26130C" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="12" fill="url(#bgKarim)" />
        <circle cx="50" cy="14" r="10" fill="#E9C46A" opacity="0.18" />
        {/* Shoulders & Coat */}
        <path d="M10 64 C12 48, 22 44, 32 44 C42 44, 52 48, 54 64 Z" fill="#3D2216" />
        <path d="M21 46 L32 54 L43 46 L40 64 L24 64 Z" fill="#C97A3E" />
        {/* Star Badge */}
        <polygon points="44,52 45.5,55 49,55.5 46.5,57.5 47,61 44,59.2 41,61 41.5,57.5 39,55.5 42.5,55" fill="#E9C46A" />
        {/* Face */}
        <path d="M22 26 C22 18, 42 18, 42 26 L41 37 C40 43, 24 43, 23 37 Z" fill="#D49A6A" />
        {/* Mustache */}
        <path d="M26 35 Q32 32 38 35 Q35 38 32 36.5 Q29 38 26 35 Z" fill="#2A1710" />
        {/* Eyes */}
        <rect x="26" y="28" width="4" height="2.2" rx="1" fill="#1B0E0A" />
        <rect x="34" y="28" width="4" height="2.2" rx="1" fill="#1B0E0A" />
        {/* Hat */}
        <path d="M11 24 Q32 28 53 24 Q49 20 43 20 L40 10 Q32 8 24 10 L21 20 Q15 20 11 24 Z" fill="#2B1810" stroke="#E9C46A" strokeWidth="1.4" />
        <rect x="22" y="18" width="20" height="3" rx="1" fill="#E9C46A" />
      </svg>
    );
  }

  if (heroId === 'ahmed') {
    // Ahmed: Male desert marksman with terracotta dusk cloak, square jaw, short beard, brass sniper goggles
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label="أحمد">
        <defs>
          <linearGradient id="bgAhmed" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6D281D" />
            <stop offset="100%" stopColor="#260F0D" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="12" fill="url(#bgAhmed)" />
        <circle cx="14" cy="14" r="11" fill="#E76F51" opacity="0.2" />
        {/* Scarf & Duster */}
        <path d="M9 64 C12 47, 22 44, 32 44 C42 44, 52 47, 55 64 Z" fill="#7D2D1F" />
        <path d="M19 45 Q32 53 45 45 L43 56 Q32 60 21 56 Z" fill="#E76F51" />
        {/* Male Face & Jaw */}
        <path d="M21 25 C21 17, 43 17, 43 25 L42 36 C41 42, 23 42, 22 36 Z" fill="#D59A6E" />
        {/* Short Beard & Mustache */}
        <path d="M23 34 Q32 32 41 34 L39 40 Q32 44 25 40 Z" fill="#24140E" />
        <path d="M29 36.5 Q32 37.5 35 36.5" stroke="#B67B52" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        {/* Sharp Brows & Eyes */}
        <path d="M24.5 26.5 L29.5 27.5" stroke="#1B0E0A" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M39.5 26.5 L34.5 27.5" stroke="#1B0E0A" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="27.2" cy="29.5" r="1.7" fill="#1B0E0A" />
        <circle cx="36.8" cy="29.5" r="1.7" fill="#1B0E0A" />
        {/* Sniper Hat + Brass Goggles */}
        <path d="M12 24 Q32 27 52 24 Q47 19 42 19 L39 10 Q32 8 25 10 L22 19 Q17 19 12 24 Z" fill="#3A1B16" stroke="#F4A261" strokeWidth="1.3" />
        <circle cx="27" cy="18" r="4" fill="#2B1F1D" stroke="#E9C46A" strokeWidth="1.5" />
        <circle cx="37" cy="18" r="4" fill="#2B1F1D" stroke="#E9C46A" strokeWidth="1.5" />
        <circle cx="27" cy="18" r="2" fill="#8ECAE6" opacity="0.7" />
        <circle cx="37" cy="18" r="2" fill="#8ECAE6" opacity="0.7" />
      </svg>
    );
  }

  if (heroId === 'abdelwahab') {
    // Abdelwahab: Turquoise vest, sly grin, rakish cap, silver coin glint
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label="عبدالوهاب">
        <defs>
          <linearGradient id="bgAbdelwahab" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#164E4A" />
            <stop offset="100%" stopColor="#0E2424" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="12" fill="url(#bgAbdelwahab)" />
        {/* Vest */}
        <path d="M10 64 C13 48, 22 44, 32 44 C42 44, 51 48, 54 64 Z" fill="#2A9D8F" />
        <path d="M27 45 L32 58 L37 45 Z" fill="#FDF0D5" />
        {/* Face */}
        <path d="M22 26 C22 18, 42 18, 42 26 L40 38 C39 43, 25 43, 24 38 Z" fill="#CFA072" />
        {/* Sly grin & brows */}
        <path d="M25 27 L30 28.5" stroke="#1E1410" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M34 28.5 L39 26.5" stroke="#1E1410" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="27.5" cy="30.5" r="1.7" fill="#1B0E0A" />
        <circle cx="36.5" cy="30.5" r="1.7" fill="#1B0E0A" />
        <path d="M28 36 Q33 39 38 34.5" stroke="#241510" strokeWidth="1.7" fill="none" strokeLinecap="round" />
        {/* Trickster Hat */}
        <path d="M15 24 Q32 26 49 23 Q44 19 41 18 C40 10, 24 10, 23 18 Q20 19 15 24 Z" fill="#1E2B2A" stroke="#8AB17D" strokeWidth="1.4" />
        <rect x="23" y="17" width="18" height="2.6" fill="#E9C46A" />
        {/* Glinting Coin */}
        <circle cx="51" cy="46" r="5" fill="#E9C46A" stroke="#7C3A21" strokeWidth="1.2" />
      </svg>
    );
  }

  if (heroId === 'abdelrahman') {
    // Abdelrahman: Broad shoulders, thick dark beard, warm bandana
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label="عبدالرحمن">
        <defs>
          <linearGradient id="bgAbdelrahman" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#693518" />
            <stop offset="100%" stopColor="#26130B" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="12" fill="url(#bgAbdelrahman)" />
        {/* Broad Shoulders */}
        <path d="M4 64 C8 45, 20 42, 32 42 C44 42, 56 45, 60 64 Z" fill="#5A2E1B" />
        <path d="M21 44 Q32 51 43 44 L40 53 Q32 56 24 53 Z" fill="#D62828" />
        {/* Head */}
        <path d="M20 23 C20 14, 44 14, 44 23 L43 37 C42 43, 22 43, 21 37 Z" fill="#B97B4C" />
        {/* Heavy Beard */}
        <path d="M21 33 Q32 30 43 33 L41 41 Q32 45 23 41 Z" fill="#24130D" />
        {/* Brows & Eyes */}
        <path d="M24 25 L30 27" stroke="#1E0F0A" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M40 25 L34 27" stroke="#1E0F0A" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="27" cy="29" r="1.8" fill="#1B0E0A" />
        <circle cx="37" cy="29" r="1.8" fill="#1B0E0A" />
        {/* Headband */}
        <path d="M20 20 Q32 18 44 20 L44 24 Q32 22 20 24 Z" fill="#F4A261" />
      </svg>
    );
  }

  // Ali: Male trapper with dusk violet poncho, vaquero hat, coiled lasso rope
  return (
    <svg viewBox="0 0 64 64" className={className} aria-label="علي">
      <defs>
        <linearGradient id="bgAli" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3B2B63" />
          <stop offset="100%" stopColor="#1A1230" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="12" fill="url(#bgAli)" />
      <circle cx="14" cy="14" r="10" fill="#9B8CFF" opacity="0.2" />
      {/* Poncho & Shoulders */}
      <path d="M10 64 C13 48, 22 44, 32 44 C42 44, 51 48, 54 64 Z" fill="#5A428F" />
      <path d="M22 45 L32 56 L42 45 L40 64 L24 64 Z" fill="#9B8CFF" opacity="0.4" />
      {/* Coiled Lasso Rope across chest/shoulder */}
      <ellipse cx="47" cy="51" rx="6" ry="8" fill="none" stroke="#E9C46A" strokeWidth="2.4" />
      <ellipse cx="47" cy="51" rx="3.2" ry="5" fill="none" stroke="#C99A3B" strokeWidth="1.4" />
      {/* Male Face */}
      <path d="M22 26 C22 18, 42 18, 42 26 L41 37 C40 43, 24 43, 23 37 Z" fill="#D2986B" />
      {/* Trim mustache & confident grin */}
      <path d="M27 34 Q32 32.5 37 34" stroke="#241510" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      <path d="M28 37.5 Q32 39.5 36 37" stroke="#241510" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      {/* Eyes */}
      <circle cx="27.5" cy="29" r="1.7" fill="#1B0E0A" />
      <circle cx="36.5" cy="29" r="1.7" fill="#1B0E0A" />
      {/* Vaquero Hat */}
      <path d="M12 24 Q32 27 52 24 Q47 19 42 19 L39 10 Q32 8 25 10 L22 19 Q17 19 12 24 Z" fill="#23193B" stroke="#C4B5FD" strokeWidth="1.3" />
      <rect x="23" y="17.5" width="18" height="2.8" rx="1" fill="#9B8CFF" />
    </svg>
  );
};

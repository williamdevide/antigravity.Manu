import React, { useState } from 'react';

interface MamutLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'splash';
  showText?: boolean;
  showSubtitle?: boolean;
  version?: string;
  inverted?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'w-9 h-9 rounded-xl', title: 'text-base', sub: 'text-[9.5px]' },
  md: { box: 'w-11 h-11 rounded-xl', title: 'text-lg', sub: 'text-[10px]' },
  lg: { box: 'w-14 h-14 rounded-2xl', title: 'text-2xl', sub: 'text-[11px]' },
  xl: { box: 'w-16 h-16 rounded-2xl', title: 'text-3xl', sub: 'text-xs' },
  splash: { box: 'w-28 h-28 rounded-3xl', title: 'text-4xl sm:text-5xl', sub: 'text-xs sm:text-sm' },
};

/**
 * Emblema oficial SIG-Manut — Mamute em perfil (trocadilho Manut ↔ Mamute).
 */
export const MamutLogo: React.FC<MamutLogoProps> = ({
  size = 'md',
  showText = false,
  showSubtitle = false,
  version,
  inverted = false,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const cfg = SIZE_MAP[size];

  const iconEl = (
    <div
      className={`${cfg.box} bg-[#b01020] overflow-hidden shrink-0 flex items-center justify-center shadow-sm ring-1 ring-black/10 dark:ring-white/10`}
    >
      {!imgFailed ? (
        <img
          src="/icons/icon-192.png"
          alt="Logo SIG-Manut (Mamute em perfil)"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <svg viewBox="0 0 128 128" fill="none" className="w-4/5 h-4/5" aria-hidden="true">
          <path
            d="M24 88V68C24 54 34 44 48 42C52 30 64 24 76 28C88 32 95 43 96 54C99 58 103 66 101 76C100 81 96 84 92 84C90 84 88 82 88 79C88 74 91 71 91 66C91 61 88 57 84 56V88H72V70H54V88H42V72C38 72 35 76 34 88H24Z"
            fill="#ffffff"
          />
          <path
            d="M87 64C94 69 101 73 108 69C113 66 115 60 113 56C112 63 106 66 100 64C95 62 91 58 88 55L87 64Z"
            fill="#0f172a"
          />
          <circle cx="80" cy="44" r="3" fill="#0f172a" />
        </svg>
      )}
    </div>
  );

  if (!showText) {
    return <div className={`inline-flex items-center ${className}`}>{iconEl}</div>;
  }

  return (
    <div
      className={`inline-flex ${
        size === 'splash' ? 'flex-col text-center gap-3' : 'items-center gap-2.5'
      } min-w-0 ${className}`}
    >
      {iconEl}
      <div className="min-w-0">
        <div
          className={`font-black tracking-tight leading-none ${cfg.title} ${
            inverted ? 'text-white' : 'text-[#0f172a] dark:text-white'
          }`}
        >
          SIG-
          <span className={inverted ? 'text-red-200' : 'text-[#b01020] dark:text-red-400'}>
            Manut
          </span>
          {version && (
            <span
              className={`ml-1.5 text-[10px] font-mono font-bold align-middle px-1.5 py-0.5 rounded-full ${
                inverted
                  ? 'bg-white/15 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-[#4b5563] dark:text-slate-300'
              }`}
            >
              {version}
            </span>
          )}
        </div>
        {showSubtitle && (
          <div
            className={`${cfg.sub} font-medium leading-tight mt-0.5 ${
              inverted ? 'text-red-100/90' : 'text-[#4b5563] dark:text-slate-400'
            } ${size === 'splash' ? '' : 'truncate'}`}
          >
            Sistema Interno de Gestão - Manutenção
          </div>
        )}
      </div>
    </div>
  );
};

interface SenaiBadgeProps {
  compact?: boolean;
  inverted?: boolean;
  className?: string;
}

/**
 * Selo institucional da Escola SENAI de Ourinhos (Unidade 7.94).
 */
export const SenaiBadge: React.FC<SenaiBadgeProps> = ({
  compact = false,
  inverted = false,
  className = '',
}) => (
  <div className={`inline-flex items-center gap-2.5 ${className}`}>
    <span
      className={`font-black tracking-wider px-2.5 py-1 rounded-md text-xs shrink-0 ${
        inverted ? 'bg-white text-[#b01020]' : 'bg-[#b01020] text-white'
      }`}
    >
      SENAI
    </span>
    {!compact && (
      <div className="text-left leading-tight">
        <div
          className={`text-xs font-extrabold ${
            inverted ? 'text-white' : 'text-[#0f172a] dark:text-white'
          }`}
        >
          Escola SENAI de Ourinhos
        </div>
        <div
          className={`text-[10px] font-semibold ${
            inverted ? 'text-red-100/90' : 'text-[#4b5563] dark:text-slate-400'
          }`}
        >
          Unidade 7.94 • Norma FR.7.94-36
        </div>
      </div>
    )}
  </div>
);

export default MamutLogo;

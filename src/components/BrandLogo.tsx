import React from 'react';

interface BrandLogoProps {
  layoutStyle?: 'standard' | 'royal' | 'modern' | 'journal';
  theme?: 'classic-bw' | 'emerald-pearl' | 'midnight';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BrandEmblem: React.FC<{
  size?: number;
  layoutStyle?: string;
  theme?: string;
  className?: string;
}> = ({ size = 38, layoutStyle = 'standard', theme = 'classic-bw', className = '' }) => {
  const isEmeraldPearl = theme === 'emerald-pearl' || layoutStyle === 'journal';
  const isMidnight = theme === 'midnight' || layoutStyle === 'modern';
  const isRoyal = layoutStyle === 'royal';

  const strokeColor = isRoyal
    ? '#818CF8'
    : isEmeraldPearl
    ? '#10B981'
    : isMidnight
    ? '#38BDF8'
    : '#F3F4F6';

  const badgeBg = isRoyal
    ? 'rgba(99, 102, 241, 0.14)'
    : isEmeraldPearl
    ? 'rgba(16, 185, 129, 0.12)'
    : isMidnight
    ? 'rgba(56, 189, 248, 0.12)'
    : 'rgba(255, 255, 255, 0.08)';

  const badgeBorder = isRoyal
    ? 'rgba(129, 140, 248, 0.38)'
    : isEmeraldPearl
    ? 'rgba(16, 185, 129, 0.35)'
    : isMidnight
    ? 'rgba(56, 189, 248, 0.35)'
    : 'rgba(255, 255, 255, 0.2)';

  return (
    <div 
      className={`relative inline-flex items-center justify-center shrink-0 rounded-xl transition-all duration-300 group-hover:scale-105 ${className}`}
      style={{ 
        width: size, 
        height: size,
        backgroundColor: badgeBg,
        border: `1px solid ${badgeBorder}`
      }}
    >
      <svg 
        width={Math.round(size * 0.62)} 
        height={Math.round(size * 0.62)} 
        viewBox="0 0 24 24" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
        className="transition-colors"
      >
        <path 
          d="M3 19C4.8 17.8 7.5 17.5 12 19V5C7.5 3.5 4.8 3.8 3 5V19Z" 
          stroke={strokeColor} 
          strokeWidth="1.8" 
          strokeLinecap="round" 
          strokeLinejoin="round" 
        />
        <path 
          d="M21 19C19.2 17.8 16.5 17.5 12 19V5C16.5 3.5 19.2 3.8 21 5V19Z" 
          stroke={strokeColor} 
          strokeWidth="1.8" 
          strokeLinecap="round" 
          strokeLinejoin="round" 
        />
        <path 
          d="M12 5V11" 
          stroke={strokeColor} 
          strokeWidth="1.8" 
          strokeLinecap="round" 
        />
      </svg>
    </div>
  );
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  layoutStyle = 'standard',
  theme = 'classic-bw',
  size = 'md',
  className = ''
}) => {
  const pixelSize = size === 'sm' ? 32 : size === 'lg' ? 44 : 38;

  const isRoyal = layoutStyle === 'royal';
  const isEmeraldPearl = theme === 'emerald-pearl';
  const isMidnight = theme === 'midnight' || layoutStyle === 'modern';

  // Clean luxury gradient text style depending on active theme & layout
  const nameGradientClass = isRoyal
    ? 'bg-gradient-to-r from-indigo-200 via-white to-indigo-300 text-transparent bg-clip-text drop-shadow-[0_2px_10px_rgba(99,102,241,0.28)]'
    : isEmeraldPearl
    ? 'bg-gradient-to-r from-emerald-200 via-white to-teal-200 text-transparent bg-clip-text drop-shadow-[0_2px_10px_rgba(16,185,129,0.25)]'
    : isMidnight
    ? 'bg-gradient-to-r from-sky-200 via-white to-sky-300 text-transparent bg-clip-text drop-shadow-[0_2px_10px_rgba(56,189,248,0.25)]'
    : 'bg-gradient-to-r from-white via-neutral-100 to-neutral-300 text-transparent bg-clip-text drop-shadow-[0_2px_8px_rgba(255,255,255,0.15)]';

  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      <BrandEmblem 
        size={pixelSize} 
        layoutStyle={layoutStyle} 
        theme={theme} 
      />

      {/* Pure, prestigious name display with zero subtitle or design tags */}
      <div className="flex items-center">
        <span 
          className={`font-['Cormorant_Garamond',serif] text-xl sm:text-2xl md:text-[26px] font-bold tracking-[0.05em] leading-none transition-all duration-300 group-hover:opacity-95 ${nameGradientClass}`}
          style={{ letterSpacing: '0.05em' }}
        >
          Saiful Islam Rifat
        </span>
      </div>
    </div>
  );
};

import React from 'react';

interface TeamLogoProps {
  shortName: string;
  color1: string; // Primary
  color2: string; // Secondary
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const TeamLogo: React.FC<TeamLogoProps> = ({ shortName, color1, color2, size = 'md', className = "" }) => {
    
    let dim = 12; // default w-12 (3rem / 48px)
    let textSize = 'text-xl';

    switch (size) {
        case 'sm': dim = 8; textSize = 'text-xs'; break; // w-8
        case 'md': dim = 12; textSize = 'text-lg'; break; // w-12
        case 'lg': dim = 24; textSize = 'text-4xl'; break; // w-24
        case 'xl': dim = 32; textSize = 'text-6xl'; break; // w-32
    }

    // Determine text color brightness for contrast
    // Simple heuristic: if color1 is yellow/orange/white-ish, use dark text, else white
    const isLight = (color: string) => {
        const hex = color.replace('#', '');
        const r = parseInt(hex.substr(0, 2), 16);
        const g = parseInt(hex.substr(2, 2), 16);
        const b = parseInt(hex.substr(4, 2), 16);
        const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
        return yiq >= 128;
    }

    const textColor = isLight(color1) ? 'text-slate-900' : 'text-white';
    const textShadow = isLight(color1) ? '' : 'drop-shadow-md';

    return (
        <div 
            className={`relative flex items-center justify-center rounded-full shadow-lg overflow-hidden shrink-0 border-2 border-white/10 ${className}`}
            style={{ 
                width: size === 'sm' ? '2rem' : size === 'md' ? '3rem' : size === 'lg' ? '6rem' : '8rem',
                height: size === 'sm' ? '2rem' : size === 'md' ? '3rem' : size === 'lg' ? '6rem' : '8rem',
                background: `linear-gradient(135deg, ${color1}, ${color2})`,
            }}
        >
            {/* Glossy Overlay */}
            <div className="absolute inset-0 bg-gradient-to-b from-white/30 to-transparent opacity-60 pointer-events-none rounded-t-full h-1/2 top-0"></div>
            <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10 mix-blend-overlay"></div>
            
            {/* Logo Text */}
            <span 
                className={`font-teko font-bold tracking-wider z-10 leading-none select-none ${textColor} ${textSize} ${textShadow}`}
            >
                {shortName}
            </span>
        </div>
    )
}

export default TeamLogo;
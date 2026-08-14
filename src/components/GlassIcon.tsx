import React from 'react';

export interface GlassIconProps {
  icon: React.ElementType;
  size?: number;
  colorFrom?: string;
  colorTo?: string;
  className?: string;
}

export const GlassIcon: React.FC<GlassIconProps> = ({ 
  icon: Icon, 
  size = 24, 
  colorFrom = '#00e5ff', 
  colorTo = '#0077ff',
  className = ''
}) => {
  const gradientId = `grad-${colorFrom}-${colorTo}`.replace(/[#,() ]/g, '');
  const highlightId = `highlight-${gradientId}`;
  
  return (
    <div className={`glass-icon-wrapper ${className}`} style={{ position: 'relative', width: size, height: size, display: 'inline-flex' }}>
      <svg width={0} height={0} style={{ position: 'absolute' }}>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop stopColor={colorFrom} offset="0%" />
          <stop stopColor={colorTo} offset="100%" />
        </linearGradient>
        <linearGradient id={highlightId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop stopColor="rgba(255,255,255,0.9)" offset="0%" />
          <stop stopColor="rgba(255,255,255,0)" offset="40%" />
        </linearGradient>
      </svg>
      
      {/* Drop Shadow Layer */}
      <div style={{ position: 'absolute', top: 2, left: 0, filter: 'blur(3px)', opacity: 0.5, zIndex: 0 }}>
        <Icon style={{ width: size, height: size, fill: colorTo, color: colorTo }} />
      </div>
      
      {/* Main Gradient Layer */}
      <div style={{ position: 'absolute', top: 0, left: 0, zIndex: 1, filter: 'drop-shadow(0 1px 2px rgba(255,255,255,0.2))' }}>
        <Icon style={{ width: size, height: size, fill: `url(#${gradientId})`, color: `url(#${gradientId})` }} />
      </div>
      
      {/* Inner Highlight Layer (Glass effect) */}
      <div style={{ position: 'absolute', top: 0, left: 0, zIndex: 2, mixBlendMode: 'overlay', opacity: 0.8 }}>
        <Icon style={{ width: size, height: size, fill: `url(#${highlightId})`, color: `url(#${highlightId})` }} />
      </div>
    </div>
  );
};

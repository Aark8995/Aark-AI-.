import React from 'react';

interface AarkLogoProps {
  size?: number;
  className?: string;
}

export const AarkRobotMark: React.FC<AarkLogoProps> = ({ size = 28, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <polygon points="16,10 48,10 58,54 6,54" fill="#f5c120" />
    <polygon points="32,10 48,10 58,54 32,54" fill="#eab308" />
    <rect x="19" y="28" width="10" height="8" rx="1.5" fill="#d8f3ff" />
    <rect x="35" y="28" width="10" height="8" rx="1.5" fill="#bae6fd" />
    <rect x="25" y="42" width="14" height="4" rx="1.5" fill="#14272b" />
  </svg>
);

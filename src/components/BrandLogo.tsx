import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'sm' }) => {
  const boxClass =
    size === 'lg'
      ? 'w-12 h-12 rounded-md bg-light-surface-container-low text-light-primary'
      : size === 'md'
        ? 'w-9 h-9 rounded bg-light-primary text-light-on-primary'
        : 'w-8 h-8 rounded bg-light-primary text-light-on-primary';

  const iconClass =
    size === 'lg' ? 'w-6 h-6' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <span className={`inline-flex items-center justify-center shrink-0 ${boxClass}`}>
      <svg className={iconClass} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 3L4 6.5V12.2C4 16.9 7.4 21.1 12 22.3C16.6 21.1 20 16.9 20 12.2V6.5L12 3Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 12.5L11 15L15.8 9.8"
          stroke="#0D9488"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
};
